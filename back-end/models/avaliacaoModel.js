const db = require("../config/database");

function buscarUsuario(avaliadoId, callback) {
    const sql = `
        SELECT id, nome
        FROM usuarios
        WHERE id = ?
    `;

    db.query(sql, [avaliadoId], callback);
}

function verificarAvaliacao(
    conversaId,
    avaliadorId,
    callback
) {
    const sql = `
        SELECT id
        FROM avaliacoes
        WHERE conversa_id = ?
            AND avaliador_id = ?
    `;

    db.query(
        sql,
        [
            conversaId,
            avaliadorId
        ],
        callback
    );
}

// Restringe a consulta ao participante e vincula a entrega à conversa específica, não apenas ao item.
function buscarConversaParaAvaliacao(
    conversaId,
    usuarioId,
    callback
) {
    const sql = `
        SELECT
            c.id,
            c.item_id,
            c.doador_id,
            c.interessado_id,
            e.confirmada_em AS entrega_confirmada_em
        FROM conversas c
        LEFT JOIN entregas_doacoes e
            ON e.item_id = c.item_id AND e.conversa_id = c.id
        WHERE c.id = ?
            AND (
                c.doador_id = ?
                OR c.interessado_id = ?
            )
    `;

    db.query(
        sql,
        [
            conversaId,
            usuarioId,
            usuarioId
        ],
        callback
    );
}

function criar(avaliacao, callback) {
    const sql = `
    INSERT INTO avaliacoes
    (
        conversa_id,
        avaliador_id,
        avaliado_id,
        nota,
        comentario
    )
    VALUES (?, ?, ?, ?, ?)
`;
    db.query(
        sql,
        [
            avaliacao.conversa_id,
            avaliacao.avaliador_id,
            avaliacao.avaliado_id,
            avaliacao.nota,
            avaliacao.comentario
        ],
        callback
    );
}

function listarPorUsuario(usuarioId, callback) {
    const sql = `
        SELECT
            a.id,
            a.avaliador_id,
            a.avaliado_id,
            a.nota,
            a.comentario,
            a.data,
            u.nome AS nome_avaliador
        FROM avaliacoes a
        JOIN usuarios u ON a.avaliador_id = u.id
        WHERE a.avaliado_id = ?
        ORDER BY a.id DESC
    `;

    db.query(sql, [usuarioId], callback);
}

module.exports = {
    buscarUsuario,
    verificarAvaliacao,
    criar,
    listarPorUsuario,
    buscarConversaParaAvaliacao,
};
