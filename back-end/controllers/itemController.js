const itemModel = require("../models/itemModel");
const notificacaoModel =
    require("../models/notificacaoModel");

const {
    removerImagens,
    armazenarImagens
} = require("../services/uploadService");

const {
    moderarImagens
} = require("../services/imageModerationService");

const {
    limparMetadadosImagens
} = require("../services/imageProcessingService");
const bloqueios = require("../services/bloqueioService");
const db = require("../config/database");

// publicação e gerenciamento dos itens
function possuiValor(valor) {
    return (
        valor !== undefined &&
        valor !== null &&
        String(valor).trim() !== ""
    );
}

// As coordenadas são opcionais, mas precisam vir em par; duas casas decimais mantêm a localização aproximada.
function normalizarCoordenadas(latitude, longitude) {
    const informouLatitude = possuiValor(latitude);
    const informouLongitude = possuiValor(longitude);

    if (!informouLatitude && !informouLongitude) {
        return {
            informada: false,
            latitude: null,
            longitude: null
        };
    }

    const latitudeNumero = Number(latitude);
    const longitudeNumero = Number(longitude);

    if (
        !informouLatitude ||
        !informouLongitude ||
        !Number.isFinite(latitudeNumero) ||
        !Number.isFinite(longitudeNumero) ||
        latitudeNumero < -90 ||
        latitudeNumero > 90 ||
        longitudeNumero < -180 ||
        longitudeNumero > 180
    ) {
        return { erro: "Localização aproximada inválida." };
    }

    return {
        informada: true,
        latitude: Math.round(latitudeNumero * 100) / 100,
        longitude: Math.round(longitudeNumero * 100) / 100
    };
}

// Usa a fórmula de Haversine para transformar as coordenadas em uma faixa de distância, sem informar um ponto exato.
function calcularFaixaDistancia(origem, destino) {
    if (
        !origem ||
        !destino ||
        destino.latitude === null ||
        destino.longitude === null
    ) {
        return null;
    }

    const paraRadianos = valor => valor * Math.PI / 180;
    const diferencaLatitude = paraRadianos(
        destino.latitude - origem.latitude
    );
    const diferencaLongitude = paraRadianos(
        destino.longitude - origem.longitude
    );
    const calculo =
        Math.sin(diferencaLatitude / 2) ** 2 +
        Math.cos(paraRadianos(origem.latitude)) *
        Math.cos(paraRadianos(destino.latitude)) *
        Math.sin(diferencaLongitude / 2) ** 2;
    const distancia = 6371 * 2 * Math.atan2(
        Math.sqrt(calculo),
        Math.sqrt(1 - calculo)
    );

    if (distancia < 2) {
        return "Menos de 2 km";
    }

    if (distancia < 5) {
        return "Entre 2 e 5 km";
    }

    if (distancia < 10) {
        return "Entre 5 e 10 km";
    }

    return "Mais de 10 km";
}

