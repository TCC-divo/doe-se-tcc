const avaliacaoModel = require("../models/avaliacaoModel");

exports.criar = (req, res) => {
    const avaliadorId = req.usuario.id;

    const conversaId = Number(
        req.body.conversa_id
    );

    const nota = Number(req.body.nota);

    const comentario = String(
        req.body.comentario || ""
    ).trim();

    if (
        !Number.isInteger(conversaId) ||
        conversaId <= 0 ||
        !nota
    ) {
        return res.status(400).json({
            mensagem:
                "Informe a conversa e a nota."
        });
    }

    if (
        nota < 1 ||
        nota > 5 ||
        !Number.isInteger(nota)
    ) {
        return res.status(400).json({
            mensagem:
                "A nota deve ser um número inteiro entre 1 e 5."
        });
    }

    if (comentario.length > 500) {
        return res.status(400).json({
            mensagem:
                "O comentário da avaliação pode ter no máximo 500 caracteres."
        });
    }

    // A avaliação depende da confirmação de recebimento vinculada a esta conversa; não basta o status do item.

    avaliacaoModel.buscarConversaParaAvaliacao(
        conversaId,
        avaliadorId,
        (
            err,
            conversas
        ) => {
            if (err) {
                console.error(
                    "Erro ao buscar conversa:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao verificar a conversa."
                });
            }

            if (
                !conversas ||
                conversas.length === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Conversa não encontrada ou você não participa dela."
                });
            }

            const conversa = conversas[0];

            if (
                !conversa.entrega_confirmada_em
            ) {
                return res.status(400).json({
                    mensagem:
                        "A avaliação fica disponível nesta conversa após a confirmação de recebimento."
                });
            }

            // O destinatário da nota é obtido da conversa, sem aceitar um usuário escolhido pelo formulário.
            const avaliadoId =
                Number(conversa.doador_id) ===
                Number(avaliadorId)
                    ? conversa.interessado_id
                    : conversa.doador_id;

            avaliacaoModel.verificarAvaliacao(
                conversaId,
                avaliadorId,
                (
                    erroAvaliacao,
                    avaliacoes
                ) => {
                    if (erroAvaliacao) {
                        console.error(
                            "Erro ao verificar avaliação:",
                            erroAvaliacao
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao verificar avaliação."
                        });
                    }

                    if (
                        avaliacoes &&
                        avaliacoes.length > 0
                    ) {
                        return res.status(400).json({
                            mensagem:
                                "Você já avaliou esta negociação."
                        });
                    }

                    const avaliacao = {
                        conversa_id: conversaId,
                        avaliador_id: avaliadorId,
                        avaliado_id: avaliadoId,
                        nota,
                        comentario
                    };

                    avaliacaoModel.criar(
                        avaliacao,
                        (
                            erroCriacao,
                            result
                        ) => {
                            if (erroCriacao) {
                                // A restrição de unicidade também cobre dois envios que passem juntos pela consulta de avaliação existente.
                                if (erroCriacao.code === "ER_DUP_ENTRY") return res.status(409).json({mensagem:"Você já avaliou esta negociação."});
                                console.error(
                                    "Erro ao criar avaliação:",
                                    erroCriacao
                                );

                                return res.status(500).json({
                                    mensagem:
                                        "Erro ao enviar avaliação."
                                });
                            }

                            return res.status(201).json({
                                mensagem:
                                    "Avaliação enviada com sucesso!",
                                id: result.insertId
                            });
                        }
                    );
                }
            );
        }
    );
};

//mostra as avaliações que um  usuário recebeu no seu perfil publico para medir sua reputação
exports.listarPorUsuario = (req, res) => {
    avaliacaoModel.listarPorUsuario(
        req.params.id,
        (err, resultados) => {
            if (err) {
                console.error("Erro ao listar avaliações:", err);
                return res.status(500).json({
                    mensagem: "Erro ao listar avaliações."
                });
            }

            return res.status(200).json(resultados || []);
        }
    );
};
