const db = require("../config/database");

// notificações do sistema

// Só gera lembrete ao doador quando quem escreveu foi o interessado e o item continua disponível.
function criarLembreteStatus(
    conversaId,
    remetenteId,
    callback
) {
    const sql = `
        INSERT INTO notificacoes (
            usuario_id,
            item_id,
            tipo,
            mensagem
        )
        SELECT
            c.doador_id,
            c.item_id,
            'lembrete_status_item',
            CONCAT(
                'Há interessados conversando sobre "',
                i.titulo,
                '". Revise o status quando concluir a negociação.'
            )
        FROM conversas c
        INNER JOIN itens i
            ON i.id = c.item_id
        WHERE c.id = ?
            AND c.interessado_id = ?
            AND i.status = 'Disponível'
        ON DUPLICATE KEY UPDATE
            lida = notificacoes.lida
    `;

    db.query(
        sql,
        [
            conversaId,
            remetenteId
        ],
        callback
    );
}

// A chave de unicidade agrupa avisos equivalentes; um novo evento atualiza a mensagem, a data e a marca de leitura.
function criarNotificacaoNovaSolicitacao(
    solicitacaoId,
    callback
) {
    const sql = `
        INSERT INTO notificacoes (
            usuario_id,
            item_id,
            usuario_referencia_id,
            tipo,
            mensagem
        )
        SELECT
            i.usuario_id,
            s.item_id,
            s.usuario_id,
            'nova_solicitacao',
            CONCAT(
                'Você recebeu uma solicitação de interesse em "',
                i.titulo,
                '".'
            )
        FROM solicitacoes s
        INNER JOIN itens i
            ON i.id = s.item_id
        WHERE s.id = ?
        ON DUPLICATE KEY UPDATE
            mensagem = VALUES(mensagem),
            usuario_referencia_id = VALUES(usuario_referencia_id),
            lida = FALSE,
            criado_em = CURRENT_TIMESTAMP
    `;

    db.query(
        sql,
        [solicitacaoId],
        callback
    );
}

function criarNotificacaoNovaPergunta(
    comentarioId,
    callback
) {
    const sql = `
        INSERT INTO notificacoes (
            usuario_id,
            item_id,
            tipo,
            mensagem
        )
        SELECT
            i.usuario_id,
            c.item_id,
            'nova_pergunta_item',
            CONCAT(
                'Você recebeu uma nova pergunta em "',
                i.titulo,
                '".'
            )
        FROM comentarios c
        INNER JOIN itens i
            ON i.id = c.item_id
        WHERE c.id = ?
            AND c.parent_id IS NULL
            AND c.usuario_id <> i.usuario_id
        ON DUPLICATE KEY UPDATE
            mensagem = VALUES(mensagem),
            lida = FALSE,
            criado_em = CURRENT_TIMESTAMP
    `;

    db.query(
        sql,
        [comentarioId],
        callback
    );
}

function criarNotificacaoRespostaPergunta(
    respostaId,
    callback
) {
    const sql = `
        INSERT INTO notificacoes (
            usuario_id,
            item_id,
            tipo,
            mensagem
        )
        SELECT
            pergunta.usuario_id,
            resposta.item_id,
            'resposta_pergunta_item',
            CONCAT(
                'O doador respondeu sua pergunta em "',
                i.titulo,
                '".'
            )
        FROM comentarios resposta
        INNER JOIN comentarios pergunta
            ON pergunta.id = resposta.parent_id
        INNER JOIN itens i
            ON i.id = resposta.item_id
        WHERE resposta.id = ?
            AND resposta.parent_id IS NOT NULL
            AND pergunta.usuario_id <> resposta.usuario_id
        ON DUPLICATE KEY UPDATE
            mensagem = VALUES(mensagem),
            lida = FALSE,
            criado_em = CURRENT_TIMESTAMP
    `;

    db.query(
        sql,
        [respostaId],
        callback
    );
}

