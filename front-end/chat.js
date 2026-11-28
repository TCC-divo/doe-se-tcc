const API = window.DOE_SE_API || "http://localhost:3000";

let tokenChat = window.getDoeSeToken?.() || null;
let socketChat = null;
const usuario = JSON.parse(
    sessionStorage.getItem("usuario") || "{}"
);

const params =
    new URLSearchParams(
        window.location.search
    );

const conversaId =
    params.get("conversa") ||
    params.get("id");

const mensagensContainer =
    document.getElementById(
        "mensagens"
    );

const formMensagem =
    document.getElementById(
        "formMensagem"
    );

const campoMensagem =
    document.getElementById(
        "campoMensagem"
    );

const historicoChat = document.getElementById("historicoChat");
const menuSeguranca = document.getElementById('menuSeguranca');
const acaoBloqueio = document.getElementById('acaoBloqueio');
const avisoBloqueio = document.getElementById('chatBloqueioAviso');
const dialogoConversa = document.getElementById('denunciaConversa');
let outroUsuarioId = null;
let estadoBloqueio = null;
let consultandoBloqueio = false;

async function atualizarBloqueioChat() {
    if (!outroUsuarioId || consultandoBloqueio || !tokenChat) return;
    consultandoBloqueio = true;
    try {
        estadoBloqueio = await window.bloqueioPessoal.consultar(outroUsuarioId);
        menuSeguranca.hidden = false;
        acaoBloqueio.textContent = estadoBloqueio.bloqueado_por_mim ? 'Desbloquear usuário' : 'Bloquear usuário';
        avisoBloqueio.hidden = estadoBloqueio.pode_enviar;
        avisoBloqueio.textContent = estadoBloqueio.bloqueado_por_mim ? 'Você bloqueou este usuário.' : 'Não é possível enviar mensagens nesta conversa.';
        campoMensagem.disabled = !estadoBloqueio.pode_enviar;
        formMensagem.querySelector('button[type="submit"]').disabled = !estadoBloqueio.pode_enviar;
    } catch { menuSeguranca.hidden = true; }
    finally { consultandoBloqueio = false; }
}
acaoBloqueio.addEventListener('click', async () => {
    menuSeguranca.open = false;
    acaoBloqueio.disabled = true;
    try { if (await window.bloqueioPessoal.alterar(outroUsuarioId, estadoBloqueio?.bloqueado_por_mim)) await atualizarBloqueioChat(); }
    catch (erro) { avisar(erro.message); }
    finally { acaoBloqueio.disabled = false; menuSeguranca.querySelector('summary').focus(); }
});
document.addEventListener('click', e => { if (!menuSeguranca.contains(e.target)) menuSeguranca.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuSeguranca.open) { menuSeguranca.open = false; menuSeguranca.querySelector('summary').focus(); } });
document.getElementById('acaoDenunciaConversa').addEventListener('click', () => { menuSeguranca.open = false; dialogoConversa.showModal(); });
dialogoConversa.addEventListener('close', () => menuSeguranca.querySelector('summary').focus());
for (const id of ['fecharDenunciaConversa', 'cancelarDenunciaConversa']) document.getElementById(id).addEventListener('click', () => dialogoConversa.close());
document.getElementById('formDenunciaConversa').addEventListener('submit', async evento => {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const botao = formulario.querySelector('button[type="submit"]');
    const retorno = document.getElementById('retornoDenunciaConversa');
    botao.disabled = true; retorno.textContent = '';
    try {
        await requisicaoChat(`${API}/denuncias/conversa/${encodeURIComponent(conversaId)}`, {
            method:'POST', headers:{Authorization:'Bearer ' + tokenChat, 'Content-Type':'application/json'},
            body:JSON.stringify({tipo:document.getElementById('tipoConversa').value,motivo:document.getElementById('relatoConversa').value.trim()})
        });
        dialogoConversa.close(); formulario.reset(); avisar('Denúncia enviada. A equipe poderá analisar as informações enviadas.');
    } catch (erro) { retorno.textContent = erro.message; }
    finally { botao.disabled = false; }
});

const avaliacaoContainer =
    document.getElementById(
        "avaliacaoContainer"
    );

// Usa o tratamento compartilhado de erros e desconecta o socket se a API informar que o JWT deixou de ser válido.
async function requisicaoChat(url, opcoes = {}) {
    let resposta;

    try {
        resposta = await fetch(url, opcoes);
    } catch {
        throw new Error(
            "Não foi possível conectar ao servidor do Doe-se para acessar a conversa. Verifique sua conexão e tente novamente."
        );
    }

    let dados = {};

    try {
        dados = await resposta.json();
    } catch {}

    if (!resposta.ok) {
        if (window.tratarFalhaAutenticacaoDoeSe?.(dados.codigo)) {
            tokenChat = null;
            socketChat?.disconnect();
        }
        throw new Error(
            mensagemDeErroApi(
                resposta.status,
                dados.mensagem,
                url,
                opcoes.method
            )
        );
    }

    return dados;
}

