const test = require('node:test');
const assert = require('node:assert/strict');

const estadoTeste = { bloqueios: [], chamadas: [], solicitacaoAtiva: false, insercoesMensagem: 0, insercoesSolicitacao: 0, commits: 0, rollbacks: 0 };

function linhasBloqueio(parametros) {
    const [usuario, alvo, alvoInvertido, usuarioInvertido] = parametros;
    return estadoTeste.bloqueios
        .filter(([bloqueador, bloqueado]) =>
            (Number(bloqueador) === Number(usuario) && Number(bloqueado) === Number(alvo)) ||
            (Number(bloqueador) === Number(alvoInvertido) && Number(bloqueado) === Number(usuarioInvertido)))
        .map(([bloqueador_id]) => ({ bloqueador_id }));
}

async function consulta(sql, parametros = []) {
    estadoTeste.chamadas.push({ sql: String(sql), parametros });
    if (String(sql).includes('INSERT INTO bloqueios_usuarios')) {
        const chave = parametros.map(Number);
        if (!estadoTeste.bloqueios.some(par => Number(par[0]) === chave[0] && Number(par[1]) === chave[1])) estadoTeste.bloqueios.push(chave);
        return [{ affectedRows: 1 }];
    }
    if (String(sql).includes('DELETE FROM bloqueios_usuarios')) {
        estadoTeste.bloqueios = estadoTeste.bloqueios.filter(par => Number(par[0]) !== Number(parametros[0]) || Number(par[1]) !== Number(parametros[1]));
        return [{ affectedRows: 1 }];
    }
    if (String(sql).includes('SELECT bloqueador_id FROM bloqueios_usuarios')) return [linhasBloqueio(parametros)];
    if (String(sql).includes('SELECT id FROM usuarios WHERE id IN')) return [[...new Set(parametros)].map(id => ({ id }))];
    if (String(sql).includes('SELECT usuario_id, status FROM itens')) return [[{ usuario_id: 20, status: 'Disponível' }]];
    if (String(sql).includes('SELECT id FROM solicitacoes WHERE item_id')) return [estadoTeste.solicitacaoAtiva ? [{ id: 90 }] : []];
    if (String(sql).includes('SELECT s.item_id, s.usuario_id AS interessado_id')) return [[{ item_id: 5, interessado_id: 11, status: 'pendente', doador_id: 20, item_status: 'Disponível' }]];
    if (String(sql).includes('SELECT doador_id, interessado_id FROM conversas')) return [[{ doador_id: 20, interessado_id: 11 }]];
    if (String(sql).includes('INSERT INTO solicitacoes')) {
        estadoTeste.insercoesSolicitacao += 1;
        return [{ insertId: 101 }];
    }
    if (String(sql).includes('INSERT INTO mensagens')) {
        estadoTeste.insercoesMensagem += 1;
        return [{ insertId: 102 }];
    }
    return [[]];
}

const conexao = {
    beginTransaction: async () => {},
    commit: async () => { estadoTeste.commits += 1; },
    rollback: async () => { estadoTeste.rollbacks += 1; },
    release: () => {},
    destroy: () => {},
    query: consulta
};
const dbFalso = {
    query(sql, parametros, callback) {
        estadoTeste.chamadas.push({ sql: String(sql), parametros });
        callback(null, []);
    },
    promise() { return { getConnection: async () => conexao, query: consulta }; }
};

const caminhoDb = require.resolve('../config/database');
require.cache[caminhoDb] = { id: caminhoDb, filename: caminhoDb, loaded: true, exports: dbFalso };

const bloqueioService = require('../services/bloqueioService');
const itemModel = require('../models/itemModel');
const solicitacaoModel = require('../models/solicitacaoModel');
const conversaModel = require('../models/conversaModel');
const mensagemModel = require('../models/mensagemModel');
const conversaService = require('../services/conversaService');
const notificacaoModel = require('../models/notificacaoModel');
const itemController = require('../controllers/itemController');
const itemModelOriginal = { buscarItemPorId: itemModel.buscarItemPorId };
const userModel = require('../models/userModel');
const buscarPerfilPublicoOriginal = userModel.buscarPerfilPublico;
const userController = require('../controllers/userController');

