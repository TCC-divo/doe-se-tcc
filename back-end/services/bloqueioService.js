const db = require('../config/database');

// Ambos os caminhos de bloqueio e de envio devem travar as contas na mesma ordem.
async function travarPar(conexao, primeiro, segundo) {
    const ids = [Number(primeiro), Number(segundo)].sort((a, b) => a - b);
    const [usuarios] = await conexao.query('SELECT id FROM usuarios WHERE id IN (?, ?) ORDER BY id FOR UPDATE', ids);
    return usuarios.length === 2;
}

async function estado(conexao, usuarioId, alvoId, bloquearLeitura = false) {
    const [linhas] = await conexao.query(`SELECT bloqueador_id FROM bloqueios_usuarios
        WHERE (bloqueador_id = ? AND bloqueado_id = ?) OR (bloqueador_id = ? AND bloqueado_id = ?)${bloquearLeitura ? ' FOR UPDATE' : ''}`,
        [usuarioId, alvoId, alvoId, usuarioId]);
    return { bloqueado_por_mim: linhas.some(linha => Number(linha.bloqueador_id) === Number(usuarioId)), pode_enviar: linhas.length === 0 };
}

async function alterar(usuarioId, alvoId, bloquear) {
    const conexao = await db.promise().getConnection();
    try {
        await conexao.beginTransaction();
        if (!await travarPar(conexao, usuarioId, alvoId)) {
            const erro = new Error('Usuário não encontrado.'); erro.status = 404; throw erro;
        }
        if (bloquear) {
            await conexao.query('INSERT INTO bloqueios_usuarios (bloqueador_id, bloqueado_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE id=id', [usuarioId, alvoId]);
        } else {
            await conexao.query('DELETE FROM bloqueios_usuarios WHERE bloqueador_id = ? AND bloqueado_id = ?', [usuarioId, alvoId]);
        }
        const resultado = await estado(conexao, usuarioId, alvoId, true);
        const [conversas] = await conexao.query('SELECT id FROM conversas WHERE (doador_id = ? AND interessado_id = ?) OR (doador_id = ? AND interessado_id = ?)', [usuarioId, alvoId, alvoId, usuarioId]);
        await conexao.commit();
        return { ...resultado, conversas: conversas.map(c => c.id) };
    } catch (erro) {
        await conexao.rollback(); throw erro;
    } finally { conexao.release(); }
}

module.exports = { travarPar, estado, alterar };