if (!conversaId) {
    avisar(
        "Conversa não informada.", true
    );

    window.location.href =
        "conversas.html";
}


// acesso do usuário

if (!tokenChat) {
    avisar(
        "Faça login para acessar o chat.", true
    );

    window.location.href =
        "login.html";
}

// proteção de textos

function escaparTexto(
    texto
) {
    return String(
        texto || ""
    )
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );
}

// exibição das mensagens

function adicionarMensagem(mensagem) {
    const minhaMensagem = String(mensagem.remetente_id) === String(usuario.id);
    const balao = document.createElement('article');
    balao.className = minhaMensagem ? 'chat-balao chat-enviada' : 'chat-balao chat-recebida';
    balao.setAttribute('aria-label', minhaMensagem ? 'Você' : (mensagem.nome_remetente || 'Participante'));

    const texto = document.createElement('p');
    texto.textContent = mensagem.mensagem;
    balao.append(texto);

    const rodape = document.createElement('footer');
    rodape.className = 'chat-balao-meta';

    const data = mensagem.enviada_em && new Date(mensagem.enviada_em);
    if (data && !Number.isNaN(data.getTime())) {
        const horario = document.createElement('time');
        horario.dateTime = data.toISOString();
        horario.title = data.toLocaleString('pt-BR');
        horario.textContent = data.toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'});
        rodape.append(horario);
    }

    if (minhaMensagem) {
        const lida = Number(mensagem.lida) === 1;
        const leitura = document.createElement('span');
        leitura.className = lida ? 'chat-leitura chat-lida' : 'chat-leitura';
        leitura.textContent = lida ? '✓✓' : '✓';
        leitura.title = lida ? 'Lida' : 'Enviada';
        leitura.setAttribute('aria-label', leitura.title);
        rodape.append(leitura);
    } else {
        const denunciar = document.createElement('button');
        denunciar.type = 'button';
        denunciar.className = 'chat-denunciar';
        denunciar.title = 'Denunciar mensagem';
        denunciar.setAttribute('aria-label', denunciar.title);
        denunciar.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M5 22V3m0 1c4-4 9 4 14 0v11c-5 4-10-4-14 0"/></svg>';
        denunciar.addEventListener('click', () => abrirDenunciaMensagem(mensagem.id));
        rodape.append(denunciar);
    }
    balao.append(rodape);
    mensagensContainer.append(balao);
}

function preencherCabecalho(conversa) {
    if (Number(conversa.outro_usuario_id) !== outroUsuarioId) {
        outroUsuarioId = Number(conversa.outro_usuario_id);
        atualizarBloqueioChat();
    }
    const nomeUsuario = document.getElementById('chatNome');
    const outroUsuarioIdAtual = Number(conversa.outro_usuario_id);
    nomeUsuario.textContent = conversa.outro_usuario_nome || 'Conversa';
    if (Number.isSafeInteger(outroUsuarioIdAtual) && outroUsuarioIdAtual > 0) {
        nomeUsuario.href = 'perfil-publico.html?id=' + encodeURIComponent(outroUsuarioIdAtual);
        nomeUsuario.target = window.self !== window.top ? '_top' : '_self';
        nomeUsuario.title = 'Ver perfil de ' + (conversa.outro_usuario_nome || 'esta pessoa');
        nomeUsuario.setAttribute('aria-label', 'Abrir perfil público de ' + (conversa.outro_usuario_nome || 'esta pessoa'));
    } else {
        nomeUsuario.removeAttribute('href');
        nomeUsuario.removeAttribute('target');
        nomeUsuario.removeAttribute('title');
        nomeUsuario.setAttribute('aria-label', 'Perfil indisponível');
    }
    const item = document.getElementById('chatItem');
    if (conversa.item_id && conversa.item_titulo) {
        item.href = 'item.html?id=' + encodeURIComponent(conversa.item_id);
        item.target = window.self !== window.top ? '_top' : '_self';
        item.textContent = conversa.item_titulo;
        item.hidden = false;
    }

    atualizarAvatar(document.getElementById('chatAvatar'), conversa.outro_usuario_foto);
}

const denunciaMensagem = document.getElementById('denunciaMensagem');
const formDenunciaMensagem = document.getElementById('formDenunciaMensagem');
let mensagemDenunciada;

function abrirDenunciaMensagem(id) {
    if (denunciaMensagem.open || !prepararFormularioDenuncia(denunciaMensagem)) return;
    mensagemDenunciada = id;
    denunciaMensagem.showModal();
}

