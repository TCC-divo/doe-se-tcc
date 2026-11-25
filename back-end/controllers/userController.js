const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const userModel = require("../models/userModel");
const bloqueios = require("../services/bloqueioService");
const db = require("../config/database");
const {
    enviarCodigoRecuperacao,
    enviarCodigoVerificacao
} = require("../services/emailService");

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

const tentativaLoginModel = require(
    "../models/tentativaLoginModel"
);

function senhaValida(senha) {
    return (
        typeof senha === "string" &&
        senha.length >= 8 &&
        /[a-z]/.test(senha) &&
        /[A-Z]/.test(senha) &&
        /\d/.test(senha)
    );
}

function emailValido(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Além de rejeitar sequências repetidas, calcula os dois dígitos verificadores; isso valida o formato, não a identidade.
function cpfValido(cpf) {
    const digitos = String(cpf).replace(/\D/g, "");

    if (
        digitos.length !== 11 ||
        /^(\d)\1{10}$/.test(digitos)
    ) {
        return false;
    }

    const calcularDigito = limite => {
        let soma = 0;

        for (let indice = 0; indice < limite; indice += 1) {
            soma += Number(digitos[indice]) * (
                limite + 1 - indice
            );
        }

        const resto = (soma * 10) % 11;

        return resto === 10 ? 0 : resto;
    };

    return (
        calcularDigito(9) === Number(digitos[9]) &&
        calcularDigito(10) === Number(digitos[10])
    );
}

function telefoneValido(telefone) {
    const digitos = String(telefone).replace(/\D/g, "");

    return digitos.length === 0 || (
        digitos.length >= 10 &&
        digitos.length <= 11
    );
}

function responderLoginInvalido(email, res) {
    tentativaLoginModel.registrarFalha(
        email,
        err => {
            if (err) {
                console.error(
                    "Erro ao registrar tentativa de login:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Não foi possível validar seu acesso agora. Tente novamente em alguns instantes."
                });
            }

            return res.status(401).json({
                mensagem:
                    "E-mail, nome de usuário ou senha inválidos."
            });
        }
    );
}

// cadastro e acesso