// O Multer já salvou as imagens. Validações recusadas devem passar pela limpeza antes de responder ao formulário.
exports.criarItem = (req, res) => {
    const {
        titulo,
        descricao,
        categoria_id,
        estado,
        cidade,
        estado_local,
        bairro,
        latitude,
        longitude
    } = req.body;
    const imagens = req.files || [];
    const tituloNormalizado = String(titulo || "").trim();
    const descricaoNormalizada = String(
        descricao || ""
    ).trim();

    const responderComLimpeza = (
        status,
        mensagem
    ) => {
        return removerImagens(imagens)
            .catch(erroArquivos => {
                console.error(
                    "Erro ao remover imagens do cadastro inválido:",
                    erroArquivos
                );
            })
            .then(() => {
                return res.status(status).json({
                    mensagem
                });
            });
    };

    if (
        !tituloNormalizado ||
        !descricaoNormalizada ||
        !categoria_id ||
        !estado
    ) {
        return responderComLimpeza(
            400,
            "Preencha os campos obrigatórios: título, descrição, categoria e estado."
        );
    }

    if (
        tituloNormalizado.length < 3 ||
        tituloNormalizado.length > 150 ||
        descricaoNormalizada.length < 10 ||
        descricaoNormalizada.length > 5000
    ) {
        return responderComLimpeza(
            400,
            "O título deve ter de 3 a 150 caracteres e a descrição de 10 a 5000 caracteres."
        );
    }


    const estadosValidos = [
        "Ótimo",
        "Bom",
        "Razoável"
    ];

    const categoriaId = Number(categoria_id);

    if (
        !Number.isInteger(categoriaId) ||
        categoriaId < 1
    ) {
        return responderComLimpeza(
            400,
            "Selecione uma categoria válida."
        );
    }

    if (!estadosValidos.includes(estado)) {
        return responderComLimpeza(
            400,
            "Selecione um estado válido para o item."
        );
    }

    const localizacao = normalizarCoordenadas(
        latitude,
        longitude
    );

    if (localizacao.erro) {
        return responderComLimpeza(
            400,
            localizacao.erro
        );
    }

    const cidadeItem = String(
        cidade || req.usuario.cidade || ""
    ).trim();
    const bairroItem = String(
        bairro || req.usuario.bairro || ""
    ).trim();
    const estadoLocalItem = String(
        estado_local || req.usuario.estado || ""
    ).trim().toUpperCase();

    if (
        cidadeItem.length < 2 ||
        cidadeItem.length > 100 ||
        bairroItem.length < 2 ||
        bairroItem.length > 100 ||
        !/^[A-Z]{2}$/.test(estadoLocalItem)
    ) {
        return responderComLimpeza(
            400,
            "Informe cidade, estado e bairro do item."
        );
    }

    const item = {
        titulo: tituloNormalizado,
        descricao: descricaoNormalizada,
        categoria_id: categoriaId,
        estado,
        cidade: cidadeItem,
        estado_local: estadoLocalItem,
        bairro: bairroItem,
        latitude: localizacao.latitude,
        longitude: localizacao.longitude,
        usuario_id:
            req.usuario.id
    };

    itemModel.buscarCategoriaPorId(
        categoriaId,
        (
            erroCategoria,
            categorias
        ) => {
            if (erroCategoria) {
                console.error(
                    "Erro ao verificar categoria:",
                    erroCategoria
                );

                return responderComLimpeza(
                    500,
                    "Erro ao verificar a categoria."
                );
            }

            if (
                !categorias ||
                categorias.length === 0
            ) {
                return responderComLimpeza(
                    400,
                    "A categoria selecionada não existe."
                );
            }

            // Converte as imagens antes de enviá-las à moderação; o model só é chamado depois que ambas as etapas terminam.
            return limparMetadadosImagens(imagens)
                .then(() => moderarImagens(imagens))
                .then(() => armazenarImagens(imagens))
                .then(() => {
                    itemModel.criarItem(
                        item,
                        imagens,
                        (err, result) => {

                            if (err) {
                                console.error(
                                    "Erro ao criar item:",
                                    err
                                );

                                return removerImagens(imagens)
                                    .then(() => {
                                        return res.status(500).json({
                                            mensagem:
                                                "Erro ao cadastrar item."
                                        });
                                    })
                                    .catch(erroArquivos => {
                                        console.error(
                                            "Erro ao remover imagens após falha no cadastro:",
                                            erroArquivos
                                        );

                                        return res.status(500).json({
                                            mensagem:
                                                "Erro ao cadastrar item."
                                        });
                                    });
                            }

                            return res.status(201).json({
                                mensagem:
                                    "Item cadastrado com sucesso!",
                                itemId:
                                    result.insertId,
                                quantidadeImagens:
                                    imagens.length
                            });
                        }
                    );
                })
                .catch(erroModeracao => {
                    console.error(
                        "Erro na verificação das imagens:",
                        erroModeracao.message
                    );

                    return responderComLimpeza(
                        erroModeracao.statusCode || 503,
                        erroModeracao.message ||
                            "Não foi possível verificar as imagens agora."
                    );
                });
        }
    );
};

exports.listarCategorias = (req, res) => {
    itemModel.listarCategorias(
        (err, results) => {

            if (err) {
                console.error(
                    "Erro ao listar categorias:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao listar categorias."
                });
            }

            res.json(results || []);
        }
    );
};

exports.listarItens = (req, res) => {
    const localizacao = normalizarCoordenadas(
        req.query.latitude,
        req.query.longitude
    );

    if (localizacao.erro) {
        return res.status(400).json({
            mensagem: localizacao.erro
        });
    }

    itemModel.listarItens(
        req.query,
        (err, results) => {

            if (err) {
                console.error(
                    "Erro ao listar itens:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao listar itens."
                });
            }

            const itens = (results || []).map(item => {
                const itemPublico = {
                    ...item,
                    faixa_distancia: calcularFaixaDistancia(
                        localizacao.informada
                            ? localizacao
                            : null,
                        item
                    )
                };

                // A listagem pública recebe a faixa calculada, sem as coordenadas usadas no cálculo.
                delete itemPublico.latitude;
                delete itemPublico.longitude;

                return itemPublico;
            });

            res.json(itens);
        },
        req.usuario?.id || null
    );
};

