const solicitacaoModel = require("../models/solicitacaoModel");
const itemModel = require("../models/itemModel");
const conversaService = require("../services/conversaService");
const notificacaoModel =
    require("../models/notificacaoModel");

// solicitações de interesse

exports.criarSolicitacao = (req, res) => {
    const { item_id, mensagem } = req.body;
    const mensagemNormalizada = String(
        mensagem || ""
    ).trim();

    if (!item_id || !mensagemNormalizada) {
        return res.status(400).json({
            mensagem: "Informe o item desejado e envie uma mensagem."
        });
    }

    if (mensagemNormalizada.length > 1000) {
        return res.status(400).json({
            mensagem:
                "A mensagem de interesse pode ter no máximo 1000 caracteres."
        });
    }

    itemModel.buscarItemPorId(
        item_id,
        (erroItem, itens) => {
            if (erroItem) {
                console.error(
                    "Erro ao buscar item:",
                    erroItem
                );

                return res.status(500).json({
                    mensagem: "Erro ao verificar o item."
                });
            }

            if (!itens || itens.length === 0) {
                return res.status(404).json({
                    mensagem: "Item não encontrado."
                });
            }

            const item = itens[0];

            if (item.usuario_id === req.usuario.id) {
                return res.status(403).json({
                    mensagem: "Você não pode demonstrar interesse no seu próprio item."
                });
            }

            if (item.status !== "Disponível") {
                return res.status(400).json({
                    mensagem: "Este item não está mais disponível."
                });
            }

            // Solicitações pendentes ou aceitas impedem outro pedido do mesmo usuário para este item.
            solicitacaoModel.buscarSolicitacaoAtiva(
                item_id,
                req.usuario.id,
                (erroSolicitacao, solicitacoes) => {
                    if (erroSolicitacao) {
                        console.error(
                            "Erro ao verificar solicitação existente:",
                            erroSolicitacao
                        );

                        return res.status(500).json({
                            mensagem: "Erro ao verificar solicitações existentes."
                        });
                    }

                    if (solicitacoes && solicitacoes.length > 0) {
                        return res.status(409).json({
                            mensagem: "Você já possui uma solicitação ativa para este item."
                        });
                    }

                    const solicitacao = {
                        item_id,
                        usuario_id: req.usuario.id,
                        mensagem: mensagemNormalizada
                    };

                    solicitacaoModel.criarSolicitacao(
                        solicitacao,
                        (err, result) => {
                            if (err) {
                                console.error(
                                    "Erro ao criar solicitação:",
                                    err
                                );

                                return res.status(500).json({
                                    mensagem:
                                        "Erro ao criar solicitação."
                                });
                            }

                            notificacaoModel.criarNotificacaoNovaSolicitacao(
                                result.insertId,
                                erroNotificacao => {
                                    if (erroNotificacao) {
                                        console.error(
                                            "Erro ao criar notificação de solicitação:",
                                            erroNotificacao
                                        );
                                    }

                                    return res.status(201).json({
                                        mensagem:
                                            "Solicitação enviada com sucesso!"
                                    });
                                }
                            );
                        }
                    );
                }
            );
        }
    );
};


exports.listarMinhasSolicitacoes = (req, res) => {
    solicitacaoModel.listarMinhasSolicitacoes(req.usuario.id, (err, results) => {
        if (err) {
            console.error("Erro ao listar solicitações:", err);
            return res.status(500).json({
                mensagem: "Erro ao listar solicitações."
            });
        }

        return res.status(200).json(results || []);
    });
};

exports.listarSolicitacoesRecebidas = (req, res) => {
    solicitacaoModel.listarSolicitacoesRecebidas(
        req.usuario.id,
        (err, results) => {
            if (err) {
                console.error(
                    "Erro ao listar solicitações recebidas:",
                    err
                );

                return res.status(500).json({
                    mensagem: "Erro ao listar solicitações recebidas."
                });
            }

            return res.status(200).json(
                results || []
            );
        }
    );
};

exports.atualizarStatus = (req, res) => {
    const statusValidos = [
        "aceita",
        "recusada"
    ];

    const status = req.body.status;

    if (!statusValidos.includes(status)) {
        return res.status(400).json({
            mensagem:
                "Status inválido. Escolha entre: aceita ou recusada."
        });
    }

    if (status === 'recusada') {
        return recusarSolicitacao(req, res);
    }

    // O serviço confirma a permissão do doador e grava aceite, conversa e notificação na mesma transação.
    return conversaService.aceitarSolicitacao(req.params.id, req.usuario.id)
        .then(resultado => {
            if (!resultado.encontrada) {
                return res.status(404).json({
                    mensagem: "Solicitação não encontrada ou você não tem permissão."
                });
            }

            return res.status(200).json({
                mensagem: resultado.criada
                    ? "Solicitação aceita e conversa criada com sucesso!"
                    : "Solicitação aceita. A conversa já existia.",
                conversaId: resultado.conversaId
            });
        })
        .catch(erro => {
            if (erro.status) return res.status(erro.status).json({ mensagem: erro.message });
            console.error("Erro ao aceitar solicitação:", erro);
            return res.status(500).json({ mensagem: "Erro ao aceitar solicitação." });
        });
};

exports.excluirSolicitacao = (req, res) => {
    solicitacaoModel.excluirSolicitacao(
        req.params.id,
        req.usuario.id,
        (err, result) => {
            if (err) {
                console.error("Erro ao excluir solicitação:", err);
                return res.status(500).json({
                    mensagem: "Erro ao excluir solicitação."
                });
            }

            if (!result || result.affectedRows === 0) {
                return res.status(404).json({
                    mensagem: "Solicitação não encontrada ou sem permissão."
                });
            }

            return res.status(200).json({
                mensagem: "Solicitação excluída com sucesso!"
            });
        }
    );
};

async function recusarSolicitacao(req, res) {
    try {
        const recusada = await solicitacaoModel.recusarSolicitacao(req.params.id, req.usuario.id);
        if (!recusada) {
            return res.status(404).json({mensagem:'Solicitação pendente não encontrada.'});
        }
        return res.status(200).json({mensagem:'Solicitação recusada. O interessado recebeu uma notificação.'});
    } catch (erro) {
        console.error('Erro ao recusar solicitação:', erro);
        return res.status(500).json({mensagem:'Não foi possível recusar a solicitação.'});
    }
}