function prepararTeste() {
    estadoTeste.bloqueios = [];
    estadoTeste.chamadas = [];
    estadoTeste.solicitacaoAtiva = false;
    estadoTeste.insercoesMensagem = 0;
    estadoTeste.insercoesSolicitacao = 0;
    estadoTeste.commits = 0;
    estadoTeste.rollbacks = 0;
}

test('o estado reconhece bloqueio feito em qualquer direção e só permite contato sem bloqueio', async () => {
    prepararTeste();
    assert.deepEqual(await bloqueioService.estado(dbFalso.promise(), 11, 20), { bloqueado_por_mim: false, pode_enviar: true });

    estadoTeste.bloqueios = [[11, 20]];
    assert.deepEqual(await bloqueioService.estado(dbFalso.promise(), 11, 20), { bloqueado_por_mim: true, pode_enviar: false });

    estadoTeste.bloqueios = [[20, 11]];
    assert.deepEqual(await bloqueioService.estado(dbFalso.promise(), 11, 20), { bloqueado_por_mim: false, pode_enviar: false });
});

test('bloquear e desbloquear grava e remove a relação que os demais fluxos consultam', async () => {
    prepararTeste();
    const bloqueado = await bloqueioService.alterar(11, 20, true);
    assert.equal(bloqueado.bloqueado_por_mim, true);
    assert.equal(bloqueado.pode_enviar, false);
    assert.deepEqual(estadoTeste.bloqueios, [[11, 20]]);

    const desbloqueado = await bloqueioService.alterar(11, 20, false);
    assert.equal(desbloqueado.bloqueado_por_mim, false);
    assert.equal(desbloqueado.pode_enviar, true);
    assert.deepEqual(estadoTeste.bloqueios, []);
});