exports.listarMeusItens = (
    req,
    res
) => {
    itemModel.listarItensPorUsuario(
        req.usuario.id,
        (err, itens) => {
            if (err) {
                console.error(
                    "Erro ao listar meus itens:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao listar seus itens."
                });
            }

            return res.status(200).json(
                itens || []
            );
        }
    );
};

exports.listarItensPublicosPorUsuario = (
    req,
    res
) => {
    const usuarioId = Number(req.params.id);

    if (
        !Number.isInteger(usuarioId) ||
        usuarioId <= 0
    ) {
        return res.status(400).json({
            mensagem: "Usuário inválido."
        });
    }

    itemModel.listarItensPublicosPorUsuario(
        usuarioId,
        (err, itens) => {
            if (err) {
                console.error(
                    "Erro ao listar itens públicos do usuário:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao listar itens do usuário."
                });
            }

            return res.status(200).json(itens || []);
        },
        req.usuario?.id || null
    );
};

exports.buscarItem = (req, res) => {
    itemModel.buscarItemPorId(
        req.params.id,
        (err, results) => {

            if (err) {
                console.error(
                    "Erro ao buscar item:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao buscar item."
                });
            }

            if (
                !results ||
                !results.length
            ) {
                return res.status(404).json({
                    mensagem:
                        "Item não encontrado."
                });
            }

            const item = results[0];
            const ehDono = req.usuario &&
                Number(req.usuario.id) === Number(item.usuario_id);

            // Itens fora da vitrine continuam acessíveis apenas para quem os publicou.
            // Isso evita que um ID conhecido revele dados de uma doação reservada,
            // cancelada ou já concluída.
            if (item.status !== "Disponível" && !ehDono) {
                return res.status(404).json({
                    mensagem: "Item não encontrado."
                });
            }

            if (req.usuario?.id && !ehDono) {
                bloqueios.estado(db.promise(), req.usuario.id, item.usuario_id)
                    .then(estado => {
                        if (!estado.pode_enviar) {
                            return res.status(404).json({ mensagem: "Item não encontrado." });
                        }
                        return res.json(item);
                    })
                    .catch(erroBloqueio => {
                        console.error("Erro ao verificar acesso ao item:", erroBloqueio);
                        return res.status(500).json({ mensagem: "Não foi possível verificar o acesso ao item." });
                    });
                return;
            }
            res.json(item);
        }
    );
};

