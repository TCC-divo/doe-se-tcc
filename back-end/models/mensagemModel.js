const db = require("../config/database");
const bloqueios = require('../services/bloqueioService');

// dados das mensagens
function verificarParticipante(conversaId, usuarioId, callback) {
    const sql = `
        SELECT *
        FROM conversas
        WHERE id = ?
        AND (doador_id = ? OR interessado_id = ?)
        AND NOT EXISTS (
            SELECT 1 FROM bloqueios_usuarios bu
            WHERE (bu.bloqueador_id = conversas.doador_id AND bu.bloqueado_id = conversas.interessado_id)
               OR (bu.bloqueador_id = conversas.interessado_id AND bu.bloqueado_id = conversas.doador_id)
        )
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

async function criarMensagemProtegida(conversaId, remetenteId, mensagem) {
    const conexao = await db.promise().getConnection();
    try {
        await conexao.beginTransaction();
        const [conversas] = await conexao.query('SELECT doador_id, interessado_id FROM conversas WHERE id = ? AND (doador_id = ? OR interessado_id = ?)', [conversaId, remetenteId, remetenteId]);
        if (!conversas.length) { const erro = new Error('Conversa não encontrada ou você não participa dela.'); erro.status = 404; throw erro; }
        const { doador_id, interessado_id } = conversas[0];
        if (!await bloqueios.travarPar(conexao, doador_id, interessado_id)) { const erro = new Error('Conversa indisponível.'); erro.status = 404; throw erro; }
        const outro = Number(doador_id) === Number(remetenteId) ? interessado_id : doador_id;
        const estado = await bloqueios.estado(conexao, remetenteId, outro, true);
        if (!estado.pode_enviar) { const erro = new Error('Não é possível enviar mensagens nesta conversa.'); erro.status = 403; throw erro; }
        const [resultado] = await conexao.query('INSERT INTO mensagens (conversa_id, remetente_id, mensagem) VALUES (?, ?, ?)', [conversaId, remetenteId, mensagem]);
        await conexao.commit(); return resultado;
    } catch (erro) { await conexao.rollback(); throw erro; }
    finally { conexao.release(); }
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
    criarMensagemProtegida,
    listarMensagens,
    marcarComoLidas
};
