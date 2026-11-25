const db = require("../config/database");

// O aceite e a abertura posterior do chat usam o mesmo caminho para reaproveitar a conversa existente.
async function processarSolicitacao(solicitacaoId, usuarioId, aceitar) {
    const conexao = await db.promise().getConnection();
    try {
        await conexao.beginTransaction();
        // Os dois caminhos para criar conversa bloqueiam a solicitação e o item.
        const [solicitacoes] = await conexao.query(`
            SELECT s.item_id, s.usuario_id AS interessado_id, s.status,
                i.usuario_id AS doador_id, i.status AS item_status
            FROM solicitacoes s
            JOIN itens i ON i.id = s.item_id
            WHERE s.id = ? AND (i.usuario_id = ? OR s.usuario_id = ?)
            FOR UPDATE
        `, [solicitacaoId, usuarioId, usuarioId]);
        const solicitacao = solicitacoes[0];
        if (solicitacao) {
            const bloqueios = require('./bloqueioService');
            if (!await bloqueios.travarPar(conexao, solicitacao.doador_id, solicitacao.interessado_id)) {
                const erro = new Error('Não é possível acessar esta conversa.'); erro.status = 404; throw erro;
            }
            const estado = await bloqueios.estado(conexao, solicitacao.doador_id, solicitacao.interessado_id, true);
            if (!estado.pode_enviar) {
                const erro = new Error('Esta negociação está indisponível.'); erro.status = 403; throw erro;
            }
        }
        if (!solicitacao || (aceitar && (
            Number(solicitacao.doador_id) !== Number(usuarioId) ||
            solicitacao.status !== "pendente" ||
            !["Disponível", "Reservado"].includes(solicitacao.item_status)
        ))) {
            await conexao.rollback();
            return { encontrada: false };
        }
        // Abrir o chat não aceita a solicitação: esse caminho só prossegue se o doador já tiver aceitado.
        if (!aceitar && solicitacao.status !== "aceita") {
            await conexao.rollback();
            return { encontrada: true, aceita: false };
        }

        if (aceitar) {
            const [atualizacao] = await conexao.query(
                "UPDATE solicitacoes SET status = 'aceita' WHERE id = ? AND status = 'pendente'",
                [solicitacaoId]
            );
            if (atualizacao.affectedRows !== 1) throw new Error("Solicitação não atualizada.");
        }

        const participantes = [solicitacao.item_id, solicitacao.doador_id, solicitacao.interessado_id];
        const [conversas] = await conexao.query(`
            SELECT id FROM conversas
            WHERE item_id = ? AND doador_id = ? AND interessado_id = ?
            ORDER BY id LIMIT 1 FOR UPDATE
        `, participantes);
        const criada = conversas.length === 0;
        let conversaId = conversas[0]?.id;
        if (criada) {
            const [insercao] = await conexao.query(`
                INSERT INTO conversas (item_id, doador_id, interessado_id) VALUES (?, ?, ?)
            `, participantes);
            conversaId = insercao.insertId;
            if (!conversaId) throw new Error("Conversa não criada.");
        }

        if (aceitar) {
            await conexao.query(`
                INSERT INTO notificacoes (usuario_id, item_id, conversa_id, usuario_referencia_id, tipo, mensagem)
                SELECT s.usuario_id, s.item_id, ?, i.usuario_id, 'solicitacao_aceita',
                    LEFT(CONCAT('Sua solicitação para "', i.titulo,
                        '" foi aceita. Você já pode conversar com o doador.'), 255)
                FROM solicitacoes s
                JOIN itens i ON i.id = s.item_id
                WHERE s.id = ?
                ON DUPLICATE KEY UPDATE conversa_id = VALUES(conversa_id),
                    usuario_referencia_id = VALUES(usuario_referencia_id),
                    mensagem = VALUES(mensagem), lida = FALSE, criado_em = CURRENT_TIMESTAMP
            `, [conversaId, solicitacaoId]);
        }

        // Aceite, conversa e notificação são confirmados juntos; uma falha anterior leva ao rollback.
        await conexao.commit();
        return { encontrada: true, aceita: true, criada, conversaId };
    } catch (erro) {
        try {
            await conexao.rollback();
        } catch (erroRollback) {
            conexao.destroy();
            console.error("Erro ao reverter transação da solicitação:", erroRollback);
        }
        throw erro;
    } finally {
        conexao.release();
    }
}

function aceitarSolicitacao(solicitacaoId, doadorId) {
    return processarSolicitacao(solicitacaoId, doadorId, true);
}

function obterOuCriarConversaDaSolicitacao(solicitacaoId, usuarioId, callback) {
    processarSolicitacao(solicitacaoId, usuarioId, false).then(
        resultado => callback(null, resultado),
        erro => callback(erro)
    );
}

module.exports = { aceitarSolicitacao, obterOuCriarConversaDaSolicitacao };
