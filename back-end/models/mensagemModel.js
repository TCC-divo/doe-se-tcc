const db = require("../config/database");

// dados das mensagens
function verificarParticipante(conversaId, usuarioId, callback) {
    const sql = `
        SELECT *
        FROM conversas
        WHERE id = ?
        AND (doador_id = ? OR interessado_id = ?)
    `;

    db.query(
        sql,
        [conversaId, usuarioId, usuarioId],
        callback
    );
}

// O controller deve verificar a participação antes de chamar esta inserção ou a consulta do histórico.
function criarMensagem(conversaId, remetenteId, mensagem, callback) {
    const sql = `
        INSERT INTO mensagens
        (conversa_id, remetente_id, mensagem)
        VALUES (?, ?, ?)
    `;

    db.query(
        sql,
        [conversaId, remetenteId, mensagem],
        callback
    );
}

function listarMensagens(conversaId, callback) {
    const sql = `
        SELECT
            m.id,
            m.conversa_id,
            m.remetente_id,
            m.mensagem,
            m.lida,
            m.enviada_em,
            u.nome AS nome_remetente
        FROM mensagens m
        JOIN usuarios u ON m.remetente_id = u.id
        WHERE m.conversa_id = ?
        ORDER BY m.id ASC
    `;

    db.query(sql, [conversaId], callback);
}

// Atualiza apenas mensagens da outra pessoa; ateId nulo retira o limite superior de IDs.
function marcarComoLidas(conversaId, usuarioId, ateId, callback) {
    const sql = `
        UPDATE mensagens
        SET lida = 1
        WHERE conversa_id = ?
        AND remetente_id <> ?
        AND lida = 0
        AND (? IS NULL OR id <= ?)
    `;

    db.query(
        sql,
        [conversaId, usuarioId, ateId, ateId],
        callback
    );
}

module.exports = {
    verificarParticipante,
    criarMensagem,
    listarMensagens,
    marcarComoLidas
};
