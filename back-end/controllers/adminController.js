const denunciaModel = require(
    "../models/denunciaModel"
);

const userModel = require(
    "../models/userModel"
);

const adminModel = require(
    "../models/adminModel"
);

const itemModel = require(
    "../models/itemModel"
);

const comentarioModel = require(
    "../models/comentarioModel"
);

const {
    removerImagens
} = require("../services/uploadService");

// ações da administração
exports.listarDenuncias = (
    req,
    res
) => {
    denunciaModel.listarParaAdministracao(
        (
            err,
            denuncias
        ) => {
            if (err) {
                console.error(
                    "Erro ao listar denúncias:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao listar denúncias."
                });
            }

            return res.status(200).json(
                denuncias || []
            );
        }
    );
};

exports.atualizarStatusDenuncia = (
    req,
    res
) => {
    const denunciaId = Number(
        req.params.id
    );

    const status = String(
        req.body.status || ""
    ).trim();

    const statusValidos = [
        "pendente",
        "em análise",
        "resolvida",
        "rejeitada"
    ];

    if (
        !Number.isInteger(denunciaId) ||
        denunciaId <= 0
    ) {
        return res.status(400).json({
            mensagem:
                "Identificador de denúncia inválido."
        });
    }

    if (
        !statusValidos.includes(status)
    ) {
        return res.status(400).json({
            mensagem:
                "Status de denúncia inválido."
        });
    }

    denunciaModel.atualizarStatus(
        denunciaId,
        status,
        (err, resultado) => {
            if (err) {
                console.error(
                    "Erro ao atualizar denúncia:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao atualizar denúncia."
                });
            }

            if (
                !resultado ||
                resultado.affectedRows === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Denúncia não encontrada."
                });
            }

            return res.status(200).json({
                mensagem:
                    "Status da denúncia atualizado."
            });
        }
    );
};

exports.listarUsuarios = (
    req,
    res
) => {
    userModel.listarParaAdministracao(
        (
            err,
            usuarios
        ) => {
            if (err) {
                console.error(
                    "Erro ao listar usuários:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao listar usuários."
                });
            }

            return res.status(200).json(
                usuarios || []
            );
        }
    );
};

exports.atualizarStatusUsuario = (
    req,
    res
) => {
    const usuarioId = Number(
        req.params.id
    );

    const status = String(
        req.body.status || ""
    ).trim();

    const statusValidos = [
        "ativo",
        "bloqueado"
    ];

    if (
        !Number.isInteger(usuarioId) ||
        usuarioId <= 0
    ) {
        return res.status(400).json({
            mensagem:
                "Identificador de usuário inválido."
        });
    }

    if (
        !statusValidos.includes(status)
    ) {
        return res.status(400).json({
            mensagem:
                "Status de usuário inválido."
        });
    }

    if (
        Number(usuarioId) ===
        Number(req.usuario.id)
    ) {
        return res.status(400).json({
            mensagem:
                "Você não pode alterar o status da própria conta."
        });
    }

    // Além de impedir a alteração da própria conta, preserva outras contas administrativas contra bloqueio por esta ação.
    adminModel.verificarAdministrador(
        usuarioId,
        (
            erroAdministrador,
            administradores
        ) => {
            if (erroAdministrador) {
                console.error(
                    "Erro ao verificar administrador:",
                    erroAdministrador
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao verificar permissão."
                });
            }

            if (
                administradores &&
                administradores.length > 0
            ) {
                return res.status(403).json({
                    mensagem:
                        "Não é permitido alterar uma conta administrativa."
                });
            }

            userModel.atualizarStatusAdministrativo(
                usuarioId,
                status,
                (
                    erroAtualizacao,
                    resultado
                ) => {
                    if (erroAtualizacao) {
                        console.error(
                            "Erro ao atualizar usuário:",
                            erroAtualizacao
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao atualizar usuário."
                        });
                    }

                    if (
                        !resultado ||
                        resultado.affectedRows === 0
                    ) {
                        return res.status(404).json({
                            mensagem:
                                "Usuário não encontrado."
                        });
                    }

                    return res.status(200).json({
                        mensagem:
                            "Status do usuário atualizado."
                    });
                }
            );
        }
    );
};

// A rota já exige administrador; por isso, esta exclusão usa o método sem filtro de proprietário do item.
exports.excluirItem = (
    req,
    res
) => {
    const itemId = Number(
        req.params.id
    );

    if (
        !Number.isInteger(itemId) ||
        itemId <= 0
    ) {
        return res.status(400).json({
            mensagem:
                "Identificador de item inválido."
        });
    }

    itemModel.listarImagensPorItem(
        itemId,
        (
            erroImagens,
            imagens
        ) => {
            if (erroImagens) {
                console.error(
                    "Erro ao buscar imagens do item:",
                    erroImagens
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao excluir item."
                });
            }

            itemModel.excluirItemAdministrativo(
                itemId,
                async (
                    err,
                    resultado
                ) => {
                    if (err) {
                        console.error(
                            "Erro ao excluir item:",
                            err
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao excluir item."
                        });
                    }

                    if (
                        !resultado ||
                        resultado.affectedRows === 0
                    ) {
                        return res.status(404).json({
                            mensagem:
                                "Item não encontrado."
                        });
                    }

                    try {
                        await removerImagens(
                            imagens
                        );
                    } catch (erroArquivos) {
                        console.error(
                            "Item removido, mas houve erro ao apagar imagens:",
                            erroArquivos
                        );
                    }

                    return res.status(200).json({
                        mensagem:
                            "Item removido com sucesso."
                    });
                }
            );
        }
    );
};

exports.excluirComentario = (
    req,
    res
) => {
    const comentarioId = Number(
        req.params.id
    );

    if (
        !Number.isInteger(comentarioId) ||
        comentarioId <= 0
    ) {
        return res.status(400).json({
            mensagem:
                "Identificador de comentário inválido."
        });
    }

    comentarioModel.excluirComoAdministrador(
        comentarioId,
        (
            err,
            resultado
        ) => {
            if (err) {
                console.error(
                    "Erro ao excluir comentário:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao excluir comentário."
                });
            }

            if (
                !resultado ||
                resultado.affectedRows === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Comentário não encontrado."
                });
            }

            return res.status(200).json({
                mensagem:
                    "Comentário removido com sucesso."
            });
        }
    );
};
