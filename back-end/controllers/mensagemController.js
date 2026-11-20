const mensagemModel = require("../models/mensagemModel");
const notificacaoModel = require("../models/notificacaoModel");

// mensagens do chat
// A mensagem chega por HTTP e é salva antes da emissão pelo Socket.IO para a sala da conversa.
exports.enviarMensagem = (req, res) => {
    const conversaId = req.params.id;
    const usuarioId = req.usuario.id;
    const mensagem = String(req.body.mensagem || "").trim();

    if (!mensagem) {
        return res.status(400).json({
            mensagem: "A mensagem não pode estar vazia."
        });
    }

    if (mensagem.length > 1000) {
        return res.status(400).json({
            mensagem:
                "A mensagem pode ter no máximo 1000 caracteres."
        });
    }

    if (process.env.DOE_SE_SEGURANCA_CHAT === '1') {
        return mensagemModel.criarMensagemProtegida(conversaId, usuarioId, mensagem).then(result => {
            notificacaoModel.criarLembreteStatus(conversaId, usuarioId, erro => {
                if (erro) console.error('Erro ao criar lembrete de status:', erro);
                req.app.get('io')?.to(`conversa_${conversaId}`).emit('nova_mensagem', {
                    id: result.insertId, conversa_id: Number(conversaId), remetente_id: usuarioId, mensagem
                });
                return res.status(201).json({ mensagem: 'Mensagem enviada com sucesso!', id: result.insertId });
            });
        }).catch(erro => {
            if (erro.status) return res.status(erro.status).json({ mensagem: erro.message });
            console.error('Erro ao enviar mensagem:', erro);
            return res.status(500).json({ mensagem: 'Erro ao enviar mensagem.' });
        });
    }

    mensagemModel.verificarParticipante(
        conversaId,
        usuarioId,
        (err, conversas) => {
            if (err) {
                console.error("Erro ao verificar conversa:", err);
                return res.status(500).json({
                    mensagem: "Erro ao verificar conversa."
                });
            }

            if (!conversas || conversas.length === 0) {
                return res.status(404).json({
                    mensagem: "Conversa não encontrada ou você não participa dela."
                });
            }

            mensagemModel.criarMensagem(
                conversaId,
                usuarioId,
                mensagem,
                (err, result) => {
                    if (err) {
                        console.error("Erro ao criar mensagem:", err);
                        return res.status(500).json({
                            mensagem: "Erro ao enviar mensagem."
                        });
                    }

                    notificacaoModel.criarLembreteStatus(
                        conversaId,
                        usuarioId,
                        erroNotificacao => {
                            if (erroNotificacao) {
                                console.error(
                                    "Erro ao criar lembrete de status:",
                                    erroNotificacao
                                );
                            }

                            // atualização em tempo real

                            const io = req.app.get("io");

                            if (io) {
                                io.to(
                                    `conversa_${conversaId}`
                                ).emit(
                                    "nova_mensagem",
                                    {
                                        id: result.insertId,
                                        conversa_id: Number(conversaId),
                                        remetente_id: usuarioId,
                                        mensagem: mensagem
                                    }
                                );
                            }

                            return res.status(201).json({
                                mensagem: "Mensagem enviada com sucesso!",
                                id: result.insertId
                            });
                        }
                    );
                }
            );
        }
    );
};

exports.listarMensagens = (req, res) => {
    const conversaId = req.params.id;
    const usuarioId = req.usuario.id;

    mensagemModel.verificarParticipante(
        conversaId,
        usuarioId,
        (err, conversas) => {
            if (err) {
                console.error("Erro ao verificar conversa:", err);
                return res.status(500).json({
                    mensagem: "Erro ao verificar conversa."
                });
            }

            if (!conversas || conversas.length === 0) {
                return res.status(404).json({
                    mensagem: "Conversa não encontrada ou você não participa dela."
                });
            }

            mensagemModel.listarMensagens(
                conversaId,
                (err, mensagens) => {
                    if (err) {
                        console.error("Erro ao listar mensagens:", err);
                        return res.status(500).json({
                            mensagem: "Erro ao listar mensagens."
                        });
                    }

                    return res.status(200).json(mensagens || []);
                }
            );
        }
    );
};

exports.marcarComoLidas = (req, res) => {
    const conversaId = req.params.id;
    const usuarioId = req.usuario.id;

    // O limite enviado pela tela evita marcar como lidas mensagens que chegaram depois do histórico exibido.
    const ateId = req.body?.ate_id == null ? null : Number(req.body.ate_id);
    if (ateId !== null && (!Number.isSafeInteger(ateId) || ateId <= 0)) {
        return res.status(400).json({mensagem:'Identificador de mensagem inválido.'});
    }

    mensagemModel.verificarParticipante(
        conversaId,
        usuarioId,
        (err, conversas) => {
            if (err) {
                console.error("Erro ao verificar conversa:", err);
                return res.status(500).json({
                    mensagem: "Erro ao verificar conversa."
                });
            }

            if (!conversas || conversas.length === 0) {
                return res.status(404).json({
                    mensagem: "Conversa não encontrada ou você não participa dela."
                });
            }

            mensagemModel.marcarComoLidas(
                conversaId,
                usuarioId,
                ateId,
                (err, resultado) => {
                    if (err) {
                        console.error("Erro ao marcar mensagens como lidas:", err);
                        return res.status(500).json({
                            mensagem: "Erro ao marcar mensagens como lidas."
                        });
                    }

                    if (resultado.affectedRows > 0) {
                        req.app.get('io')?.to(`conversa_${conversaId}`).emit('mensagens_lidas');
                    }
                    return res.status(200).json({
                        mensagem: "Mensagens marcadas como lidas."
                    });
                }
            );
        }
    );
};
