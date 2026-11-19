const db = require("../config/database");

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
    buscarSolicitacaoAtiva,
    listarMinhasSolicitacoes,
    listarSolicitacoesRecebidas,
    recusarSolicitacao,
    excluirSolicitacao
};