// A conta é criada antes do envio do código. Uma falha no e-mail não desfaz o cadastro, permitindo tentar o reenvio.
exports.cadastrarUsuario = async (req, res) => {
    try {
        const {
            nome,
            username,
            email,
            telefone,
            cpf,
            senha,
            cidade,
            estado,
            bairro
        } = req.body;

        if (
            !nome ||
            !email ||
            !cpf ||
            !senha ||
            !cidade ||
            !estado ||
            !bairro
        ) {
            return res.status(400).json({
                mensagem:
                    "Preencha todos os campos obrigatórios."
            });
        }

        const usernameNormalizado = String(username || '').trim().replace(/^@/, '').toLowerCase();
        if (!/^[a-z0-9._]{3,30}$/.test(usernameNormalizado)) {
            return res.status(400).json({ mensagem: 'Escolha um @ com 3 a 30 caracteres: letras sem acento, números, ponto ou sublinhado.' });
        }
        const emailNormalizado = String(email)
            .trim()
            .toLowerCase();
        const cpfNormalizado = String(cpf)
            .replace(/\D/g, "");
        const telefoneNormalizado = String(
            telefone || ""
        ).replace(/\D/g, "");
        const nomeNormalizado = String(nome).trim();
        const cidadeNormalizada = String(cidade).trim();
        const bairroNormalizado = String(bairro).trim();
        const estadoNormalizado = String(estado)
            .trim()
            .toUpperCase();

        if (!emailValido(emailNormalizado)) {
            return res.status(400).json({
                mensagem: "Informe um e-mail válido."
            });
        }

        if (!cpfValido(cpfNormalizado)) {
            return res.status(400).json({
                mensagem: "Informe um CPF válido."
            });
        }

        if (!telefoneValido(telefoneNormalizado)) {
            return res.status(400).json({
                mensagem: "Informe um telefone válido com DDD."
            });
        }

        if (
            nomeNormalizado.length < 3 ||
            cidadeNormalizada.length < 2 ||
            bairroNormalizado.length < 2 ||
            !/^[A-Z]{2}$/.test(estadoNormalizado)
        ) {
            return res.status(400).json({
                mensagem:
                    "Informe nome, cidade, estado e bairro válidos."
            });
        }

        if (!senhaValida(senha)) {
            return res.status(400).json({
                mensagem:
                    "A senha deve ter ao menos 8 caracteres, uma letra maiúscula, uma minúscula e um número."
            });
        }

        userModel.buscarPorEmailOuCpf(
            emailNormalizado,
            cpfNormalizado,
            async (err, results) => {

                if (err) {
                    console.error(
                        "Erro ao buscar e-mail/cpf:",
                        err
                    );

                    return res.status(500).json({
                        mensagem:
                            "Erro ao verificar usuário."
                    });
                }

                if (
                    results &&
                    results.length > 0
                ) {
                    return res.status(400).json({
                        mensagem:
                            "E-mail ou CPF já cadastrado."
                    });
                }

                const senhaCriptografada =
                    await bcrypt.hash(
                        senha,
                        10
                    );

                const usuario = {
                    nome: nomeNormalizado,
                    username: usernameNormalizado,
                    email: emailNormalizado,
                    telefone: telefoneNormalizado,
                    cpf: cpfNormalizado,
                    senha: senhaCriptografada,
                    cidade: cidadeNormalizada,
                    estado: estadoNormalizado,
                    bairro: bairroNormalizado,
                    foto_perfil: null,
                    foto_documento: null
                };

                userModel.criarUsuario(
                    usuario,
                    async (err, result) => {
                        if (err) {
                            console.error(
                                "Erro ao criar usuário:",
                                err
                            );

                            return res.status(err.code === "ER_DUP_ENTRY" ? 409 : 500).json({
                                mensagem:
                                    err.code === "ER_DUP_ENTRY" ? "Este @, e-mail ou CPF já está cadastrado. Escolha outro @ ou entre na sua conta." : "Erro ao criar usuário."
                            });
                        }

                        const codigo = crypto
                            .randomInt(100000, 1000000)
                            .toString();

                        const codigoHash = crypto
                            .createHash("sha256")
                            .update(codigo)
                            .digest("hex");

                        userModel.criarVerificacaoEmail(
                            result.insertId,
                            codigoHash,
                            async erroVerificacao => {
                                if (erroVerificacao) {
                                    console.error(
                                        "Erro ao criar verificação de e-mail:",
                                        erroVerificacao
                                    );

                                    return res.status(201).json({
                                        mensagem:
                                            "Usuário criado, mas não foi possível preparar a confirmação de e-mail."
                                    });
                                }

                                try {
                                    await enviarCodigoVerificacao(
                                        usuario.email,
                                        codigo
                                    );

                                    return res.status(201).json({
                                        mensagem:
                                            "Usuário criado! Enviamos um código de confirmação para seu e-mail."
                                    });
                                } catch (erroEmail) {
                                    console.error(
                                        "Erro ao enviar confirmação de e-mail:",
                                        erroEmail
                                    );

                                    return res.status(201).json({
                                        mensagem:
                                            "Usuário criado, mas não foi possível enviar o código de confirmação agora."
                                    });
                                }
                            }
                        );
                    }
                );
            }
        );

    } catch (erro) {
        console.error(
            "Erro interno no cadastro:",
            erro
        );

        return res.status(500).json({
            mensagem:
                "Erro interno do servidor."
        });
    }
};

