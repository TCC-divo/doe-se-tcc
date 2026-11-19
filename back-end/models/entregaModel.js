const db = require('../config/database');

// Bloqueia os registros lidos na transação para coordenar ações concorrentes de entrega do mesmo item.
async function alterarEntrega(conversaId, usuarioId, acao) {
    const conexao = await db.promise().getConnection();
    try {
        await conexao.beginTransaction();
        const [[conversa]] = await conexao.query(`
            SELECT c.item_id, c.doador_id, c.interessado_id, i.status
            FROM conversas c JOIN itens i ON i.id = c.item_id AND i.usuario_id = c.doador_id
            WHERE c.id = ? AND (c.doador_id = ? OR c.interessado_id = ?)
            FOR UPDATE
        `, [conversaId, usuarioId, usuarioId]);

        if (!conversa) throw Object.assign(Error('Conversa não encontrada.'), {status:404});
        // O doador registra ou cancela; somente o interessado daquela conversa confirma o recebimento.
        const responsavel = acao === 'confirmar' ? conversa.interessado_id : conversa.doador_id;
        if (Number(responsavel) !== usuarioId) {
            throw Object.assign(Error('Sua conta não pode realizar esta ação.'), {status:403});
        }
        const [[entrega]] = await conexao.query(`
            SELECT conversa_id, confirmada_em FROM entregas_doacoes WHERE item_id = ? FOR UPDATE
        `, [conversa.item_id]);
        if (entrega && Number(entrega.conversa_id) !== conversaId) {
            throw Object.assign(Error('A entrega já está vinculada a outra conversa.'), {status:409});
        }
        if (acao !== 'cancelar' && conversa.status === 'Cancelado') {
            throw Object.assign(Error('O item está cancelado.'), {status:409});
        }

        const novaConfirmacao = acao === 'confirmar' && entrega && !entrega.confirmada_em;
        if (acao === 'registrar') {
            if (!entrega) {
                await conexao.query('INSERT INTO entregas_doacoes (item_id, conversa_id) VALUES (?, ?)', [conversa.item_id, conversaId]);
            }
        } else if (acao === 'cancelar') {
            if (entrega?.confirmada_em) {
                throw Object.assign(Error('A entrega já foi confirmada.'), {status:409});
            }
            await conexao.query('DELETE FROM entregas_doacoes WHERE item_id = ? AND conversa_id = ?', [conversa.item_id, conversaId]);
        } else {
            if (!entrega) throw Object.assign(Error('O doador ainda precisa registrar a entrega neste chat.'), {status:409});
            // Confirmação e status Doado são gravados juntos. Repetir uma confirmação não altera novamente a data.
            if (novaConfirmacao) {
                await conexao.query('UPDATE entregas_doacoes SET confirmada_em = NOW() WHERE item_id = ?', [conversa.item_id]);
                await conexao.query("UPDATE itens SET status = 'Doado', data_doacao = COALESCE(data_doacao, NOW()) WHERE id = ?", [conversa.item_id]);
            }
        }
        await conexao.commit();
        return novaConfirmacao ? conversa.item_id : null;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

module.exports = {alterarEntrega};