function criarNotificacaoNovoSeguidor(
    seguidorId,
    seguidoId,
    callback
) {
    const sql = `
        INSERT INTO notificacoes (
            usuario_id,
            usuario_referencia_id,
            tipo,
            mensagem
        )
        SELECT
            ?,
            u.id,
            'novo_seguidor',
            CONCAT(
                u.nome,
                ' começou a seguir você.'
            )
        FROM usuarios u
        WHERE u.id = ?
        ON DUPLICATE KEY UPDATE
            mensagem = VALUES(mensagem),
            lida = FALSE,
            criado_em = CURRENT_TIMESTAMP
    `;

    db.query(
        sql,
        [
            seguidoId,
            seguidorId
        ],
        callback
    );
}

function criarNotificacaoStatusItem(
    itemId,
    status,
    callback
) {
    const sql = `
        INSERT INTO notificacoes (
            usuario_id,
            item_id,
            tipo,
            mensagem
        )
        SELECT
            s.usuario_id,
            s.item_id,
            'status_item_atualizado',
            CONCAT(
                'O status do item "',
                i.titulo,
                '" foi atualizado para: ',
                ?,
                '.'
            )
        FROM solicitacoes s
        INNER JOIN itens i
            ON i.id = s.item_id
        WHERE s.item_id = ?
            AND s.status IN ('pendente', 'aceita')
        ON DUPLICATE KEY UPDATE
            mensagem = VALUES(mensagem),
            lida = FALSE,
            criado_em = CURRENT_TIMESTAMP
    `;

    db.query(
        sql,
        [
            status,
            itemId
        ],
        callback
    );
}

// Os relacionamentos são opcionais: o aviso continua consultável se o item ou o perfil de referência deixar de existir.
function listarPorUsuario(
    usuarioId,
    callback
) {
   const sql = `
    SELECT
        n.id,
        n.item_id,
        n.conversa_id,
        n.usuario_referencia_id,
        n.tipo,
        n.mensagem,
        n.lida,
        n.criado_em,
        i.titulo AS item_titulo,
        i.status AS item_status,
        u.nome AS usuario_referencia_nome
    FROM notificacoes n
    LEFT JOIN itens i
        ON i.id = n.item_id
    LEFT JOIN usuarios u
        ON u.id = n.usuario_referencia_id
    WHERE n.usuario_id = ?
        AND (n.usuario_referencia_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM bloqueios_usuarios bu
            WHERE (bu.bloqueador_id = n.usuario_id AND bu.bloqueado_id = n.usuario_referencia_id)
               OR (bu.bloqueador_id = n.usuario_referencia_id AND bu.bloqueado_id = n.usuario_id)
        ))
    ORDER BY
        n.lida ASC,
        n.criado_em DESC
`;
    db.query(
        sql,
        [usuarioId],
        callback
    );
}

function marcarComoLida(
    notificacaoId,
    usuarioId,
    callback
) {
    const sql = `
        UPDATE notificacoes
        SET lida = TRUE
        WHERE id = ?
            AND usuario_id = ?
    `;

    db.query(
        sql,
        [
            notificacaoId,
            usuarioId
        ],
        callback
    );
}

function removerPorItem(
    itemId,
    usuarioId,
    callback
) {
    const sql = `
        DELETE FROM notificacoes
        WHERE item_id = ?
            AND usuario_id = ?
            AND tipo = 'lembrete_status_item'
    `;

    db.query(
        sql,
        [
            itemId,
            usuarioId
        ],
        callback
    );
}

module.exports = {
    criarLembreteStatus,
    listarPorUsuario,
    marcarComoLida,
    removerPorItem,
    criarNotificacaoNovaSolicitacao,
    criarNotificacaoNovaPergunta,
    criarNotificacaoRespostaPergunta,
    criarNotificacaoNovoSeguidor,
    criarNotificacaoStatusItem,
};
