const denunciaModel = require("../models/denunciaModel");

const referenciasValidas = [
    "usuario",
    "item",
    "comentario",
    "mensagem"
];

// Cada alvo aceita motivos específicos, os mesmos oferecidos pelos formulários da interface.
const tiposPorReferencia = {
    item: [
        "item proibido ou inadequado",
        "conteúdo inadequado"
    ],
    usuario: [
        "não cumpriu o combinado",
        "violação de dados",
        "pratica de coerção",
        "conteúdo inadequado"
    ],
    mensagem: ["violação de dados", "pratica de coerção", "conteúdo inadequado"],
    comentario: [
        "violação de dados",
        "pratica de coerção",
        "conteúdo inadequado"
    ]
};

// denúncias
exports.criar = (req, res) => {
    const usuarioId = req.usuario.id;
    const tipo = req.body.tipo;
    const tipoReferencia = req.body.tipo_referencia;
    const referenciaId = Number(
        req.body.referencia_id
    );
    const motivo = String(req.body.motivo || "").trim();

    if (!referenciasValidas.includes(tipoReferencia)) {
        return res.status(400).json({
            mensagem: "Tipo de referência inválido. Use usuario, item, comentario ou mensagem."
        });
    }

    if (
        !tiposPorReferencia[
            tipoReferencia
        ].includes(tipo)
    ) {
        return res.status(400).json({
            mensagem:
                "Este motivo não é válido para denunciar esse conteúdo."
        });
    }

    if (
        !Number.isInteger(referenciaId) ||
        referenciaId <= 0 ||
        !motivo
    ) {
        return res.status(400).json({
            mensagem: "Informe o alvo da denúncia e o motivo."
        });
    }

    if (motivo.length > 1000) {
        return res.status(400).json({
            mensagem:
                "O motivo da denúncia pode ter no máximo 1000 caracteres."
        });
    }

    function criarDenuncia() {
        const denuncia = {
            usuario_id: usuarioId,
            tipo,
            tipo_referencia: tipoReferencia,
            referencia_id: referenciaId,
            motivo
        };

        denunciaModel.criar(denuncia, (err, result) => {
            if (err) {
                console.error("Erro ao criar denúncia:", err);
                return res.status(500).json({
                    mensagem: "Erro ao registrar denúncia."
                });
            }

            return res.status(201).json({
                mensagem: "Denúncia registrada com sucesso!",
                id: result.insertId
            });
        });
    }

    // Antes de registrar, confirma o alvo e sua autoria; para mensagens, o model também exige participação na conversa.
    denunciaModel.buscarReferencia(
        tipoReferencia,
        referenciaId,
        usuarioId,
        (err, referencias) => {
            if (err) {
                console.error(
                    "Erro ao buscar referência da denúncia:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao verificar a denúncia."
                });
            }

            if (
                !referencias ||
                referencias.length === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Conteúdo denunciado não encontrado."
                });
            }

            const referencia = referencias[0];

            if (
                Number(referencia.autor_id) ===
                Number(usuarioId)
            ) {
                return res.status(400).json({
                    mensagem:
                        "Você não pode denunciar o próprio conteúdo."
                });
            }

            denunciaModel.buscarDenunciaExistente(
                usuarioId,
                tipoReferencia,
                referenciaId,
                (erroBusca, denuncias) => {
                    if (erroBusca) {
                        console.error(
                            "Erro ao verificar denúncia existente:",
                            erroBusca
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao verificar a denúncia."
                        });
                    }

                    if (
                        denuncias &&
                        denuncias.length > 0
                    ) {
                        return res.status(409).json({
                            mensagem:
                                "Você já denunciou este conteúdo."
                        });
                    }

                    criarDenuncia();
                }
            );
        }
    );
};
