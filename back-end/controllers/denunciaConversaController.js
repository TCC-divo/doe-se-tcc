const db = require('../config/database');
const tipos = new Set(['assédio ou ameaças', 'linguagem ofensiva', 'tentativa de golpe', 'compartilhamento indevido de dados pessoais', 'comportamento inadequado', 'outro motivo']);

exports.criar = async (req, res) => {
    const conversaId = Number(req.params.id);
    const usuarioId = Number(req.usuario.id);
    const { tipo } = req.body || {};
    const motivo = typeof req.body?.motivo === 'string' ? req.body.motivo.trim() : '';
    if (!Number.isSafeInteger(conversaId) || conversaId <= 0 || !tipos.has(tipo) || !motivo || motivo.length > 1000) {
        return res.status(400).json({ mensagem: 'Informe um motivo válido e uma descrição de até 1000 caracteres.' });
    }
    let conexao;
    try {
        conexao = await db.promise().getConnection();
        await conexao.beginTransaction();
        // Serializa denúncias simultâneas da mesma pessoa antes de conferir duplicatas.
        await conexao.query('SELECT id FROM usuarios WHERE id = ? FOR UPDATE', [usuarioId]);
        const [conversas] = await conexao.query('SELECT doador_id, interessado_id FROM conversas WHERE id = ? AND (doador_id = ? OR interessado_id = ?)', [conversaId, usuarioId, usuarioId]);
        if (!conversas.length) { await conexao.rollback(); return res.status(404).json({ mensagem: 'Conversa não encontrada.' }); }
        const [existentes] = await conexao.query("SELECT id FROM denuncias WHERE usuario_id = ? AND tipo_referencia = 'conversa' AND referencia_id = ? LIMIT 1", [usuarioId, conversaId]);
        if (existentes.length) { await conexao.rollback(); return res.status(409).json({ mensagem: 'Você já denunciou esta conversa.' }); }
        const conversa = conversas[0];
        const denunciado = Number(conversa.doador_id) === usuarioId ? conversa.interessado_id : conversa.doador_id;
        await conexao.query("INSERT INTO denuncias (usuario_id,tipo,tipo_referencia,referencia_id,motivo,denunciado_id) VALUES (?,?,'conversa',?,?,?)", [usuarioId, tipo, conversaId, motivo, denunciado]);
        await conexao.commit();
        return res.status(201).json({ mensagem: 'Denúncia enviada.' });
    } catch (erro) {
        if (conexao) await conexao.rollback();
        console.error('Erro ao denunciar conversa:', erro);
        return res.status(500).json({ mensagem: 'Não foi possível registrar a denúncia.' });
    } finally { conexao?.release(); }
};
