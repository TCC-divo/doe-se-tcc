const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");
const test = require("node:test");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "doese-test-only-secret-not-for-production";

let usuarioAtual = {
    id: 7,
    status: "ativo",
    email_verificado: 1,
    sessao_versao: 2
};

const authModulePath = path.join(__dirname, "..", "middleware", "auth.js");
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === "../models/userModel" && parent?.filename === authModulePath) {
        return {
            buscarStatusPorId(id, callback) {
                callback(null, usuarioAtual && Number(usuarioAtual.id) === Number(id)
                    ? [usuarioAtual]
                    : []);
            }
        };
    }
    return originalLoad.call(this, request, parent, isMain);
};

const verificarToken = require(authModulePath);
Module._load = originalLoad;

function executarMiddleware(authorization, options = {}) {
    let status;
    let body;
    let proximo = false;
    const req = {
        headers: authorization === undefined ? {} : { authorization },
        baseUrl: options.baseUrl || "/itens",
        path: "/protegido"
    };
    const res = {
        status(valor) {
            status = valor;
            return this;
        },
        json(valor) {
            body = valor;
            return this;
        }
    };

    verificarToken(req, res, () => { proximo = true; });
    return { status, body, proximo, req };
}

function criarToken(payload = {}, secret = process.env.JWT_SECRET, options = {}) {
    return jwt.sign({ id: 7, versao_sessao: 2, ...payload }, secret, options);
}

test("JWT válido autentica e chama next", () => {
    usuarioAtual = { id: 7, status: "ativo", email_verificado: 1, sessao_versao: 2 };
    const resultado = executarMiddleware(`Bearer ${criarToken()}`);
    assert.equal(resultado.status, undefined);
    assert.equal(resultado.proximo, true);
    assert.equal(resultado.req.usuario.id, 7);
});

test("token ausente é 401 e não autentica", () => {
    const resultado = executarMiddleware(undefined);
    assert.equal(resultado.status, 401);
    assert.equal(resultado.body.codigo, "TOKEN_AUSENTE");
    assert.equal(resultado.proximo, false);
});

test("cabeçalho fora do padrão Bearer é 401", () => {
    const resultado = executarMiddleware("Basic abc");
    assert.equal(resultado.status, 401);
    assert.equal(resultado.body.codigo, "TOKEN_FORMATO_INVALIDO");
    assert.equal(resultado.proximo, false);
});

test("JWT estruturalmente malformado é distinguido e não autentica", () => {
    const resultado = executarMiddleware("Bearer abc.def.ghi");
    assert.equal(resultado.status, 401);
    assert.equal(resultado.body.codigo, "TOKEN_MALFORMADO");
    assert.equal(resultado.proximo, false);
});

test("Bearer null não é tratado como sessão e não autentica", () => {
    const resultado = executarMiddleware("Bearer null");
    assert.equal(resultado.status, 401);
    assert.equal(resultado.body.codigo, "TOKEN_MALFORMADO");
    assert.equal(resultado.proximo, false);
});

test("JWT assinado por outra chave é inválido e não autentica", () => {
    const resultado = executarMiddleware(`Bearer ${criarToken({}, "outra-chave-de-teste")}`);
    assert.equal(resultado.status, 401);
    assert.equal(resultado.body.codigo, "TOKEN_INVALIDO");
    assert.equal(resultado.proximo, false);
});

test("JWT expirado recebe resposta específica e não autentica", () => {
    const resultado = executarMiddleware(`Bearer ${criarToken({}, process.env.JWT_SECRET, { expiresIn: -1 })}`);
    assert.equal(resultado.status, 401);
    assert.equal(resultado.body.codigo, "TOKEN_EXPIRADO");
    assert.equal(resultado.proximo, false);
});

test("token sem usuário ativo não passa pela proteção", () => {
    usuarioAtual = { id: 7, status: "suspenso", email_verificado: 1, sessao_versao: 2 };
    const resultado = executarMiddleware(`Bearer ${criarToken()}`);
    assert.equal(resultado.status, 403);
    assert.equal(resultado.proximo, false);
});

test("JWT válido para usuário inexistente continua sem acesso", () => {
    usuarioAtual = null;
    const resultado = executarMiddleware(`Bearer ${criarToken()}`);
    assert.equal(resultado.status, 401);
    assert.equal(resultado.body.codigo, "TOKEN_INVALIDO");
    assert.equal(resultado.proximo, false);
});

test("versão de sessão revogada é 401 e não autentica", () => {
    usuarioAtual = { id: 7, status: "ativo", email_verificado: 1, sessao_versao: 3 };
    const resultado = executarMiddleware(`Bearer ${criarToken()}`);
    assert.equal(resultado.status, 401);
    assert.equal(resultado.body.codigo, "TOKEN_REVOGADO");
    assert.equal(resultado.proximo, false);
});

test("JWT recusado é registrado sem expor token e sem stack trace repetido", () => {
    const tokenMalformado = "abc.def.ghi";
    const registros = [];
    const warnOriginal = console.warn;
    const errorOriginal = console.error;
    console.warn = (...args) => registros.push(args.map(String).join(" "));
    console.error = (...args) => registros.push(args.map(String).join(" "));
    try {
        executarMiddleware(`Bearer ${tokenMalformado}`, { baseUrl: "/auditoria-test" });
        executarMiddleware(`Bearer ${tokenMalformado}`, { baseUrl: "/auditoria-test" });
    } finally {
        console.warn = warnOriginal;
        console.error = errorOriginal;
    }

    assert.equal(registros.length, 1);
    assert.equal(registros.some(linha => linha.includes(tokenMalformado)), false);
    assert.equal(registros.some(linha => linha.includes("jwt malformed")), false);
});
