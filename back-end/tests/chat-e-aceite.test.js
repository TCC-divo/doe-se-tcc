const assert = require("node:assert/strict");
const { EventEmitter, once } = require("node:events");
const { setTimeout: esperar } = require("node:timers/promises");
const { test, mock } = require("node:test");
const jwt = require("jsonwebtoken");
const configurarChat = require("../services/socketChatService");

process.env.JWT_SECRET = "chave-ficticia-exclusiva-desta-suite";

function prepararChat() {
    let autenticar;
    let conectar;
    const conta = { status: "ativo", email_verificado: 1, sessao_versao: 1 };
    configurarChat({ use(fn) { autenticar = fn; }, on(_, fn) { conectar = fn; } }, {
        userModel: { buscarStatusPorId(_, cb) { cb(null, [conta]); } },
        conversaModel: { verificarParticipante(id, usuario, cb) {
            cb(null, id === 42 && usuario === 1 ? [{ id }] : []);
        } },
        intervaloMs: 25
    });
    return {
        conta,
        async abrir({ id = 1, versao_sessao = 1, segundos = 60 } = {}) {
            const socket = Object.assign(new EventEmitter(), {
                connected: true,
                data: {},
                salas: new Set(),
                handshake: { auth: { token: jwt.sign({ id, versao_sessao }, process.env.JWT_SECRET, { expiresIn: segundos }) } },
                join(sala) { this.salas.add(sala); },
                disconnect() {
                    this.connected = false;
                    this.salas.clear();
                    this.emit("disconnect");
                }
            });
            await new Promise((resolve, reject) => autenticar(socket, erro => erro ? reject(erro) : resolve()));
            conectar(socket);
            return socket;
        }
    };
}

test("participante pode voltar à sala após reconectar; conta alheia fica de fora", async t => {
    const chat = prepararChat();
    const primeiro = await chat.abrir();
    t.after(() => primeiro.disconnect());
    const entrou = once(primeiro, "entrou_conversa");
    primeiro.emit("entrar_conversa", 42);
    assert.deepEqual(await entrou, [{ conversaId: 42 }]);
    primeiro.disconnect();
    assert.equal(primeiro.salas.size, 0);
    const novo = await chat.abrir();
    t.after(() => novo.disconnect());
    const retornou = once(novo, "entrou_conversa");
    novo.emit("entrar_conversa", 42);
    await retornou;
    assert.deepEqual([...novo.salas], ["conversa_42"]);
    const alheio = await chat.abrir({ id: 2 });
    t.after(() => alheio.disconnect());
    const recusado = once(alheio, "erro_conversa");
    alheio.emit("entrar_conversa", 42);
    await recusado;
    assert.equal(alheio.salas.size, 0);
});

test("JWT expirado é recusado e conexão ociosa termina ao expirar", async t => {
    const chat = prepararChat();
    await assert.rejects(chat.abrir({ segundos: -60 }), /expirada/);
    const socket = await chat.abrir({ segundos: 2 });
    t.after(() => socket.disconnect());
    const saiu = once(socket, "disconnect", { signal: AbortSignal.timeout(3000) });
    await saiu;
    assert.equal(socket.connected, false);
});

test("revogação invalida a conexão anterior e uma sessão atual pode reconectar", async t => {
    const chat = prepararChat();
    const socket = await chat.abrir();
    t.after(() => socket.disconnect());
    const saiu = once(socket, "disconnect", { signal: AbortSignal.timeout(1000) });
    chat.conta.sessao_versao++;
    await saiu;
    await assert.rejects(chat.abrir(), /Sessão inválida/);
    const novaSessao = await chat.abrir({ versao_sessao: 2 });
    t.after(() => novaSessao.disconnect());
    assert.equal(novaSessao.connected, true);
});

test("bloqueio encerra conexão existente e impede novo handshake", async t => {
    const chat = prepararChat();
    const socket = await chat.abrir();
    t.after(() => socket.disconnect());
    const saiu = once(socket, "disconnect", { signal: AbortSignal.timeout(1000) });
    chat.conta.status = "bloqueado";
    await saiu;
    await assert.rejects(chat.abrir(), /Sessão inválida/);
    chat.conta.status = "ativo";
    chat.conta.email_verificado = 0;
    await assert.rejects(chat.abrir(), /Sessão inválida/);
});

