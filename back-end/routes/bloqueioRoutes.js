const express = require('express');
const db = require('../config/database');
const autenticar = require('../middleware/auth');
const bloqueios = require('../services/bloqueioService');
const router = express.Router();
router.use(autenticar);

router.use('/:id', (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0 || id === Number(req.usuario.id)) return res.status(400).json({ mensagem: 'Usuário inválido.' });
    req.alvoId = id; next();
});

router.get('/:id', async (req, res) => {
    try {
        const [alvo] = await db.promise().query('SELECT id FROM usuarios WHERE id = ?', [req.alvoId]);
        if (!alvo.length) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
        return res.json(await bloqueios.estado(db.promise(), req.usuario.id, req.alvoId));
    } catch (erro) { console.error('Erro ao consultar bloqueio:', erro); return res.status(500).json({ mensagem: 'Não foi possível consultar o bloqueio.' }); }
});

async function atualizar(req, res, bloquear) {
    try {
        const { conversas, ...estado } = await bloqueios.alterar(req.usuario.id, req.alvoId, bloquear);
        for (const id of conversas) req.app.get('io')?.to(`conversa_${id}`).emit('bloqueio_atualizado');
        return res.json(estado);
    } catch (erro) { if (erro.status) return res.status(erro.status).json({ mensagem: erro.message }); console.error('Erro ao alterar bloqueio:', erro); return res.status(500).json({ mensagem: 'Não foi possível alterar o bloqueio.' }); }
}
router.put('/:id', (req, res) => atualizar(req, res, true));
router.delete('/:id', (req, res) => atualizar(req, res, false));
module.exports = router;
