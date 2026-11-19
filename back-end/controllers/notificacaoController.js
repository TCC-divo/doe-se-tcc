const notificacaoModel =
    require("../models/notificacaoModel");

// notificações do usuário

exports.listarMinhas = (
    req,
    res
) => {
    notificacaoModel.listarPorUsuario(
        req.usuario.id,
        (
            err,
            notificacoes
        ) => {
            if (err) {
                console.error(
                    "Erro ao listar notificações:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao listar notificações."
                });
            }

            return res.status(200).json(
                notificacoes || []
            );
        }
    );
};

exports.marcarComoLida = (
    req,
    res
) => {
    // O ID da sessão acompanha o da notificação para que o model só atualize um aviso pertencente a essa conta.
    notificacaoModel.marcarComoLida(
        req.params.id,
        req.usuario.id,
        (
            err,
            result
        ) => {
            if (err) {
                console.error(
                    "Erro ao marcar notificação como lida:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao atualizar notificação."
                });
            }

            if (
                !result ||
                result.affectedRows === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Notificação não encontrada."
                });
            }

            return res.status(200).json({
                mensagem:
                    "Notificação marcada como lida."
            });
        }
    );
};