exports.atualizarItem = (req, res) => {
    const titulo = String(
        req.body.titulo || ""
    ).trim();

    const descricao = String(
        req.body.descricao || ""
    ).trim();

    const categoriaId = Number(
        req.body.categoria_id
    );

    const estado = req.body.estado;
    const cidade = String(
        req.body.cidade || ""
    ).trim();
    const estadoLocal = String(
        req.body.estado_local || ""
    ).trim().toUpperCase();
    const bairro = String(
        req.body.bairro || ""
    ).trim();
    const atualizarLocalizacao =
        req.body.atualizar_localizacao === true ||
        req.body.atualizar_localizacao === "true";
    const removerLocalizacao =
        req.body.remover_localizacao === true ||
        req.body.remover_localizacao === "true";

    const estadosValidos = [
        "Ótimo",
        "Bom",
        "Razoável"
    ];

    if (
        !titulo ||
        !descricao ||
        !cidade ||
        !bairro ||
        !/^[A-Z]{2}$/.test(estadoLocal)
    ) {
        return res.status(400).json({
            mensagem:
                "Informe título, descrição, cidade, estado e bairro do item."
        });
    }

    if (
        titulo.length < 3 ||
        titulo.length > 150 ||
        descricao.length < 10 ||
        descricao.length > 5000
    ) {
        return res.status(400).json({
            mensagem:
                "O título deve ter de 3 a 150 caracteres e a descrição de 10 a 5000 caracteres."
        });
    }

    if (
        !Number.isInteger(categoriaId) ||
        categoriaId < 1
    ) {
        return res.status(400).json({
            mensagem:
                "Selecione uma categoria válida."
        });
    }

    if (!estadosValidos.includes(estado)) {
        return res.status(400).json({
            mensagem:
                "Selecione um estado válido para o item."
        });
    }

    if (
        cidade.length < 2 ||
        cidade.length > 100 ||
        bairro.length < 2 ||
        bairro.length > 100
    ) {
        return res.status(400).json({
            mensagem:
                "Cidade e bairro devem ter de 2 a 100 caracteres."
        });
    }

    // Sem nenhuma das opções, o model conserva as coordenadas anteriores; atualizar e remover são ações distintas.
    if (atualizarLocalizacao && removerLocalizacao) {
        return res.status(400).json({
            mensagem:
                "Escolha entre atualizar ou remover a localização aproximada."
        });
    }

    const localizacao = normalizarCoordenadas(
        req.body.latitude,
        req.body.longitude
    );

    if (
        (atualizarLocalizacao && localizacao.erro) ||
        (atualizarLocalizacao && !localizacao.informada)
    ) {
        return res.status(400).json({
            mensagem:
                "Permita a localização para atualizar a distância aproximada."
        });
    }

    const item = {
        id: req.params.id,
        titulo,
        descricao,
        categoria_id: categoriaId,
        estado,
        cidade,
        estado_local: estadoLocal,
        bairro,
        atualizar_localizacao: atualizarLocalizacao,
        remover_localizacao: removerLocalizacao,
        latitude: localizacao.latitude,
        longitude: localizacao.longitude,
        usuario_id: req.usuario.id
    };

    itemModel.buscarCategoriaPorId(
        categoriaId,
        (
            erroCategoria,
            categorias
        ) => {
            if (erroCategoria) {
                console.error(
                    "Erro ao verificar categoria:",
                    erroCategoria
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao verificar a categoria."
                });
            }

            if (
                !categorias ||
                categorias.length === 0
            ) {
                return res.status(400).json({
                    mensagem:
                        "A categoria selecionada não existe."
                });
            }

            itemModel.atualizarItem(
                item,
                (err, result) => {
                    if (err) {
                        console.error(
                            "Erro ao atualizar item:",
                            err
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao atualizar item."
                        });
                    }

                    if (
                        !result ||
                        result.affectedRows === 0
                    ) {
                        return res.status(404).json({
                            mensagem:
                                "Item não encontrado ou você não tem permissão para alterá-lo."
                        });
                    }

                    return res.json({
                        mensagem:
                            "Item atualizado com sucesso!"
                    });
                }
            );
        }
    );
};

exports.atualizarStatus = (
    req,
    res
) => {

    const statusValidos = [
        "Disponível",
        "Reservado",
        "Cancelado"
    ];

    const {
        status
    } = req.body;

    // A conclusão da doação depende da confirmação de recebimento no chat, tratada pelo entregaModel.
    if (status === "Doado") {
        return res.status(409).json({mensagem:"Registre a entrega na conversa com quem recebeu o item."});
    }

    if (
        !statusValidos.includes(status)
    ) {
        return res.status(400).json({
            mensagem:
                "Status inválido."
        });
    }

    itemModel.atualizarStatus(
        req.params.id,
        status,
        req.usuario.id,
        (err, result) => {

            if (err) {
                console.error(
                    "Erro ao atualizar status:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao atualizar status."
                });
            }

            if (
                !result ||
                result.affectedRows === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Item indisponível para alteração. Se houver uma entrega pendente, gerencie-a na conversa."
                });
            }

            const responderSucesso = () => {
                return res.json({
                    mensagem:
                        "Status atualizado com sucesso!"
                });
            };

            if (status === "Disponível") {
                return responderSucesso();
            }

            notificacaoModel.removerPorItem(
                req.params.id,
                req.usuario.id,
                erroNotificacao => {
                    if (erroNotificacao) {
                        console.error(
                            "Erro ao remover lembrete de status:",
                            erroNotificacao
                        );
                    }

                    return notificacaoModel.criarNotificacaoStatusItem(
                        req.params.id,
                        status,
                        erroStatus => {
                            if (erroStatus) {
                                console.error(
                                    "Erro ao avisar interessados sobre o status do item:",
                                    erroStatus
                                );
                            }

                            return responderSucesso();
                        }
                    );
                }
            );
        }
    );
};