document.getElementById('fecharDenunciaMensagem').onclick = () => denunciaMensagem.close();
formDenunciaMensagem.addEventListener('submit', evento => enviarDenuncia(evento, 'mensagem', mensagemDenunciada));

// histórico do chat

let historicoRenderizado;
let ultimaLeitura = 0;
let atualizandoChat = false;

// O chat também roda no painel flutuante; uma aba ou iframe oculto não deve marcar mensagens como lidas.
function chatVisivel() {
    return !document.hidden && (!window.frameElement || window.frameElement.getClientRects().length > 0);
}

// Evita consultas sobrepostas. A assinatura do histórico impede reconstruir os balões quando a resposta não mudou.
async function atualizarChat() {
    if (!tokenChat || !conversaId || atualizandoChat || !chatVisivel()) return;
    atualizandoChat = true;
    try {
        const url = API + '/conversas/' + encodeURIComponent(conversaId) + '/mensagens';
        const headers = {Authorization:'Bearer ' + tokenChat};
        const mensagens = await requisicaoChat(url, {headers, cache:'no-store'});

        const assinatura = JSON.stringify(mensagens);
        if (assinatura !== historicoRenderizado) {
            const acompanhar = historicoRenderizado === undefined || historicoChat.scrollHeight - historicoChat.scrollTop - historicoChat.clientHeight < 80;
            mensagensContainer.replaceChildren();
            if (mensagens.length) mensagens.forEach(adicionarMensagem);
            else mensagensContainer.innerHTML = '<p class="chat-vazio"><strong>Comece a conversa</strong><span>Envie uma mensagem para combinar a doação.</span></p>';
            historicoRenderizado = assinatura;
            if (acompanhar) historicoChat.scrollTop = historicoChat.scrollHeight;
        }

        // Confirma leitura somente até o último ID exibido, preservando mensagens que possam chegar durante a requisição.
        const ateId = Number(mensagens.at(-1)?.id) || 0;
        if (chatVisivel() && ateId > ultimaLeitura) {
            await requisicaoChat(url + '/lidas', {
                method:'PUT', headers:{...headers, 'Content-Type':'application/json'}, body:JSON.stringify({ate_id:ateId})
            });
            ultimaLeitura = ateId;
        }
    } catch (erro) {
        if (historicoRenderizado === undefined) mensagensContainer.textContent = erro.message;
    } finally {
        atualizandoChat = false;
    }
}

// O histórico e as confirmações também são consultados quando o socket está indisponível.
if (typeof io === 'function' && tokenChat && conversaId) {
    socketChat = io(API, {auth:{token:tokenChat}});
    // Toda reconexão pede entrada novamente; o servidor verifica a participação antes de adicionar o socket à sala.
    socketChat.on('connect', () => socketChat.emit('entrar_conversa', conversaId));
    socketChat.on('nova_mensagem', atualizarChat);
    socketChat.on('mensagens_lidas', atualizarChat);
    socketChat.on('bloqueio_atualizado', atualizarBloqueioChat);
}
if (tokenChat && conversaId) {
    document.addEventListener('visibilitychange', atualizarChat);
    window.setInterval(atualizarChat, 5000);
    window.setInterval(atualizarBloqueioChat, 5000);
}

// envio de mensagens

formMensagem.addEventListener(
    "submit",
    async (evento) => {

        evento.preventDefault();

        const mensagem =
            campoMensagem.value.trim();

        if (!mensagem) {
            return;
        }

        try {

            await requisicaoChat(
                `${API}/conversas/${conversaId}/mensagens`,
                {
                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json",

                            Authorization:
                                `Bearer ${tokenChat}`
                        },

                        body: JSON.stringify({
                            mensagem
                        })
                }
            );

            campoMensagem.value =
                "";

            campoMensagem.focus();
            await atualizarChat();

        } catch (erro) {

            avisar(
                erro.message
            );
        }
    }
);


let estadoEntregaRenderizado;
let carregandoEntrega = false;

async function carregarAvaliacao() {
    if (carregandoEntrega || !tokenChat || !conversaId || !chatVisivel()) return;
    carregandoEntrega = true;
    try {
        const conversa = await requisicaoChat(API + '/conversas/' + encodeURIComponent(conversaId), {
            headers: {Authorization:'Bearer ' + tokenChat}, cache:'no-store'
        });
        const estado = JSON.stringify(conversa);
        if (estado === estadoEntregaRenderizado) return;
        preencherCabecalho(conversa);
        renderizarEntrega(conversa);
        estadoEntregaRenderizado = estado;
    } catch (erro) {
        console.error('Erro ao carregar entrega:', erro.message);
    } finally {
        carregandoEntrega = false;
    }
}

