const conversaService = require("../services/conversaService");
const conversaModel =
    require("../models/conversaModel");

// conversas entre usuários
exports.criarConversa = (req, res) => {
    const solicitacaoId = req.params.id;
    const usuarioId = req.usuario.id;

    // Retoma a conversa pelo ID da solicitação; o serviço exige que o usuário participe e que o pedido esteja aceito.
    conversaService.obterOuCriarConversaDaSolicitacao(
        solicitacaoId,
        usuarioId,
        (err, resultado) => {
            if (err) {
                if (err.status) return res.status(err.status).json({ mensagem: err.message });
                console.error(
                    "Erro ao obter ou criar conversa:",
                    err
                );

                return res.status(500).json({
                    mensagem: "Erro ao criar conversa."
                });
            }

            if (!resultado.encontrada) {
                return res.status(404).json({
                    mensagem:
                        "Solicitação não encontrada ou você não participa dela."
                });
            }

            if (!resultado.aceita) {
                return res.status(400).json({
                    mensagem:
                        "A conversa só pode ser criada após a solicitação ser aceita."
                });
            }

            return res.status(
                resultado.criada ? 201 : 200
            ).json({
                mensagem: resultado.criada
                    ? "Conversa criada com sucesso!"
                    : "Conversa já existe.",
                conversaId: resultado.conversaId
            });
        }
    );
};


exports.listarMinhasConversas = (
    req,
    res
) => {
    conversaModel.listarMinhasConversas(
        req.usuario.id,
        (err, conversas) => {
            if (err) {
                console.error(
                    "Erro ao listar conversas:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao listar conversas."
                });
            }

            return res.status(200).json(
                conversas || []
            );
        }
    );
};

exports.buscarDetalhes = (
    req,
    res
) => {
    conversaModel.buscarDetalhesConversa(
        req.params.id,
        req.usuario.id,
        (
            err,
            conversas
        ) => {
            if (err) {
                console.error(
                    "Erro ao buscar detalhes da conversa:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao buscar detalhes da conversa."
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

            return res.status(200).json(
                conversas[0]
            );
        }
    );
};