// O dublê de MySQL registra a ordem das operações; a concorrência real é verificada no executor local.
async function comTransacao({ falhar } = {}) {
    const passos = [];
    const conexao = {
        async beginTransaction() { passos.push("begin"); },
        async query(sql, valores) {
            if (sql.includes("SELECT s.item_id")) {
                assert.match(sql, /FOR UPDATE/);
                assert.deepEqual(valores, [9, 2, 2]);
                passos.push("lock");
                return [[{ item_id: 3, doador_id: 2, interessado_id: 5, status: "pendente", item_status: "Disponível" }]];
            }
            if (sql.includes("UPDATE solicitacoes")) {
                passos.push("aceite");
                return [{ affectedRows: 1 }];
            }
            if (sql.includes("SELECT id FROM conversas")) {
                assert.match(sql, /FOR UPDATE/);
                passos.push("busca");
                return [[]];
            }
            if (sql.includes("INSERT INTO conversas")) {
                passos.push("conversa");
                if (falhar === "conversa") throw new Error(falhar);
                return [{ insertId: 17 }];
            }
            assert.match(sql, /INSERT INTO notificacoes/);
            assert.deepEqual(valores, [17, 9]);
            passos.push("notificacao");
            if (falhar === "notificacao") throw new Error(falhar);
            return [{ affectedRows: 1 }];
        },
        async commit() { passos.push("commit"); },
        async rollback() { passos.push("rollback"); },
        release() { passos.push("release"); }
    };
    const Module = require("node:module");
    const load = Module._load;
    const caminho = require.resolve("../services/conversaService");
    delete require.cache[caminho];
    const interceptacao = mock.method(Module, "_load", function (request, parent, isMain) {
        if (request === "../config/database" && parent.filename === caminho) {
            return { promise: () => ({ getConnection: async () => conexao }) };
        }
        return load.call(this, request, parent, isMain);
    });
    let service;
    try { service = require(caminho); } finally { interceptacao.mock.restore(); }
    return { resultado: service.aceitarSolicitacao(9, 2), passos };
}

test("aceite só confirma depois de gravar conversa e notificação", async () => {
    const { resultado, passos } = await comTransacao();
    assert.equal((await resultado).conversaId, 17);
    assert.deepEqual(passos, ["begin", "lock", "aceite", "busca", "conversa", "notificacao", "commit", "release"]);
});

for (const falhar of ["conversa", "notificacao"]) {
    test("falha em " + falhar + " exige rollback e devolve conexão", async () => {
        const { resultado, passos } = await comTransacao({ falhar });
        await assert.rejects(resultado, { message: falhar });
        assert.equal(passos.includes("commit"), false);
        assert.deepEqual(passos.slice(-2), ["rollback", "release"]);
    });
}

test("serviço compõe os e-mails de verificação, recuperação e suporte", async t => {
    const nodemailer = require("nodemailer");
    const mensagens = [];
    const transporte = t.mock.method(nodemailer, "createTransport", () => ({
        async sendMail(mensagem) { mensagens.push(mensagem); }
    }));
    const ambiente = { EMAIL_HOST: "smtp.example.test", EMAIL_FROM: "doese@example.test", SUPPORT_EMAIL: "suporte@example.test" };
    const anterior = Object.fromEntries(Object.keys(ambiente).map(chave => [chave, process.env[chave]]));
    Object.assign(process.env, ambiente);
    const caminho = require.resolve("../services/emailService");
    t.after(() => {
        for (const [chave, valor] of Object.entries(anterior)) {
            if (valor === undefined) delete process.env[chave];
            else process.env[chave] = valor;
        }
        delete require.cache[caminho];
    });
    let servico;
    try { servico = require(caminho); } finally { transporte.mock.restore(); }
    const email = "conta@example.test";
    await servico.enviarCodigoVerificacao(email, "123456");
    await servico.enviarCodigoRecuperacao(email, "654321");
    await servico.enviarMensagemSuporte({ nome: "Teste", email, assunto: "Suporte", mensagem: "Mensagem fictícia" });
    assert.deepEqual(mensagens.map(x => x.to), [email, email, ambiente.SUPPORT_EMAIL]);
    assert.ok(mensagens.every(x => x.from === ambiente.EMAIL_FROM));
    assert.match(mensagens[0].text, /123456/);
    assert.match(mensagens[1].text, /654321/);
    assert.equal(mensagens[2].replyTo, email);
    assert.match(mensagens[2].text, /Mensagem fictícia/);
});
