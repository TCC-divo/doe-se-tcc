const comentarioModel = require("../models/comentarioModel");
const db = require("../config/database");
const notificacaoModel =
    require("../models/notificacaoModel");

exports.listar = (req, res) => {
    comentarioModel.listarPorItem(req.params.itemId, (err, results) => {
        if (err) {
            console.error("Erro ao listar comentários:", err);
            return res.status(500).json({
                mensagem: "Erro ao listar comentários."
            });
        }

        res.json(results || []);
    });
};

exports.criar = (req, res) => {
    const itemId = Number(req.params.itemId);
    if (!Number.isSafeInteger(itemId) || itemId <= 0) {
        return res.status(400).json({ mensagem: "Anúncio inválido." });
    }

    const texto = String(
        req.body.comentario || ""
    ).trim();

    // Sem parent_id o texto é uma pergunta; com esse ID, validamos a pergunta e a permissão do doador para responder.
    const parentId =
        req.body.parent_id === null ||
        req.body.parent_id === undefined ||
        req.body.parent_id === ""
            ? null
            : Number(req.body.parent_id);

    if (!texto) {
        return res.status(400).json({
            mensagem: "O comentário não pode estar vazio."
        });
    }

    if (texto.length > 500) {
        return res.status(400).json({
            mensagem:
                "O comentário pode ter no máximo 500 caracteres."
        });
    }

    if (
        parentId !== null &&
        (
            !Number.isInteger(parentId) ||
            parentId <= 0
        )
    ) {
        return res.status(400).json({
            mensagem: "Pergunta inválida."
        });
    }

    // Perguntas e respostas compartilham a gravação, mas notificam destinatários diferentes.
    const publicarComentario = () => {
        const comentario = {
            item_id: itemId,
            usuario_id: req.usuario.id,
            comentario: texto,
            parent_id: parentId
        };

        comentarioModel.criar(
            comentario,
            (err, result) => {
                if (err) {
                    console.error(
                        "Erro ao publicar comentário:",
                        err
                    );

                    return res.status(500).json({
                        mensagem:
                            "Erro ao publicar comentário."
                    });
                }

                const responderSucesso = () => {
                    return res.status(201).json({
                        mensagem: parentId
                            ? "Resposta publicada!"
                            : "Pergunta publicada!",
                        id: result.insertId
                    });
                };

                if (parentId === null) {
                    return notificacaoModel.criarNotificacaoNovaPergunta(
                        result.insertId,
                        erroNotificacao => {
                            if (erroNotificacao) {
                                console.error(
                                    "Erro ao criar notificação de pergunta:",
                                    erroNotificacao
                                );
                            }

                            return responderSucesso();
                        }
                    );
                }

                return notificacaoModel.criarNotificacaoRespostaPergunta(
                    result.insertId,
                    erroNotificacao => {
                        if (erroNotificacao) {
                            console.error(
                                "Erro ao criar notificação de resposta:",
                                erroNotificacao
                            );
                        }

                        return responderSucesso();
                    }
                );
            }
        );
    };

    if (parentId === null) {
        db.query("SELECT usuario_id FROM itens WHERE id = ?", [itemId], (erro, itens) => {
            if (erro) {
                return res.status(500).json({ mensagem: "Não foi possível verificar o anúncio." });
            }
            if (!itens.length) {
                return res.status(404).json({ mensagem: "Anúncio não encontrado." });
            }
            if (Number(itens[0].usuario_id) === Number(req.usuario.id)) {
                return res.status(403).json({ mensagem: "O anunciante pode responder às perguntas, mas não perguntar no próprio anúncio." });
            }
            publicarComentario();
        });
        return;
    }

    // A pergunta deve pertencer ao mesmo item, ser de primeiro nível e receber resposta somente do dono do anúncio.
    comentarioModel.buscarPerguntaParaResposta(
        parentId,
        itemId,
        (err, resultados) => {
            if (err) {
                console.error(
                    "Erro ao validar pergunta:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao validar a pergunta."
                });
            }

            const pergunta = resultados[0];

            if (!pergunta) {
                return res.status(404).json({
                    mensagem:
                        "A pergunta não foi encontrada neste item."
                });
            }

            if (pergunta.parent_id !== null) {
                return res.status(400).json({
                    mensagem:
                        "Só é possível responder perguntas."
                });
            }

            if (
                Number(pergunta.dono_item_id) !==
                Number(req.usuario.id)
            ) {
                return res.status(403).json({
                    mensagem:
                        "Somente o dono do item pode responder."
                });
            }

            return publicarComentario();
        }
    );
};

exports.excluir = (req, res) => {
    comentarioModel.excluir(
        req.params.id,
        req.usuario.id,
        (err, result) => {
            if (err) {
                console.error("Erro ao excluir comentário:", err);
                return res.status(500).json({
                    mensagem: "Erro ao excluir comentário."
                });
            }

            if (!result.affectedRows) {
                return res.status(404).json({
                    mensagem: "Comentário não encontrado ou sem permissão."
                });
            }

            res.json({
                mensagem: "Comentário excluído!"
            });
        }
    );
};