test('catálogo e perfil público acrescentam filtro bilateral quando existe visualizador autenticado', async () => {
    prepararTeste();
    await new Promise((resolve, reject) => itemModel.listarItens({}, erro => erro ? reject(erro) : resolve(), 11));
    const consultaCatalogo = estadoTeste.chamadas.at(-1);
    assert.match(consultaCatalogo.sql, /NOT EXISTS\s*\(\s*SELECT 1 FROM bloqueios_usuarios bu/s);
    assert.deepEqual(consultaCatalogo.parametros, [11, 11]);

    await new Promise((resolve, reject) => itemModel.listarItensPublicosPorUsuario(20, erro => erro ? reject(erro) : resolve(), 11));
    const consultaPerfil = estadoTeste.chamadas.at(-1);
    assert.match(consultaPerfil.sql, /bu\.bloqueador_id = i\.usuario_id AND bu\.bloqueado_id = \?/);
    assert.deepEqual(consultaPerfil.parametros, [20, 11, 11]);
});

test('acesso direto a item e perfil público retorna 404 para contas bloqueadas', async () => {
    prepararTeste();
    itemModel.buscarItemPorId = (_id, callback) => callback(null, [{ id: 5, usuario_id: 20, status: 'Disponível' }]);
    const obterResposta = handler => new Promise(resolve => {
        const resposta = {
            codigo: 200,
            status(codigo) { this.codigo = codigo; return this; },
            json(dados) { resolve({ codigo: this.codigo, dados }); }
        };
        handler(resposta);
    });

    estadoTeste.bloqueios = [[20, 11]];
    const resultadoItem = await obterResposta(res => itemController.buscarItem({ params: { id: 5 }, usuario: { id: 11 } }, res));
    assert.equal(resultadoItem.codigo, 404);

    userModel.buscarPerfilPublico = (_id, callback) => callback(null, [{ id: 20, nome: 'Perfil de teste' }]);
    const resultadoPerfil = await obterResposta(res => userController.buscarPerfilPublico({ params: { id: 20 }, usuario: { id: 11 } }, res));
    assert.equal(resultadoPerfil.codigo, 404);

    itemModel.buscarItemPorId = itemModelOriginal.buscarItemPorId;
    userModel.buscarPerfilPublico = buscarPerfilPublicoOriginal;
});

test('as solicitações recebidas e enviadas filtram pares bloqueados', () => {
    prepararTeste();
    solicitacaoModel.listarSolicitacoesRecebidas(20, () => {});
    solicitacaoModel.listarMinhasSolicitacoes(11, () => {});
    const consultas = estadoTeste.chamadas.slice(-2).map(chamada => chamada.sql);
    assert.equal(consultas.length, 2);
    for (const sql of consultas) assert.match(sql, /NOT EXISTS\s*\(\s*SELECT 1 FROM bloqueios_usuarios bu/s);
});

test('notificações de solicitação identificam a outra conta e são ocultadas após o bloqueio', () => {
    prepararTeste();
    notificacaoModel.criarNotificacaoNovaSolicitacao(42, () => {});
    const insercao = estadoTeste.chamadas.at(-1).sql;
    assert.match(insercao, /item_id,\s*usuario_referencia_id,\s*tipo/s);
    assert.match(insercao, /s\.usuario_id,\s*'nova_solicitacao'/s);

    notificacaoModel.listarPorUsuario(20, () => {});
    assert.match(estadoTeste.chamadas.at(-1).sql, /n\.usuario_referencia_id IS NULL OR NOT EXISTS/s);
});

test('solicitação nova é recusada antes do INSERT quando uma das contas bloqueou a outra', async () => {
    prepararTeste();
    estadoTeste.bloqueios = [[20, 11]];
    await assert.rejects(solicitacaoModel.criarSolicitacaoProtegida(5, 11, 20, 'Tenho interesse'), erro => erro.status === 403);
    assert.equal(estadoTeste.insercoesSolicitacao, 0);
    assert.equal(estadoTeste.rollbacks, 1);
});

test('solicitação segue funcionando sem bloqueio e a solicitação duplicada continua recusada', async () => {
    prepararTeste();
    assert.equal(await solicitacaoModel.criarSolicitacaoProtegida(5, 11, 20, 'Tenho interesse'), 101);
    assert.equal(estadoTeste.insercoesSolicitacao, 1);
    assert.equal(estadoTeste.commits, 1);

    estadoTeste.solicitacaoAtiva = true;
    await assert.rejects(solicitacaoModel.criarSolicitacaoProtegida(5, 11, 20, 'Outro pedido'), erro => erro.status === 409);
    assert.equal(estadoTeste.insercoesSolicitacao, 1);
});

test('aceite e envio de mensagem existentes são bloqueados antes de gravar ou aceitar', async () => {
    prepararTeste();
    estadoTeste.bloqueios = [[20, 11]];
    await assert.rejects(conversaService.aceitarSolicitacao(7, 20), erro => erro.status === 403);
    assert.equal(estadoTeste.chamadas.some(chamada => /UPDATE solicitacoes SET status = 'aceita'/.test(chamada.sql)), false);

    prepararTeste();
    estadoTeste.bloqueios = [[11, 20]];
    await assert.rejects(mensagemModel.criarMensagemProtegida(4, 11, 'Oi'), erro => erro.status === 403);
    assert.equal(estadoTeste.insercoesMensagem, 0);
});

test('listar conversas, abrir conversa e validar participante escondem conversas após bloqueio', () => {
    prepararTeste();
    conversaModel.verificarParticipante(4, 11, () => {});
    conversaModel.listarMinhasConversas(11, () => {});
    conversaModel.buscarDetalhesConversa(4, 11, () => {});
    mensagemModel.verificarParticipante(4, 11, () => {});
    assert.equal(estadoTeste.chamadas.length, 4);
    for (const { sql } of estadoTeste.chamadas) assert.match(sql, /NOT EXISTS\s*\(\s*SELECT 1 FROM bloqueios_usuarios bu/s);
});