// Guarda os nomes das imagens antes da exclusão e só tenta apagar os arquivos após o banco confirmar a remoção.
exports.excluirItem = (
    req,
    res
) => {
    const itemId = Number(
        req.params.id
    );

    itemModel.listarImagensPorItem(
        itemId,
        async (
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

            itemModel.excluirItem(
                itemId,
                req.usuario.id,
                async (
                    err,
                    result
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
                        !result ||
                        result.affectedRows === 0
                    ) {
                        return res.status(404).json({
                            mensagem:
                                "Item não encontrado ou você não tem permissão para excluí-lo."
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

                    return res.json({
                        mensagem:
                            "Item excluído com sucesso!"
                    });
                }
            );
        }
    );
};

exports.excluirImagem = (
    req,
    res
) => {
    const itemId = Number(
        req.params.id
    );

    const imagemId = Number(
        req.params.imagemId
    );

    itemModel.buscarImagemDoItem(
        imagemId,
        itemId,
        req.usuario.id,
        (
            erroBusca,
            imagens
        ) => {
            if (erroBusca) {
                console.error(
                    "Erro ao buscar imagem do item:",
                    erroBusca
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao excluir imagem."
                });
            }

            if (
                !imagens ||
                imagens.length === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Imagem não encontrada ou sem permissão."
                });
            }

            itemModel.excluirImagem(
                imagemId,
                itemId,
                (
                    erroExclusao,
                    resultado
                ) => {
                    if (erroExclusao) {
                        console.error(
                            "Erro ao excluir imagem do banco:",
                            erroExclusao
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao excluir imagem."
                        });
                    }

                    if (
                        !resultado ||
                        resultado.affectedRows === 0
                    ) {
                        return res.status(404).json({
                            mensagem:
                                "Imagem não encontrada."
                        });
                    }

                    removerImagens(imagens)
                        .catch(erroArquivo => {
                            console.error(
                                "Imagem removida do banco, mas não do disco:",
                                erroArquivo
                            );
                        })
                        .then(() => {
                            return res.status(200).json({
                                mensagem:
                                    "Imagem excluída com sucesso!"
                            });
                        });
                }
            );
        }
    );
};

// Esta contagem antecipa o erro para o usuário; o model repete a conferência com bloqueio para tratar uploads concorrentes.
exports.adicionarImagens = (
    req,
    res
) => {
    const itemId = Number(
        req.params.id
    );

    const imagens = req.files || [];

    const responderComLimpeza = (
        status,
        mensagem
    ) => {
        return removerImagens(imagens)
            .catch(erroArquivos => {
                console.error(
                    "Erro ao remover imagens inválidas:",
                    erroArquivos
                );
            })
            .then(() => {
                return res.status(status).json({
                    mensagem
                });
            });
    };

    if (imagens.length === 0) {
        return res.status(400).json({
            mensagem:
                "Envie ao menos uma imagem."
        });
    }

    itemModel.buscarItemPorId(
        itemId,
        (
            erroItem,
            itens
        ) => {
            if (erroItem) {
                return responderComLimpeza(
                    500,
                    "Erro ao verificar o item."
                );
            }

            if (
                !itens ||
                itens.length === 0
            ) {
                return responderComLimpeza(
                    404,
                    "Item não encontrado."
                );
            }

            if (
                itens[0].usuario_id !==
                req.usuario.id
            ) {
                return responderComLimpeza(
                    403,
                    "Você não tem permissão para alterar as imagens deste item."
                );
            }

            itemModel.listarImagensPorItem(
                itemId,
                (
                    erroImagens,
                    imagensAtuais
                ) => {
                    if (erroImagens) {
                        return responderComLimpeza(
                            500,
                            "Erro ao verificar as imagens do item."
                        );
                    }

                    if (
                        imagensAtuais.length +
                        imagens.length >
                        5
                    ) {
                        return responderComLimpeza(
                            400,
                            "O item pode ter no máximo 5 imagens."
                        );
                    }

                    limparMetadadosImagens(imagens)
                        .then(() => moderarImagens(imagens))
                        .then(() => armazenarImagens(imagens))
                        .then(async () => {
                            let resultado;
                            try {
                                resultado = await itemModel.adicionarImagens(itemId, req.usuario.id, imagens);
                            } catch (erroCadastro) {
                                console.error("Erro ao gravar imagens do item:", erroCadastro);
                                return responderComLimpeza(500, "Erro ao adicionar imagens.");
                            }

                            if (resultado === "sem_permissao") {
                                return responderComLimpeza(404, "Item não encontrado ou sem permissão.");
                            }
                            if (resultado === "limite") {
                                return responderComLimpeza(400, "O item pode ter no máximo 5 imagens.");
                            }

                            return res.status(201).json({
                                mensagem: "Imagens adicionadas com sucesso!",
                                quantidadeImagens: imagens.length
                            });
                        })
                        .catch(erroModeracao => {
                            return responderComLimpeza(
                                erroModeracao.statusCode || 503,
                                erroModeracao.message ||
                                    "Não foi possível verificar as imagens agora."
                            );
                        });
                }
            );
        }
    );
};