// Os dados atuais da conversa definem as ações de cada participante e liberam a avaliação após confirmar o recebimento.
function renderizarEntrega(conversa) {
    const doador = Number(usuario.id) === Number(conversa.doador_id);
    const nome = escaparTexto(conversa.outro_usuario_nome || 'participante');
    let titulo;
    let texto;
    let botoes = '';

    if (conversa.entrega_confirmada_em) {
        titulo = 'Entrega confirmada';
        texto = doador ? nome + ' confirmou que recebeu o item.' : 'Você confirmou o recebimento deste item.';
    } else if (Number(conversa.entrega_em_outra_conversa)) {
        titulo = 'Entrega em outra conversa';
        texto = 'Esta conversa não está vinculada à entrega deste item.';
    } else if (conversa.entrega_solicitada_em) {
        titulo = 'Aguardando confirmação de recebimento';
        texto = doador ? nome + ' precisa confirmar que recebeu o item.' : 'Confirme somente depois de receber o item.';
        botoes = doador
            ? '<button class="btn secondary" type="button" data-entrega="cancelar">Cancelar registro</button>'
            : '<button class="btn" type="button" data-entrega="confirmar">Confirmar que recebi</button>';
    } else if (doador && conversa.item_status !== 'Cancelado') {
        titulo = 'Entrega da doação';
        texto = 'Registre a entrega após entregar o item a ' + nome + '.';
        botoes = '<button class="btn secondary" type="button" data-entrega="registrar">Registrar entrega</button>';
    } else {
        avaliacaoContainer.hidden = true;
        avaliacaoContainer.replaceChildren();
        return;
    }

    const podeAvaliar = conversa.entrega_confirmada_em && !Number(conversa.usuario_ja_avaliou);
    avaliacaoContainer.hidden = false;
    avaliacaoContainer.innerHTML = `
        <div class="entrega-cabecalho">
            <div><h2>${titulo}</h2><p>${texto}</p></div>
            ${botoes}
        </div>
        <p id="retornoEntrega" role="status"></p>
        ${podeAvaliar ? `
            <form id="formAvaliacao">
                <h3>Avaliar ${nome}</h3>
                <fieldset class="avaliacao-estrelas">
                    <legend>Como foi sua experiência?</legend>
                    <div class="avaliacao-opcoes">
                        ${[1,2,3,4,5].map(nota => `<label><input type="radio" name="nota" value="${nota}" aria-label="${nota} ${nota === 1 ? 'estrela' : 'estrelas'}" required><span aria-hidden="true">★</span></label>`).join('')}
                    </div>
                </fieldset>
                <label for="comentarioAvaliacao">Comentário <span>(opcional)</span></label>
                <textarea id="comentarioAvaliacao" rows="3" maxlength="500" placeholder="Conte como foi a combinação e a retirada."></textarea>
                <button class="btn" type="submit">Enviar avaliação</button>
            </form>` : ''}`;
    avaliacaoContainer.querySelector('[data-entrega]')?.addEventListener('click', atualizarEntrega);
    document.getElementById('formAvaliacao')?.addEventListener('submit', enviarAvaliacao);
}

async function atualizarEntrega(evento) {
    const botao = evento.currentTarget;
    botao.disabled = true;
    const retorno = document.getElementById('retornoEntrega');
    retorno.textContent = '';
    try {
        await requisicaoChat(API + '/conversas/' + encodeURIComponent(conversaId) + '/entrega', {
            method:'PUT',
            headers:{Authorization:'Bearer ' + tokenChat, 'Content-Type':'application/json'},
            body:JSON.stringify({acao:botao.dataset.entrega})
        });
        await carregarAvaliacao();
    } catch (erro) {
        retorno.textContent = erro.message;
    } finally {
        botao.disabled = false;
    }
}

async function enviarAvaliacao(evento) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const botao = form.querySelector('button[type="submit"]');
    const nota = Number(new FormData(form).get('nota'));
    const comentario = form.querySelector('#comentarioAvaliacao').value.trim();
    const retorno = document.getElementById('retornoEntrega');
    botao.disabled = true;
    retorno.textContent = '';
    try {
        await requisicaoChat(API + '/avaliacoes', {
            method:'POST',
            headers:{Authorization:'Bearer ' + tokenChat, 'Content-Type':'application/json'},
            body:JSON.stringify({conversa_id:Number(conversaId), nota, comentario})
        });
        form.remove();
        await carregarAvaliacao();
        document.getElementById('retornoEntrega').textContent = 'Avaliação enviada.';
    } catch (erro) {
        retorno.textContent = erro.message;
        botao.disabled = false;
    }
}

if (tokenChat && conversaId) {
    window.setInterval(carregarAvaliacao, 10000);
    document.addEventListener('visibilitychange', carregarAvaliacao);
}

async function iniciarChat() {

    await atualizarChat();

    await carregarAvaliacao();
}

iniciarChat();