// Recalcula o hash do código recebido e consulta um registro ainda válido antes de marcar o e-mail como confirmado.
exports.confirmarEmail = (
    req,
    res
) => {
    const email = String(
        req.body.email || ""
    )
        .trim()
        .toLowerCase();

    const codigo = String(
        req.body.codigo || ""
    )
        .trim();

    if (!email || !codigo) {
        return res.status(400).json({
            mensagem:
                "Informe o e-mail e o código de confirmação."
        });
    }

    userModel.buscarPorEmail(
        email,
        (erroUsuario, usuarios) => {
            if (erroUsuario) {
                console.error(
                    "Erro ao buscar usuário para confirmar e-mail:",
                    erroUsuario
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao confirmar e-mail."
                });
            }

            if (!usuarios || usuarios.length === 0) {
                return res.status(400).json({
                    mensagem:
                        "Código inválido ou expirado."
                });
            }

            const usuario = usuarios[0];

            if (usuario.email_verificado) {
                return res.status(200).json({
                    mensagem:
                        "Este e-mail já foi confirmado."
                });
            }

            const codigoHash = crypto
                .createHash("sha256")
                .update(codigo)
                .digest("hex");

            userModel.buscarVerificacaoEmail(
                usuario.id,
                codigoHash,
                (erroVerificacao, verificacoes) => {
                    if (erroVerificacao) {
                        console.error(
                            "Erro ao validar código de e-mail:",
                            erroVerificacao
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao confirmar e-mail."
                        });
                    }

                    if (
                        !verificacoes ||
                        verificacoes.length === 0
                    ) {
                        return res.status(400).json({
                            mensagem:
                                "Código inválido ou expirado."
                        });
                    }

                    userModel.marcarEmailComoVerificado(
                        usuario.id,
                        erroAtualizacao => {
                            if (erroAtualizacao) {
                                console.error(
                                    "Erro ao confirmar e-mail do usuário:",
                                    erroAtualizacao
                                );

                                return res.status(500).json({
                                    mensagem:
                                        "Erro ao confirmar e-mail."
                                });
                            }

                            userModel.marcarVerificacaoComoUsada(
                                verificacoes[0].id,
                                erroCodigo => {
                                    if (erroCodigo) {
                                        console.error(
                                            "Erro ao invalidar código de confirmação:",
                                            erroCodigo
                                        );
                                    }

                                    return res.status(200).json({
                                        mensagem:
                                            "E-mail confirmado com sucesso!"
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

exports.reenviarConfirmacaoEmail = (
    req,
    res
) => {
    const email = String(
        req.body.email || ""
    )
        .trim()
        .toLowerCase();

    // A mesma mensagem atende contas inexistentes e já verificadas, sem revelar essa diferença na resposta.
    const mensagemGenerica =
        "Se existir uma conta pendente para este e-mail, enviaremos um novo código.";

    if (!email) {
        return res.status(400).json({
            mensagem: "Informe o e-mail da conta."
        });
    }

    userModel.buscarPorEmail(
        email,
        (erroUsuario, usuarios) => {
            if (erroUsuario) {
                console.error(
                    "Erro ao buscar usuário para reenviar confirmação:",
                    erroUsuario
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao reenviar código de confirmação."
                });
            }

            if (!usuarios || usuarios.length === 0) {
                return res.status(200).json({
                    mensagem: mensagemGenerica
                });
            }

            const usuario = usuarios[0];

            if (usuario.email_verificado) {
                return res.status(200).json({
                    mensagem: mensagemGenerica
                });
            }

            userModel.buscarVerificacaoRecente(
                usuario.id,
                (erroRecente, verificacoes) => {
                    if (erroRecente) {
                        console.error(
                            "Erro ao verificar reenvio recente:",
                            erroRecente
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao reenviar código de confirmação."
                        });
                    }

                    if (
                        verificacoes &&
                        verificacoes.length > 0
                    ) {
                        return res.status(429).json({
                            mensagem:
                                "Aguarde um minuto antes de solicitar outro código."
                        });
                    }

                    userModel.invalidarVerificacoesPendentes(
                        usuario.id,
                        erroInvalidacao => {
                            if (erroInvalidacao) {
                                console.error(
                                    "Erro ao invalidar códigos anteriores:",
                                    erroInvalidacao
                                );

                                return res.status(500).json({
                                    mensagem:
                                        "Erro ao reenviar código de confirmação."
                                });
                            }

                            const codigo = crypto
                                .randomInt(100000, 1000000)
                                .toString();

                            const codigoHash = crypto
                                .createHash("sha256")
                                .update(codigo)
                                .digest("hex");

                            userModel.criarVerificacaoEmail(
                                usuario.id,
                                codigoHash,
                                async erroCriacao => {
                                    if (erroCriacao) {
                                        console.error(
                                            "Erro ao criar novo código:",
                                            erroCriacao
                                        );

                                        return res.status(500).json({
                                            mensagem:
                                                "Erro ao reenviar código de confirmação."
                                        });
                                    }

                                    try {
                                        await enviarCodigoVerificacao(
                                            usuario.email,
                                            codigo
                                        );

                                        return res.status(200).json({
                                            mensagem: mensagemGenerica
                                        });
                                    } catch (erroEmail) {
                                        console.error(
                                            "Erro ao reenviar e-mail de confirmação:",
                                            erroEmail
                                        );

                                        return res.status(500).json({
                                            mensagem:
                                                "Erro ao reenviar código de confirmação."
                                        });
                                    }
                                }
                            );
                        }
                    );
                }
            );
        }
    );
};

exports.loginUsuario = (
    req,
    res
) => {
    const identificador = String(
        req.body.email || ""
    )
        .trim()
        .toLowerCase();

    const senha = String(
        req.body.senha || ""
    );

    if (!identificador || !senha) {
        return res.status(400).json({
            mensagem:
                "Informe seu e-mail ou nome de usuário e sua senha."
        });
    }

    userModel.buscarPorIdentificador(identificador, (erroBusca, usuarios) => {
        if (erroBusca) {
            console.error('Erro ao consultar login:', erroBusca);
            return res.status(500).json({ mensagem: 'Não foi possível validar seu acesso agora. Tente novamente em alguns instantes.' });
        }

        // Use sempre o e-mail da conta para que as duas formas de entrada
        // compartilhem o mesmo limite de tentativas.
        const email = usuarios?.[0]?.email || identificador;
        tentativaLoginModel.buscarTentativa(
        email,
        (err, tentativas) => {
            if (err) {
                console.error(
                    "Erro ao verificar tentativas de login:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Não foi possível validar seu acesso agora. Tente novamente em alguns instantes."
                });
            }

            const tentativa = tentativas[0];

            if (
                tentativa &&
                tentativa.bloqueado_ate &&
                new Date(tentativa.bloqueado_ate) > new Date()
            ) {
                return res.status(429).json({
                    mensagem:
                        "Muitas tentativas. Aguarde 15 minutos antes de tentar novamente."
                });
            }

            userModel.buscarPorEmail(
                email,
                async (err, results) => {
                    if (err) {
                        console.error(
                            "Erro na busca de e-mail:",
                            err
                        );

                        return res.status(500).json({
                            mensagem:
                                "Não foi possível validar seu acesso agora. Tente novamente em alguns instantes."
                        });
                    }

                    if (!results || results.length === 0) {
                        return responderLoginInvalido(
                            email,
                            res
                        );
                    }

                    const usuario = results[0];

                    const senhaCorreta =
                        await bcrypt.compare(
                            senha,
                            usuario.senha
                        );

                    if (!senhaCorreta) {
                        return responderLoginInvalido(
                            email,
                            res
                        );
                    }

                    if (usuario.status !== "ativo") {
                        return res.status(403).json({
                            mensagem:
                                "Acesso indisponível para esta conta."
                        });
                    }

                    if (!usuario.email_verificado) {
                        return res.status(403).json({
                            mensagem:
                                "Confirme seu e-mail antes de entrar."
                        });
                    }

                    tentativaLoginModel.limparTentativas(
                        email,
                        err => {
                            if (err) {
                                console.error(
                                    "Erro ao limpar tentativas de login:",
                                    err
                                );

                                return res.status(500).json({
                                    mensagem:
                                            "Não foi possível finalizar seu acesso agora. Tente novamente em alguns instantes."
                                });
                            }

                            const secretKey =
                                process.env.JWT_SECRET;

                            if (!secretKey) {
                                console.error(
                                    "JWT_SECRET não foi configurado no arquivo .env"
                                );

                                return res.status(500).json({
                                    mensagem:
                                        "Configuração de segurança do servidor não encontrada."
                                });
                            }

                            const token = jwt.sign(
                                {
                                    id: usuario.id,
                                    email: usuario.email,
                                    versao_sessao:
                                        usuario.sessao_versao
                                },
                                secretKey,
                                {
                                    // Em produção, defina JWT_EXPIRES_IN no .env quando
                                    // precisar de outra política. O padrão menor reduz o
                                    // impacto de um token comprometido.
                                    expiresIn: process.env.JWT_EXPIRES_IN || "2h"
                                }
                            );

                            return res.status(200).json({
                                mensagem:
                                    "Login realizado com sucesso!",
                                token,
                                usuario: {
                                    id: usuario.id,
                                    nome: usuario.nome,
                                    email: usuario.email,
                                    cidade: usuario.cidade,
                                    bairro: usuario.bairro
                                }
                            });
                        }
                    );
                }
            );
        }
        );
    });
};

// recuperação de acesso

// Invalida códigos pendentes, grava o hash com prazo e tenta enviar o código original por e-mail.
exports.solicitarRecuperacao = (
    req,
    res
) => {
    const email = String(
        req.body.email || ""
    ).trim();

    const mensagemRecuperacao =
        "Se existir uma conta com este e-mail, enviaremos um código de recuperação.";

    if (!email) {
        return res.status(400).json({
            mensagem: "Informe o e-mail."
        });
    }

    userModel.buscarUsuarioParaRecuperacao(
        email,
        (err, usuarios) => {
            if (err) {
                console.error(
                    "Erro ao buscar usuário para recuperação:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao solicitar recuperação."
                });
            }

            if (!usuarios || usuarios.length === 0) {
                return res.status(200).json({
                    mensagem: mensagemRecuperacao
                });
            }

            const usuario = usuarios[0];

            userModel.buscarRecuperacaoRecente(
                usuario.id,
                (err, recuperacoesRecentes) => {
                    if (err) {
                        console.error(
                            "Erro ao verificar recuperação recente:",
                            err
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao solicitar recuperação."
                        });
                    }

                    if (recuperacoesRecentes.length > 0) {
                        return res.status(200).json({
                            mensagem: mensagemRecuperacao
                        });
                    }

                    const codigo = crypto
                        .randomInt(
                            100000,
                            1000000
                        )
                        .toString();

                    const codigoHash = crypto
                        .createHash("sha256")
                        .update(codigo)
                        .digest("hex");

                    userModel.invalidarRecuperacoesPendentes(
                        usuario.id,
                        err => {
                            if (err) {
                                console.error(
                                    "Erro ao invalidar recuperações anteriores:",
                                    err
                                );

                                return res.status(500).json({
                                    mensagem:
                                        "Erro ao solicitar recuperação."
                                });
                            }

                            userModel.criarRecuperacao(
                                usuario.id,
                                codigoHash,
                                async err => {
                                    if (err) {
                                        console.error(
                                            "Erro ao criar recuperação:",
                                            err
                                        );

                                        return res.status(500).json({
                                            mensagem:
                                                "Erro ao solicitar recuperação."
                                        });
                                    }

                                    try {
                                        await enviarCodigoRecuperacao(
                                            email,
                                            codigo
                                        );
                                    } catch (erro) {
                                        console.error(
                                            "Erro ao enviar e-mail de recuperação:",
                                            erro
                                        );
                                    }

                                    return res.status(200).json({
                                        mensagem: mensagemRecuperacao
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

// O model verifica expiração e uso do código. Salvar a nova senha também revoga os tokens da versão anterior.
exports.redefinirSenha = async (
    req,
    res
) => {

    try {

        const email = String(
            req.body.email || ""
        ).trim();

        const codigo = String(
            req.body.codigo || ""
        ).trim();

        const novaSenha = String(
            req.body.nova_senha || ""
        );

        if (
            !email ||
            !codigo ||
            !novaSenha
        ) {
            return res.status(400).json({
                mensagem:
                    "Informe e-mail, código e nova senha."
            });
        }

        if (!/^\d{6}$/.test(codigo)) {
            return res.status(400).json({
                mensagem:
                    "O código deve ter 6 números."
            });
        }

        if (!senhaValida(novaSenha)) {
            return res.status(400).json({
                mensagem:
                    "A senha deve ter ao menos 8 caracteres, uma letra maiúscula, uma minúscula e um número."
            });
        }

        userModel.buscarUsuarioParaRecuperacao(
            email,
            async (err, usuarios) => {

                if (err) {
                    console.error(
                        "Erro ao buscar usuário:",
                        err
                    );

                    return res.status(500).json({
                        mensagem:
                            "Erro ao recuperar senha."
                    });
                }
                if (
                    !usuarios ||
                    usuarios.length === 0
                ) {
                    return res.status(400).json({
                        mensagem:
                            "Código inválido ou expirado."
                    });
                }

                const usuario =
                    usuarios[0];

                const codigoHash =
                    crypto
                        .createHash("sha256")
                        .update(codigo)
                        .digest("hex");

                userModel.buscarRecuperacao(
                    usuario.id,
                    codigoHash,
                    async (
                        err,
                        recuperacoes
                    ) => {

                        if (err) {
                            console.error(
                                "Erro ao verificar código:",
                                err
                            );

                            return res.status(500).json({
                                mensagem:
                                    "Erro ao verificar código."
                            });
                        }

                        if (
                            !recuperacoes ||
                            recuperacoes.length === 0
                        ) {
                            return res.status(400).json({
                                mensagem:
                                    "Código inválido ou expirado."
                            });
                        }

                        const senhaCriptografada =
                            await bcrypt.hash(
                                novaSenha,
                                10
                            );

                        userModel.atualizarSenha(
                            usuario.id,
                            senhaCriptografada,
                            (err) => {

                                if (err) {
                                    console.error(
                                        "Erro ao atualizar senha:",
                                        err
                                    );

                                    return res.status(500).json({
                                        mensagem:
                                            "Erro ao redefinir senha."
                                    });
                                }

                                userModel.marcarRecuperacaoComoUsada(
                                    recuperacoes[0].id,
                                    (err) => {

                                        if (err) {
                                            console.error(
                                                "Erro ao finalizar recuperação:",
                                                err
                                            );

                                            return res.status(500).json({
                                                mensagem:
                                                    "Senha alterada, mas houve um erro ao finalizar o código."
                                            });
                                        }

                                        return res.status(200).json({
                                            mensagem:
                                                "Senha redefinida com sucesso!"
                                        });
                                    }
                                );
                            }
                        );
                    }
                );
            }
        );

    } catch (erro) {

        console.error(
            "Erro interno na recuperação:",
            erro
        );

        return res.status(500).json({
            mensagem:
                "Erro interno do servidor."
        });
    }
};

// A sessão autenticada não substitui a confirmação da senha atual para esta alteração.
exports.alterarSenha = async (
    req,
    res
) => {
    try {
        const senhaAtual = String(
            req.body.senha_atual || ""
        );

        const novaSenha = String(
            req.body.nova_senha || ""
        );

        const confirmacaoSenha = String(
            req.body.confirmacao_senha || ""
        );

        if (
            !senhaAtual ||
            !novaSenha ||
            !confirmacaoSenha
        ) {
            return res.status(400).json({
                mensagem:
                    "Informe a senha atual, a nova senha e a confirmação."
            });
        }

        if (novaSenha !== confirmacaoSenha) {
            return res.status(400).json({
                mensagem:
                    "A confirmação da nova senha não confere."
            });
        }

        if (!senhaValida(novaSenha)) {
            return res.status(400).json({
                mensagem:
                    "A senha deve ter ao menos 8 caracteres, uma letra maiúscula, uma minúscula e um número."
            });
        }

        userModel.buscarSenhaPorId(
            req.usuario.id,
            async (err, usuarios) => {
                if (err) {
                    console.error(
                        "Erro ao buscar usuário para alterar senha:",
                        err
                    );

                    return res.status(500).json({
                        mensagem:
                            "Erro ao alterar senha."
                    });
                }

                if (!usuarios || usuarios.length === 0) {
                    return res.status(404).json({
                        mensagem:
                            "Usuário não encontrado."
                    });
                }

                const senhaAtualCorreta =
                    await bcrypt.compare(
                        senhaAtual,
                        usuarios[0].senha
                    );

                if (!senhaAtualCorreta) {
                    return res.status(401).json({
                        mensagem:
                            "A senha atual está incorreta."
                    });
                }

                const senhaCriptografada =
                    await bcrypt.hash(
                        novaSenha,
                        10
                    );

                userModel.atualizarSenha(
                    req.usuario.id,
                    senhaCriptografada,
                    err => {
                        if (err) {
                            console.error(
                                "Erro ao salvar nova senha:",
                                err
                            );

                            return res.status(500).json({
                                mensagem:
                                    "Erro ao alterar senha."
                            });
                        }

                        return res.status(200).json({
                            mensagem:
                                "Senha alterada com sucesso!"
                        });
                    }
                );
            }
        );
    } catch (erro) {
        console.error(
            "Erro interno ao alterar senha:",
            erro
        );

        return res.status(500).json({
            mensagem:
                "Erro interno ao alterar senha."
        });
    }
};

// perfil do usuário

exports.buscarPerfil = (
    req,
    res
) => {

    userModel.buscarPorId(
        req.usuario.id,
        (err, results) => {

            if (err) {
                console.error(
                    "Erro ao buscar perfil:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao buscar perfil."
                });
            }

            if (
                !results ||
                results.length === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Usuário não encontrado."
                });
            }

            const usuario = {
                ...results[0]
            };

            delete usuario.senha;

            userModel.buscarMediaAvaliacoes(
                req.usuario.id,
                (err, resumo) => {

                    if (err) {
                        console.error(
                            "Erro ao buscar média das avaliações:",
                            err
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao buscar avaliações."
                        });
                    }

                    usuario.media_avaliacoes =
                        resumo &&
                        resumo.length > 0
                            ? Number(
                                resumo[0]
                                    .media_avaliacoes
                            )
                            : 0;

                    usuario.total_avaliacoes =
                        resumo &&
                        resumo.length > 0
                            ? Number(
                                resumo[0]
                                    .total_avaliacoes
                            )
                            : 0;

                    return res.status(200).json(
                        usuario
                    );
                }
            );
        }
    );
};

exports.buscarPerfilPublico = (req, res) => {
    const usuarioId = Number(req.params.id);

    if (
        !Number.isInteger(usuarioId) ||
        usuarioId <= 0
    ) {
        return res.status(400).json({
            mensagem: "Usuário inválido."
        });
    }

    const responderPerfil = () => userModel.buscarPerfilPublico(
        usuarioId,
        (err, results) => {
            if (err) {
                console.error(
                    "Erro ao buscar perfil público:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao buscar perfil público."
                });
            }

            if (!results || results.length === 0) {
                return res.status(404).json({
                    mensagem:
                        "Usuário não encontrado."
                });
            }

            return res.status(200).json(results[0]);
        }
    );

    if (req.usuario?.id && Number(req.usuario.id) !== usuarioId) {
        return bloqueios.estado(db.promise(), req.usuario.id, usuarioId)
            .then(estado => estado.pode_enviar
                ? responderPerfil()
                : res.status(404).json({ mensagem: "Usuário não encontrado." }))
            .catch(erro => {
                console.error("Erro ao verificar acesso ao perfil:", erro);
                return res.status(500).json({ mensagem: "Não foi possível verificar o acesso ao perfil." });
            });
    }
    return responderPerfil();
};

exports.atualizarPerfil = (
    req,
    res
) => {

    const nome = String(
        req.body.nome || ""
    ).trim();

    const username = req.body.username === undefined
        ? null
        : String(req.body.username || '').trim().replace(/^@/, '').toLowerCase();
    if (username !== null && !/^[a-z0-9._]{3,30}$/.test(username)) {
        return res.status(400).json({mensagem:'Use de 3 a 30 letras sem acento, números, ponto ou sublinhado no @.'});
    }

    const telefone = String(
        req.body.telefone || ""
    ).trim();

    const cidade = String(
        req.body.cidade || ""
    ).trim();

    const estado = String(
        req.body.estado || ""
    ).trim()
        .toUpperCase();

    const bairro = String(
        req.body.bairro || ""
    ).trim();
    const biografia = String(
        req.body.biografia || ""
    ).trim();
    const telefoneNormalizado = telefone.replace(/\D/g, "");

    if (biografia.length > 280) {
        return res.status(400).json({
            mensagem: "A biografia deve ter até 280 caracteres."
        });
    }

    if (
        !nome ||
        !cidade ||
        !estado ||
        !bairro
    ) {
        return res.status(400).json({
            mensagem:
                "Preencha todos os campos obrigatórios do perfil."
        });
    }

    if (nome.length < 3) {
        return res.status(400).json({
            mensagem:
                "O nome deve ter pelo menos 3 caracteres."
        });
    }

    if (!/^[A-Z]{2}$/.test(estado)) {
        return res.status(400).json({
            mensagem:
                "O estado deve ser informado com 2 letras."
        });
    }

    if (!telefoneValido(telefoneNormalizado)) {
        return res.status(400).json({
            mensagem: "Informe um telefone válido com DDD."
        });
    }

    if (cidade.length < 2 || bairro.length < 2) {
        return res.status(400).json({
            mensagem:
                "Cidade e bairro devem ter ao menos 2 caracteres."
        });
    }

    const usuario = {
        id: req.usuario.id,
        nome,
        username,
        telefone: telefoneNormalizado,
        cidade,
        estado,
        bairro,
        biografia
    };

    userModel.atualizarUsuario(
        usuario,
        (err, result) => {

            if (err) {
                if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({mensagem:'Este @ já está em uso.'});
                console.error(
                    "Erro ao atualizar perfil:",
                    err
                );

                return res.status(500).json({
                    mensagem:
                        "Erro ao atualizar perfil."
                });
            }

            if (
                !result ||
                result.affectedRows === 0
            ) {
                return res.status(404).json({
                    mensagem:
                        "Usuário não encontrado ou nenhum dado foi alterado."
                });
            }

            return res.status(200).json({
                mensagem:
                    "Perfil atualizado com sucesso!"
            });
        }
    );
};

// A foto anterior só é removida após a nova imagem ser processada, moderada e vinculada ao usuário no banco.
exports.atualizarFotoPerfil = (req, res) => {
    const foto = req.file;

    if (!foto) {
        return res.status(400).json({
            mensagem: "Envie uma imagem para a foto de perfil."
        });
    }

    const removerFotoEnviada = () =>
        removerImagens([foto]).catch(erro => {
            console.error(
                "Erro ao remover foto enviada:",
                erro
            );
        });

    userModel.buscarFotoPerfilPorId(
        req.usuario.id,
        (erroBusca, usuarios) => {
            if (erroBusca) {
                removerFotoEnviada();

                return res.status(500).json({
                    mensagem:
                        "Erro ao verificar a foto atual."
                });
            }

            if (!usuarios || usuarios.length === 0) {
                removerFotoEnviada();

                return res.status(404).json({
                    mensagem: "Usuário não encontrado."
                });
            }

            const fotoAnterior =
                usuarios[0].foto_perfil;

            limparMetadadosImagens([foto])
                .then(() => moderarImagens([foto]))
                .then(() => armazenarImagens([foto]))
                .then(() => {
                    userModel.atualizarFotoPerfil(
                        req.usuario.id,
                        foto.filename,
                        (erroAtualizacao, resultado) => {
                            if (
                                erroAtualizacao ||
                                !resultado ||
                                resultado.affectedRows === 0
                            ) {
                                removerFotoEnviada();

                                return res.status(500).json({
                                    mensagem:
                                        "Erro ao atualizar a foto de perfil."
                                });
                            }

                            if (fotoAnterior) {
                                removerImagens([
                                    {
                                        caminho_imagem:
                                            fotoAnterior
                                    }
                                ]).catch(erro => {
                                    console.error(
                                        "Erro ao remover foto anterior:",
                                        erro
                                    );
                                });
                            }

                            return res.status(200).json({
                                mensagem:
                                    "Foto de perfil atualizada com sucesso!",
                                foto_perfil: foto.filename
                            });
                        }
                    );
                })
                .catch(async erro => {
                    await removerFotoEnviada();

                    return res.status(
                        erro.statusCode || 500
                    ).json({
                        mensagem:
                            erro.message ||
                            "Não foi possível verificar a imagem."
                    });
                });
        }
    );
};

// A pessoa pode limpar a foto do perfil sem excluir a conta; o arquivo antigo só é apagado após salvar NULL.
exports.removerFotoPerfil = (req, res) => {
    userModel.buscarFotoPerfilPorId(req.usuario.id, (erroBusca, usuarios) => {
        if (erroBusca) {
            return res.status(500).json({ mensagem: "Erro ao verificar a foto atual." });
        }
        if (!usuarios || usuarios.length === 0) {
            return res.status(404).json({ mensagem: "Usuário não encontrado." });
        }

        const fotoAnterior = usuarios[0].foto_perfil;
        userModel.atualizarFotoPerfil(req.usuario.id, null, (erroAtualizacao) => {
            if (erroAtualizacao) {
                console.error("Erro ao remover foto de perfil:", erroAtualizacao);
                return res.status(500).json({ mensagem: "Não foi possível remover a foto de perfil." });
            }

            if (fotoAnterior) {
                removerImagens([{ caminho_imagem: fotoAnterior }]).catch(erro => {
                    console.error("Erro ao remover arquivo da foto de perfil:", erro);
                });
            }
            return res.status(200).json({ mensagem: "Foto de perfil removida. Seu perfil ficará sem foto.", foto_perfil: null });
        });
    });
};

// Os nomes dos arquivos precisam ser consultados antes de excluir a conta para permitir a limpeza posterior do disco.
exports.excluirPerfil = (
    req,
    res
) => {
    userModel.listarArquivosDoUsuario(
        req.usuario.id,
        (erroArquivos, arquivos) => {
            if (erroArquivos) {
                console.error(
                    "Erro ao buscar arquivos do perfil:",
                    erroArquivos
                );

                return res.status(500).json({
                    mensagem:
                        "Não foi possível preparar a exclusão do perfil."
                });
            }

            userModel.excluirUsuario(
                req.usuario.id,
                async (err, result) => {

                    if (err) {
                        console.error(
                            "Erro ao excluir perfil:",
                            err
                        );

                        return res.status(500).json({
                            mensagem:
                                "Erro ao excluir perfil."
                        });
                    }

                    if (
                        !result ||
                        result.affectedRows === 0
                    ) {
                        return res.status(404).json({
                            mensagem:
                                "Usuário não encontrado."
                        });
                    }

                    try {
                        await removerImagens(arquivos);
                    } catch (erroRemocao) {
                        console.error(
                            "Erro ao remover arquivos do perfil:",
                            erroRemocao
                        );
                    }

                    return res.status(200).json({
                        mensagem:
                            "Perfil excluído com sucesso!"
                    });
                }
            );
        }
    );
};
