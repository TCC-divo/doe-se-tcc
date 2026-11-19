const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");

const falhasJwtPorRota = new Map();
const JANELA_LOG_JWT_MS = 60_000;
const TOKEN_JWT_COMPACTO = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

// Agrupa falhas repetidas por rota e motivo durante um minuto, sem registrar o token recebido.
function registrarFalhaJwt(req, motivo) {
    const rota = String(req.baseUrl || req.path || "api").split("?")[0];
    const chave = `${rota}:${motivo}`;
    const agora = Date.now();
    const registro = falhasJwtPorRota.get(chave);

    if (registro && agora < registro.proximoLog) {
        registro.suprimidas += 1;
        return;
    }

    console.warn("[auth] Token JWT recusado", {
        rota,
        motivo,
        falhasRepetidasSuprimidas: registro?.suprimidas || 0
    });
    falhasJwtPorRota.set(chave, {
        proximoLog: agora + JANELA_LOG_JWT_MS,
        suprimidas: 0
    });
}

function responderFalhaJwt(res, codigo, mensagem) {
    return res.status(401).json({ codigo, mensagem });
}

// validação das sessões autenticadas
function verificarToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return responderFalhaJwt(
            res,
            "TOKEN_AUSENTE",
            "Entre na sua conta para continuar."
        );
    }

    const partes = authHeader.split(" ");

    if (
        partes.length !== 2 ||
        partes[0] !== "Bearer" ||
        !partes[1]
    ) {
        registrarFalhaJwt(req, "formato_invalido");
        return responderFalhaJwt(
            res,
            "TOKEN_FORMATO_INVALIDO",
            "A sessão não é válida. Entre novamente."
        );
    }

    const token = partes[1];
    if (token.length > 8192 || !TOKEN_JWT_COMPACTO.test(token)) {
        registrarFalhaJwt(req, "malformado");
        return responderFalhaJwt(
            res,
            "TOKEN_MALFORMADO",
            "A sessão não é válida. Entre novamente."
        );
    }

    // decode verifica apenas se o conteúdo pode ser lido; a assinatura ainda será conferida por verify.
    let estruturaJwt;
    try {
        estruturaJwt = jwt.decode(token, { complete: true });
    } catch {
        estruturaJwt = null;
    }
    if (
        !estruturaJwt ||
        !estruturaJwt.header ||
        typeof estruturaJwt.payload !== "object" ||
        estruturaJwt.payload === null
    ) {
        registrarFalhaJwt(req, "malformado");
        return responderFalhaJwt(
            res,
            "TOKEN_MALFORMADO",
            "A sessão não é válida. Entre novamente."
        );
    }

    const secretKey = process.env.JWT_SECRET;

    if (!secretKey) {
        console.error(
            "JWT_SECRET não foi configurado no arquivo .env"
        );

        return res.status(500).json({
            mensagem: "Configuração de segurança do servidor não encontrada."
        });
    }

    try {
        const decoded = jwt.verify(
            token,
            secretKey
        );

        if (
            !decoded ||
            typeof decoded !== "object" ||
            !Number.isSafeInteger(Number(decoded.id)) ||
            Number(decoded.id) <= 0 ||
            decoded.versao_sessao === undefined ||
            !Number.isSafeInteger(Number(decoded.versao_sessao))
        ) {
            registrarFalhaJwt(req, "claims_invalidas");
            return responderFalhaJwt(
                res,
                "TOKEN_INVALIDO",
                "A sessão não é válida. Entre novamente."
            );
        }

        // Mesmo com assinatura válida, consultamos o estado atual da conta para recusar bloqueios e sessões revogadas.
        userModel.buscarStatusPorId(
            decoded.id,
            (erroBanco, usuarios) => {
                if (erroBanco) {
                    console.error(
                        "Erro ao verificar o status do usuário:",
                        erroBanco
                    );

                    return res.status(500).json({
                        mensagem: "Não foi possível validar o acesso da conta."
                    });
                }

                if (!usuarios || usuarios.length === 0) {
                    return responderFalhaJwt(
                        res,
                        "TOKEN_INVALIDO",
                        "A sessão não é válida. Entre novamente."
                    );
                }

                if (usuarios[0].status !== "ativo") {
                    return res.status(403).json({
                        mensagem: "Acesso indisponível para esta conta."
                    });
                }

                if (!usuarios[0].email_verificado) {
                    return res.status(403).json({
                        mensagem:
                            "Confirme seu e-mail para continuar."
                    });
}

                // A troca de senha incrementa sessao_versao no banco e invalida os tokens emitidos com a versão anterior.
                if (
                    decoded.versao_sessao !==
                    usuarios[0].sessao_versao
                ) {
                    return responderFalhaJwt(
                        res,
                        "TOKEN_REVOGADO",
                        "Sua sessão foi encerrada. Entre novamente."
                    );
                }

                req.usuario = decoded;

                next();
            }
        );

    } catch (erro) {
        if (erro.name === "TokenExpiredError") {
            return responderFalhaJwt(
                res,
                "TOKEN_EXPIRADO",
                "Sua sessão expirou. Entre novamente."
            );
        }

        const malformado =
            erro.name === "JsonWebTokenError" && erro.message === "jwt malformed";
        const motivo = malformado ? "malformado" : "invalido";
        registrarFalhaJwt(req, motivo);
        return responderFalhaJwt(
            res,
            malformado ? "TOKEN_MALFORMADO" : "TOKEN_INVALIDO",
            "A sessão não é válida. Entre novamente."
        );
    }
}

// Permite enriquecer consultas públicas com a sessão quando ela existir,
// sem transformar a consulta em uma rota que exige login.
function verificarTokenOpcional(req, res, next) {
    if (!req.headers.authorization) {
        return next();
    }

    return verificarToken(req, res, next);
}

module.exports = verificarToken;
module.exports.verificarTokenOpcional = verificarTokenOpcional;
