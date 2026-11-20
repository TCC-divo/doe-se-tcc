const db = require("../config/database");

// dados das denúncias
function buscarReferencia(
    tipoReferencia,
    referenciaId,
    usuarioId,
    callback
) {
    // Uma mensagem só pode ser localizada para denúncia por quem faz parte da conversa.
    if (tipoReferencia === 'mensagem') {
        return db.query(`
            SELECT m.id, m.remetente_id AS autor_id
            FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
            WHERE m.id = ? AND (c.doador_id = ? OR c.interessado_id = ?)
        `, [referenciaId, usuarioId, usuarioId], callback);
    }

    const consultas = {
        usuario: `
            SELECT
                id,
                id AS autor_id
            FROM usuarios
            WHERE id = ?
        `,
        item: `
            SELECT
                id,
                usuario_id AS autor_id
            FROM itens
            WHERE id = ?
        `,
        comentario: `
            SELECT
                id,
                usuario_id AS autor_id
            FROM comentarios
            WHERE id = ?
        `
    };

    db.query(
        consultas[tipoReferencia],
        [referenciaId],
        callback
    );
}

function buscarDenunciaExistente(
    usuarioId,
    tipoReferencia,
    referenciaId,
    callback
) {
    const sql = `
        SELECT id
        FROM denuncias
        WHERE usuario_id = ?
            AND tipo_referencia = ?
            AND referencia_id = ?
        LIMIT 1
    `;

    db.query(
        sql,
        [
            usuarioId,
            tipoReferencia,
            referenciaId
        ],
        callback
    );
}

function criar(denuncia, callback) {
    const sql = `
        INSERT INTO denuncias
        (usuario_id, tipo, tipo_referencia, referencia_id, motivo)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            denuncia.usuario_id,
            denuncia.tipo,
            denuncia.tipo_referencia,
            denuncia.referencia_id,
            denuncia.motivo
        ],
        callback
    );
}


// Os LEFT JOIN mantêm a denúncia na lista mesmo quando o conteúdo alvo já foi removido.
function listarParaAdministracao(
    callback
) {
    const sql = `
        SELECT
            d.id,
            d.tipo,
            d.tipo_referencia,
            d.referencia_id,
            d.motivo,
            d.status,

            denunciante.id AS denunciante_id,
            denunciante.nome AS nome_denunciante,
            denunciante.email AS email_denunciante,

            CASE
                WHEN d.tipo_referencia = 'usuario'
                    THEN usuario_alvo.nome
                WHEN d.tipo_referencia = 'item'
                    THEN item_alvo.titulo
                WHEN d.tipo_referencia = 'comentario'
                    THEN comentario_alvo.comentario
                WHEN d.tipo_referencia = 'mensagem'
                    THEN mensagem_alvo.mensagem
                WHEN d.tipo_referencia = 'conversa'
                    THEN CONCAT('Conversa #', d.referencia_id, ' · ', COALESCE(denunciado_conversa.nome, 'usuário indisponível'))
            END AS alvo_descricao

        FROM denuncias d

        INNER JOIN usuarios denunciante
            ON denunciante.id = d.usuario_id

        LEFT JOIN usuarios usuario_alvo
            ON d.tipo_referencia = 'usuario'
            AND usuario_alvo.id = d.referencia_id

        LEFT JOIN itens item_alvo
            ON d.tipo_referencia = 'item'
            AND item_alvo.id = d.referencia_id

        LEFT JOIN comentarios comentario_alvo
            ON d.tipo_referencia = 'comentario'
            AND comentario_alvo.id = d.referencia_id

        LEFT JOIN mensagens mensagem_alvo
            ON d.tipo_referencia = 'mensagem'
            AND mensagem_alvo.id = d.referencia_id

        LEFT JOIN conversas conversa_alvo
            ON d.tipo_referencia = 'conversa' AND conversa_alvo.id = d.referencia_id
        LEFT JOIN usuarios denunciado_conversa
            ON denunciado_conversa.id = CASE WHEN conversa_alvo.doador_id = d.usuario_id
                THEN conversa_alvo.interessado_id ELSE conversa_alvo.doador_id END

        ORDER BY
            FIELD(
                d.status,
                'pendente',
                'em análise',
                'resolvida',
                'rejeitada'
            ),
            d.id DESC
    `;

    db.query(sql, callback);
}

function atualizarStatus(
    denunciaId,
    status,
    callback
) {
    const sql = `
        UPDATE denuncias
        SET status = ?
        WHERE id = ?
    `;

    db.query(
        sql,
        [
            status,
            denunciaId
        ],
        callback
    );
}

module.exports = {
    buscarReferencia,
    buscarDenunciaExistente,
    criar,
    listarParaAdministracao,
    atualizarStatus
};
