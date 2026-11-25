const db = require("../config/database");
const bloqueios = require("../services/bloqueioService");

// dados das solicitações
function criarSolicitacao(solicitacao, callback) {
    const sql = `
        INSERT INTO solicitacoes
        (item_id, usuario_id, mensagem)
        VALUES (?, ?, ?)
    `;

    db.query(
        sql,
        [
            solicitacao.item_id,
            solicitacao.usuario_id,
            solicitacao.mensagem
        ],
        callback
    );
}

// Serializa o pedido com a ação de bloquear e não permite solicitações já abertas entre contas bloqueadas.
async function criarSolicitacaoProtegida(itemId, interessadoId, doadorId, mensagem) {
    const conexao = await db.promise().getConnection();
    try {
        await conexao.beginTransaction();
        const [itens] = await conexao.query(
            "SELECT usuario_id, status FROM itens WHERE id = ? FOR UPDATE",
            [itemId]
        );
        const item = itens[0];
        if (!item || Number(item.usuario_id) !== Number(doadorId) || item.status !== "Disponível") {
            const erro = new Error("Este item não está mais disponível."); erro.status = 404; throw erro;
        }
        if (!await bloqueios.travarPar(conexao, interessadoId, doadorId)) {
            const erro = new Error("Não foi possível verificar a disponibilidade do contato."); erro.status = 404; throw erro;
        }
        const estado = await bloqueios.estado(conexao, interessadoId, doadorId, true);
        if (!estado.pode_enviar) {
            const erro = new Error("Não é possível enviar uma solicitação para este usuário."); erro.status = 403; throw erro;
        }
        const [ativas] = await conexao.query(
            "SELECT id FROM solicitacoes WHERE item_id = ? AND usuario_id = ? AND status IN ('pendente', 'aceita') LIMIT 1 FOR UPDATE",
            [itemId, interessadoId]
        );
        if (ativas.length) {
            const erro = new Error("Você já possui uma solicitação ativa para este item."); erro.status = 409; throw erro;
        }
        const [resultado] = await conexao.query(
            "INSERT INTO solicitacoes (item_id, usuario_id, mensagem) VALUES (?, ?, ?)",
            [itemId, interessadoId, mensagem]
        );
        await conexao.commit();
        return resultado.insertId;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

function buscarSolicitacaoAtiva(
    itemId,
    usuarioId,
    callback
) {
    const sql = `
        SELECT
            id,
            status
        FROM solicitacoes
        WHERE item_id = ?
        AND usuario_id = ?
        AND status IN ('pendente', 'aceita')
        LIMIT 1
    `;

    db.query(
        sql,
        [itemId, usuarioId],
        callback
    );
}

function listarMinhasSolicitacoes(usuario_id, callback) {
    const sql = `
        SELECT
            s.*,
            i.titulo AS item_titulo,
            (
                SELECT caminho_imagem
                FROM imagens_itens
                WHERE item_id = i.id
                ORDER BY id
                LIMIT 1
            ) AS item_imagem,
            u.nome AS nome_doador
        FROM solicitacoes s
        JOIN itens i ON s.item_id = i.id
        JOIN usuarios u ON i.usuario_id = u.id
        WHERE s.usuario_id = ?
        AND NOT EXISTS (
            SELECT 1 FROM bloqueios_usuarios bu
            WHERE (bu.bloqueador_id = s.usuario_id AND bu.bloqueado_id = i.usuario_id)
               OR (bu.bloqueador_id = i.usuario_id AND bu.bloqueado_id = s.usuario_id)
        )
        ORDER BY s.id DESC
    `;

    db.query(sql, [usuario_id], callback);
}

function listarSolicitacoesRecebidas(
    usuarioId,
    callback
) {
    const sql = `
        SELECT
            s.id,
            s.item_id,
            s.usuario_id,
            s.mensagem,
            s.status,
            s.criado_em,
            i.titulo AS item_titulo,
            (
                SELECT caminho_imagem
                FROM imagens_itens
                WHERE item_id = i.id
                ORDER BY id
                LIMIT 1
            ) AS item_imagem,
            u.nome AS nome_interessado,
            u.cidade AS cidade_interessado,
            u.bairro AS bairro_interessado
        FROM solicitacoes s
        JOIN itens i ON s.item_id = i.id
        JOIN usuarios u ON s.usuario_id = u.id
        WHERE i.usuario_id = ?
        AND NOT EXISTS (
            SELECT 1 FROM bloqueios_usuarios bu
            WHERE (bu.bloqueador_id = s.usuario_id AND bu.bloqueado_id = i.usuario_id)
               OR (bu.bloqueador_id = i.usuario_id AND bu.bloqueado_id = s.usuario_id)
        )
        ORDER BY s.id DESC
    `;

    db.query(
        sql,
        [usuarioId],
        callback
    );
}

// Só o autor pode apagar o próprio pedido, e apenas enquanto ele estiver pendente.
function excluirSolicitacao(
    id,
    usuarioId,
    callback
) {
    const sql = `
        DELETE FROM solicitacoes
        WHERE id = ?
            AND usuario_id = ?
            AND status = 'pendente'
    `;

    db.query(
        sql,
        [
            id,
            usuarioId
        ],
        callback
    );
}

// A recusa exige que o usuário seja o dono do item e confirma a atualização junto com a notificação ao interessado.
async function recusarSolicitacao(id, usuarioId) {
    const conexao = await db.promise().getConnection();
    try {
        await conexao.beginTransaction();
        const [resultado] = await conexao.query(`
            UPDATE solicitacoes s
            JOIN itens i ON i.id = s.item_id
            SET s.status = 'recusada'
            WHERE s.id = ? AND i.usuario_id = ? AND s.status = 'pendente'
        `, [id, usuarioId]);

        if (resultado.affectedRows === 0) {
            await conexao.rollback();
            return false;
        }

        await conexao.query(`
            INSERT INTO notificacoes (usuario_id, item_id, tipo, mensagem)
            SELECT s.usuario_id, s.item_id, 'solicitacao_recusada',
                LEFT(CONCAT('Sua solicitação para “', i.titulo, '” foi recusada.'), 255)
            FROM solicitacoes s
            JOIN itens i ON i.id = s.item_id
            WHERE s.id = ?
            ON DUPLICATE KEY UPDATE mensagem = VALUES(mensagem), lida = FALSE,
                criado_em = CURRENT_TIMESTAMP
        `, [id]);
        await conexao.commit();
        return true;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

module.exports = {
    criarSolicitacao,
    criarSolicitacaoProtegida,
    buscarSolicitacaoAtiva,
    listarMinhasSolicitacoes,
    listarSolicitacoesRecebidas,
    recusarSolicitacao,
    excluirSolicitacao
};
