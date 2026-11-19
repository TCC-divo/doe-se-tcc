const API = window.DOE_SE_API || "http://localhost:3000";

// O aviso persistido é consumido no próximo DOMContentLoaded, permitindo mostrar o retorno após um redirecionamento.
function avisar(mensagem, persistir = false) {
    if (persistir) { sessionStorage.setItem('doese_aviso', String(mensagem)); return; }
    const caixa = document.createElement('div');
    caixa.className = 'doese-toast';
    caixa.setAttribute('role', 'status');
    caixa.textContent = String(mensagem);
    document.body.append(caixa);
    setTimeout(() => caixa.remove(), 5000);
}

// A Promise permite aguardar a escolha no diálogo antes de continuar uma ação de exclusão ou alteração.
function confirmarAcao(mensagem) {
    return new Promise(resolve => {
        const dialogo = document.createElement('dialog');
        dialogo.className = 'doese-confirmacao';
        dialogo.setAttribute('aria-labelledby', 'doese-confirmacao-titulo');
        dialogo.innerHTML = '<h2 id="doese-confirmacao-titulo">Confirmar ação</h2><p></p><div><button type="button" class="btn secondary" data-cancelar>Cancelar</button><button type="button" class="btn" data-confirmar>Confirmar</button></div>';
        dialogo.querySelector('p').textContent = String(mensagem);
        document.body.append(dialogo);
        const finalizar = resposta => { dialogo.close(); dialogo.remove(); resolve(resposta); };
        dialogo.querySelector('[data-cancelar]').onclick = () => finalizar(false);
        dialogo.querySelector('[data-confirmar]').onclick = () => finalizar(true);
        dialogo.addEventListener('cancel', evento => { evento.preventDefault(); finalizar(false); });
        dialogo.showModal();
        dialogo.querySelector('[data-cancelar]').focus();
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const mensagem = sessionStorage.getItem('doese_aviso');
    if (mensagem) { sessionStorage.removeItem('doese_aviso'); avisar(mensagem); }
});

document.addEventListener('DOMContentLoaded', () => {
    if (window.self !== window.top || document.body.classList.contains('home-page')) return;
    const principal = document.querySelector('main');
    if (!principal) return;
    // O anúncio cria o caminho dinamicamente depois do carregamento da API.
    // No catálogo e suporte, ele já está presente no HTML.
    const paginaAtual = location.pathname.split('/').pop();
    if (paginaAtual === 'item.html' || principal.querySelector('.page-breadcrumb, .item-breadcrumb, nav[aria-label^="Caminho"]')) return;
    if (paginaAtual === 'login.html') {
        const retorno = new URLSearchParams(location.search).get('retorno');
        let origemProtegida = false;
        try {
            const origem = new URL(document.referrer);
            const protegidas = ['cadastrar-item.html', 'editar-item.html', 'perfil.html', 'configuracoes.html', 'conversas.html', 'chat.html', 'solicitacoes.html', 'minhas-solicitacoes.html', 'admin.html'];
            origemProtegida = origem.origin === location.origin && protegidas.includes(origem.pathname.split('/').pop());
        } catch {}
        if (retorno || origemProtegida) return;
    }
    const nomes = {
        'index.html': 'início', 'itens.html': 'todos os itens', 'item.html': 'anúncio',
        'busca.html': 'pesquisa', 'login.html': 'entrar', 'cadastrar.html': 'cadastro',
        'perfil.html': 'minha conta', 'perfil-publico.html': 'perfil',
        'configuracoes.html': 'configurações', 'cadastrar-item.html': 'publicar item',
        'editar-item.html': 'editar item', 'item-publicado.html': 'item publicado',
        'conversas.html': 'conversas', 'chat.html': 'conversa',
        'solicitacoes.html': 'solicitações recebidas', 'minhas-solicitacoes.html': 'minhas solicitações',
        'faq.html': 'suporte', 'sobre-nos.html': 'sobre o Doe-se',
        'privacidade.html': 'privacidade', 'cookies.html': 'cookies',
        'recuperar-senha.html': 'recuperar senha', 'confirmar-email.html': 'confirmar e-mail',
        'admin.html': 'administração'
    };
    // Cada tela retorna à sua seção, independentemente da navegação recente.
    const destinos = {
        'cadastrar-item.html': 'perfil.html', 'configuracoes.html': 'perfil.html',
        'editar-item.html': 'perfil.html', 'item-publicado.html': 'perfil.html',
        'conversas.html': 'perfil.html', 'chat.html': 'conversas.html',
        'solicitacoes.html': 'perfil.html', 'minhas-solicitacoes.html': 'perfil.html',
        'cadastrar.html': 'login.html', 'recuperar-senha.html': 'login.html',
        'confirmar-email.html': 'login.html'
    };
    const destino = destinos[paginaAtual] || 'index.html';
    const nome = nomes[destino.split('?')[0]] || 'início';
    const link = document.createElement('a');
    link.className = 'doese-voltar';
    link.href = destino;
    link.textContent = `← Voltar para ${nome}`;
    principal.prepend(link);
});

if (window.self !== window.top) {
    document.body.classList.add('embedded-page');
}

// A sessão não permanece gravada no disco depois que a aba é fechada.
// O token ainda é Bearer, portanto o back-end continua sendo a autoridade.
const TOKEN_JWT_COMPACTO = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const CODIGOS_SESSAO_INVALIDA = new Set([
    'TOKEN_FORMATO_INVALIDO',
    'TOKEN_MALFORMADO',
    'TOKEN_EXPIRADO',
    'TOKEN_INVALIDO',
    'TOKEN_REVOGADO'
]);

const token = () => {
    const armazenado = sessionStorage.getItem('token');
    if (armazenado === null) return null;

    const valor = armazenado.trim();
    if (valor.length > 8192 || !TOKEN_JWT_COMPACTO.test(valor)) {
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('usuario');
        return null;
    }

    return valor;
};

window.getDoeSeToken = token;

function tratarSessaoInvalida(codigo) {
    if (!CODIGOS_SESSAO_INVALIDA.has(codigo)) return false;

    const haviaSessao = Boolean(sessionStorage.getItem('token'));
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('usuario');

    if (haviaSessao && !window.__doeseAvisoSessaoInvalida) {
        window.__doeseAvisoSessaoInvalida = true;
        avisar('Sua sessão expirou ou deixou de ser válida. Entre novamente para continuar.');
    }
    return true;
}

window.tratarFalhaAutenticacaoDoeSe = tratarSessaoInvalida;

// Em envios com FormData, passe false: o navegador precisa montar o Content-Type com o separador do multipart.
function authHeaders(json = true) {
    const h = {};

    if (json) {
        h['Content-Type'] = 'application/json';
    }

    const sessao = token();
    if (sessao) h.Authorization = `Bearer ${sessao}`;

    return h;
}

// Centraliza leitura do JSON e erros HTTP. Cada chamada informa seus headers, inclusive quando precisa enviar o JWT.
async function api(path, opt = {}) {
    let r;

    try {
        r = await fetch(API + path, opt);
    } catch {
        const erro = new Error(
            "Não foi possível conectar ao servidor do Doe-se. Verifique sua conexão e tente novamente."
        );
        erro.codigo = "SERVIDOR_INDISPONIVEL";
        throw erro;
    }

    let d = {};

    try {
        d = await r.json();
    } catch {}

    if (!r.ok) {
        tratarSessaoInvalida(d.codigo);
        const erro = new Error(
            mensagemDeErroApi(r.status, d.mensagem, path, opt.method)
        );
        erro.status = r.status;
        erro.codigo = d.codigo;
        throw erro;
    }

    return d;
}

// Mantém mensagens úteis e seguras em todas as páginas que usam a API.
// A API continua registrando detalhes técnicos apenas no servidor.
function mensagemDeErroApi(status, mensagem, caminho = '', metodo = 'GET') {
    const texto = String(mensagem || "").trim();

    if (texto && !/^erro (ao|na|interno)/i.test(texto) &&
        !/^não foi possível (salvar|atualizar|remover|limpar)\.?$/i.test(texto)) {
        return texto;
    }

    // Mensagens conhecidas da API descrevem a operação, sem expor detalhes técnicos.
    if (/^erro ao [\p{L}\s]+\.$/iu.test(texto)) {
        return texto.replace(/^erro ao /i, 'Não foi possível ') + ' Tente novamente.';
    }

    const rota = String(caminho).split('?')[0];
    const verbo = String(metodo || 'GET').toUpperCase();
    const operacoes = [
        [/\/usuarios\/login$/, 'POST', 'entrar na sua conta'],
        [/\/usuarios\/cadastro$/, 'POST', 'criar sua conta'],
        [/\/enderecos(?:\/\d+)?$/, 'POST', 'salvar o endereço'],
        [/\/enderecos(?:\/\d+)?(?:\/padrao)?$/, 'PUT', 'atualizar o endereço'],
        [/\/enderecos(?:\/\d+)?$/, 'DELETE', 'remover o endereço'],
        [/\/notificacoes/, 'DELETE', 'limpar as notificações'],
        [/\/mensagens/, 'POST', 'enviar a mensagem'],
        [/\/mensagens/, 'GET', 'carregar as mensagens'],
        [/\/conversas/, 'GET', 'carregar as conversas'],
        [/\/conversas\/\d+\/entrega$/, 'PUT', 'atualizar a entrega'],
        [/\/avaliacoes/, 'POST', 'enviar a avaliação'],
        [/\/solicitacoes/, 'GET', 'carregar as solicitações'],
        [/\/solicitacoes/, 'POST', 'enviar a solicitação'],
        [/\/denuncias/, 'POST', 'enviar a denúncia'],
        [/\/suporte$/, 'POST', 'enviar a mensagem ao suporte'],
        [/\/usuarios\/perfil$/, 'GET', 'carregar seu perfil'],
        [/\/itens\/categorias/, 'GET', 'carregar as categorias'],
        [/\/itens$/, 'GET', 'carregar as doações'],
        [/\/itens\/\d+$/, 'GET', 'carregar esta doação'],
        [/\/itens$/, 'POST', 'publicar a doação'],
        [/\/itens\/\d+$/, 'PUT', 'atualizar a doação'],
        [/\/itens\/\d+$/, 'DELETE', 'excluir a doação']
    ];
    const operacao = operacoes.find(([padrao, acao]) => padrao.test(rota) && acao === verbo);

    const acoes = {
        400: "Confira as informações preenchidas e tente novamente.",
        401: /\/usuarios\/login$/.test(rota) ? "Confira seu e-mail ou nome de usuário e sua senha." : "Sua sessão expirou. Entre novamente para continuar.",
        403: "Você não tem permissão para realizar esta ação.",
        404: "O conteúdo solicitado não está disponível.",
        409: "Esta ação não pode ser concluída no estado atual.",
        413: "O arquivo enviado é maior do que o permitido.",
        429: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
        500: operacao ? `Não foi possível ${operacao[2]} agora. Tente novamente em instantes.` : "Não foi possível concluir esta ação agora. Tente novamente em alguns instantes.",
        503: operacao ? `Não foi possível ${operacao[2]} agora. O serviço está temporariamente indisponível.` : "Este serviço está temporariamente indisponível. Tente novamente em alguns instantes."
    };

    return acoes[status] ||
        (operacao ? `Não foi possível ${operacao[2]} agora. Tente novamente em instantes.` : "Não foi possível concluir esta ação agora. Tente novamente em alguns instantes.");
}

// Use nos textos inseridos em templates HTML para que conteúdo recebido da API não seja interpretado como marcação.
function esc(s = '') {
    return String(s).replace(
        /[&<>'"]/g,
        c => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[c])
    );
}

function mostrarAvisoNotificacao(
    quantidade
) {
    let aviso = document.getElementById(
        'avisoNotificacao'
    );

    if (!aviso) {
        aviso = document.createElement('button');
        aviso.id = 'avisoNotificacao';
        aviso.type = 'button';
        aviso.className = 'aviso-notificacao';

        aviso.addEventListener(
            'click',
            () => {
                document
                    .getElementById('botaoNotificacoes')
                    ?.click();
            }
        );

        document.body.appendChild(aviso);
    }

    aviso.textContent =
        quantidade === 1
            ? 'Você recebeu uma nova notificação.'
            : `Você recebeu ${quantidade} novas notificações.`;

    aviso.hidden = false;

    clearTimeout(window.tempoAvisoNotificacao);

    window.tempoAvisoNotificacao = setTimeout(
        () => {
            aviso.hidden = true;
        },
        6000
    );
}

function urlLogin(retorno) {
    return 'login.html?retorno=' + encodeURIComponent(retorno);
}

function requireLogin() {
    if (!token()) {
        avisar('Faça login para continuar.', true);
        location.href = 'login.html';
        return false;
    }

    return true;
}

// Consultas automáticas usam somentePermissaoConcedida para não abrir o pedido de localização; a escolha explícita pode solicitá-la.
function obterLocalizacaoAproximada(opcoes = {}) {
    if (opcoes.somentePermissaoConcedida) {
        if (!navigator.permissions?.query) {
            return Promise.resolve(null);
        }

        return navigator.permissions
            .query({ name: 'geolocation' })
            .then(permissao => permissao.state === 'granted'
                ? obterLocalizacaoAproximada()
                : null
            )
            .catch(() => null);
    }

    if (!navigator.geolocation) {
        return Promise.reject(
            new Error(
                'Seu navegador não oferece localização.'
            )
        );
    }

    return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
            posicao => {
                resolve({
                    latitude: Math.round(
                        posicao.coords.latitude * 100
                    ) / 100,
                    longitude: Math.round(
                        posicao.coords.longitude * 100
                    ) / 100
                });
            },
            () => {
                reject(
                    new Error(
                        'Não foi possível obter sua localização. Verifique a permissão do navegador.'
                    )
                );
            },
            {
                enableHighAccuracy: false,
                timeout: 10000,
                maximumAge: 300000
            }
        );
    });
}

function logout() {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('usuario');
    location.href = 'index.html';
}

function carregarIcones() {
    if (!document.querySelector('script[data-ionicons]')) {
        const s = document.createElement('script');

        s.type = 'module';
        s.src =
            'https://unpkg.com/ionicons@7.1.0/dist/ionicons/ionicons.esm.js';

        s.dataset.ionicons = 'true';

        document.head.appendChild(s);
    }
}

function iconeNavegacao(nome) {
    const desenhos = {
        bandeira: '<path d="M5 22V3m0 1c4-4 9 4 14 0v11c-5 4-10-4-14 0"/>',
        categorias: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
        busca: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
        doar: '<path d="M12 5v14M5 12h14"/>',
        pedidos: '<path d="M8 4h8l3 3v13H5V4h3Zm0 6h8m-8 4h8m-8 4h5"/>',
        sino: '<path d="M18 9a6 6 0 0 0-12 0c0 6-2 6-2 8h16c0-2-2-2-2-8Zm-8 11a2 2 0 0 0 4 0"/>',
        menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
        fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
        conta: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2Z"/>',
        seta: '<path d="m6 9 6 6 6-6"/>'
    };
    return '<svg class="topbar-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + desenhos[nome] + '</svg>';
}

let controladorMenuAcesso;

function renderNav() {
    carregarIcones();
    const el = document.getElementById('nav');
    if (!el || window.self !== window.top) return;

    // Cancela os eventos globais do menu de acesso anterior quando a navegação é renderizada novamente.
    controladorMenuAcesso?.abort();
    controladorMenuAcesso = new AbortController();
    const autenticado = Boolean(token());
    el.innerHTML = `
        <header class="doese-topbar">
            <nav class="doese-topbar-interna" aria-label="Navegação principal">
                <a class="doese-topbar-logo" href="index.html" aria-label="Doe-se, página inicial">
                    <img src="uploads/logo-doese-com-slogan-transparente.png" alt="Doe-se. De mão em mão.">
                </a>

                <form class="doese-topbar-busca" id="navSearchForm" role="search" action="itens.html">
                    <input type="search" id="navSearchInput" name="nome" placeholder="Pesquisar itens" aria-label="Pesquisar itens para doação" autocomplete="off">
                    <button type="submit" aria-label="Pesquisar">${iconeNavegacao('busca')}</button>
                </form>

                <button class="categorias-trigger topbar-categorias" type="button" aria-haspopup="dialog" aria-controls="categoriasDialog" aria-expanded="false">
                    ${iconeNavegacao('categorias')} Explorar itens <span class="topbar-caret">${iconeNavegacao('seta')}</span>
                </button>

                <div class="doese-topbar-acoes">
                    <a class="topbar-publicar" href="${autenticado ? 'cadastrar-item.html' : urlLogin('cadastrar-item.html')}">
                        ${iconeNavegacao('doar')} <span>Doar</span>
                    </a>
                    ${autenticado ? `
                        <div class="notificacoes">
                            <button class="notificacoes-botao topbar-atalho" id="botaoNotificacoes" type="button" aria-label="Abrir notificações" aria-expanded="false" aria-controls="painelNotificacoes">
                                ${iconeNavegacao('sino')} <span class="t-badge" data-open="false" hidden><span class="notificacoes-contador t-badge-dot" id="contadorNotificacoes">0</span></span>
                            </button>
                            <div class="painel-notificacoes" id="painelNotificacoes" hidden>
                                <p class="notificacoes-vazio">Carregando notificações...</p>
                            </div>
                        </div>` : `
                        <div class="topbar-acesso">
                            <button class="topbar-atalho topbar-acesso-botao" type="button" aria-label="Acessar conta" aria-expanded="false" aria-controls="menuAcesso">
                                ${iconeNavegacao('conta')}
                            </button>
                            <div id="menuAcesso" class="topbar-menu-links topbar-acesso-links" inert>
                                <div class="topbar-acesso-cabecalho">
                                    <span class="topbar-acesso-icone">${iconeNavegacao('conta')}</span>
                                    <div><strong>Sua conta no Doe-se</strong><span>Entre ou comece a participar</span></div>
                                </div>
                                <a class="topbar-acesso-entrar" href="login.html">Entrar</a>
                                <a class="topbar-acesso-cadastro" href="cadastrar.html">Criar conta</a>
                            </div>
                        </div>`}
                    <details class="topbar-menu">
                        <summary class="topbar-atalho" aria-label="${autenticado ? 'Menu da minha conta' : 'Abrir menu'}">
                            <span class="t-icon-swap menu-icon-swap" aria-hidden="true"><span class="t-icon menu-icon-fechado">${iconeNavegacao('menu')}</span><span class="t-icon menu-icon-aberto">${iconeNavegacao('fechar')}</span></span>
                        </summary>
                        <div class="topbar-menu-links">
                            ${autenticado ? `
                                <p>SUA CONTA</p>
                                <a href="perfil.html">Meu perfil</a>
                                <a href="conversas.html" id="linkConversas">Conversas</a>
                                <a href="minhas-solicitacoes.html">Solicitações</a>
                                <a href="configuracoes.html">Configurações</a>
                                <span id="linkAdministracao"></span>
                                <hr>
                            ` : ''}
                            <a href="index.html">Início</a>
                            <a href="itens.html">Todos os itens</a>
                            <a href="sobre-nos.html">Sobre o Doe-se</a>
                            <a href="faq.html">Suporte e dúvidas</a>
                        </div>
                    </details>
                </div>
            </nav>
        </header>`;

    renderMenuCategorias(el.querySelector('.categorias-trigger'));
    const formulario = el.querySelector('#navSearchForm');
    formulario.addEventListener('submit', evento => {
        evento.preventDefault();
        const termo = formulario.elements.nome.value.trim();
        location.href = termo ? 'itens.html?nome=' + encodeURIComponent(termo) : 'itens.html';
    });

    const menu = el.querySelector('.topbar-menu');
    const resumoMenu = menu.querySelector('summary');
    let menuPorHover = false;
    let ignorarHoverMenu = false;
    resumoMenu.addEventListener('click', evento => {
        evento.preventDefault();
        if (menu.open && menuPorHover) {
            menuPorHover = false;
            return;
        }
        menu.open = !menu.open;
        menuPorHover = false;
        ignorarHoverMenu = !menu.open;
    });
    menu.addEventListener('pointerenter', evento => {
        if (evento.pointerType !== 'mouse' || !matchMedia('(hover: hover)').matches || ignorarHoverMenu || menu.open) return;
        menu.open = true;
        menuPorHover = true;
    });
    menu.addEventListener('pointerleave', evento => {
        if (evento.pointerType !== 'mouse') return;
        ignorarHoverMenu = false;
        if (menuPorHover && !menu.contains(document.activeElement)) menu.open = false;
        menuPorHover = false;
    });
    menu.addEventListener('focusout', evento => {
        if (menuPorHover && !menu.contains(evento.relatedTarget) && !menu.matches(':hover')) {
            menu.open = false;
            menuPorHover = false;
        }
    });
    menu.addEventListener('toggle', () => {
        menu.querySelector('summary').setAttribute('aria-label', menu.open ? 'Fechar menu' : (autenticado ? 'Menu da minha conta' : 'Abrir menu'));
    });
    document.addEventListener('click', evento => {
        if (!menu.contains(evento.target)) { menu.open = false; menuPorHover = false; }
    });
    document.addEventListener('keydown', evento => {
        if (evento.key !== 'Escape' || !menu.open) return;
        menu.open = false;
        menuPorHover = false;
        ignorarHoverMenu = true;
        if (menu.contains(document.activeElement)) resumoMenu.focus();
    });

    const acesso = el.querySelector('.topbar-acesso');
    if (acesso) {
        const botao = acesso.querySelector('button');
        const painel = acesso.querySelector('#menuAcesso');
        let ignorarHover = false;
        let abertoPorHover = false;

        // Mantém o estado visual, o aria-expanded e o acesso por teclado de acordo com a abertura do painel.
        function definirAcesso(aberto) {
            botao.setAttribute('aria-expanded', String(aberto));
            painel.inert = !aberto;
            acesso.classList.toggle('aberto', aberto);
        }

        botao.addEventListener('click', () => {
            const aberto = botao.getAttribute('aria-expanded') === 'true';
            const fechar = aberto && !abertoPorHover;
            definirAcesso(!fechar);
            abertoPorHover = false;
            ignorarHover = fechar;
        });
        acesso.addEventListener('pointerenter', evento => {
            if (evento.pointerType === 'mouse' && !ignorarHover && botao.getAttribute('aria-expanded') !== 'true') {
                definirAcesso(true);
                abertoPorHover = true;
            }
        });
        acesso.addEventListener('pointerleave', evento => {
            if (evento.pointerType !== 'mouse') return;
            ignorarHover = false;
            if (abertoPorHover && !acesso.contains(document.activeElement)) definirAcesso(false);
            abertoPorHover = false;
        });
        acesso.addEventListener('focusout', evento => {
            if (!acesso.contains(evento.relatedTarget) && !acesso.matches(':hover')) definirAcesso(false);
        });
        document.addEventListener('keydown', evento => {
            if (evento.key !== 'Escape' || botao.getAttribute('aria-expanded') !== 'true') return;
            evento.preventDefault();
            definirAcesso(false);
            ignorarHover = true;
            if (acesso.contains(document.activeElement)) botao.focus();
        }, { signal: controladorMenuAcesso.signal });
        painel.addEventListener('click', evento => {
            if (evento.target.closest('a')) definirAcesso(false);
        });
        document.addEventListener('click', evento => {
            if (!acesso.contains(evento.target)) definirAcesso(false);
        }, { signal: controladorMenuAcesso.signal });
    }

    if (autenticado) {
        carregarFotoCabecalho();
        configurarNotificacoes();
        configurarAcessoAdministrativo();
        if (document.body.classList.contains('chat-page')) configurarIndicadorConversas();
        else configurarChatFlutuante();
    }

    renderFooter();
}

// Navegação compartilhada: categorias em painel lateral.
async function renderMenuCategorias(trigger) {
    document.getElementById('categoriasDialog')?.remove();
    const painel = document.createElement('dialog');
    painel.id = 'categoriasDialog';
    painel.className = 'categorias-dialog';
    painel.setAttribute('aria-labelledby', 'categoriasTitulo');
    painel.innerHTML = '<header class="categorias-header"><div><small>ENCONTRE SUA PRÓXIMA DOAÇÃO</small><h2 id="categoriasTitulo">Categorias</h2></div><button type="button" class="categorias-fechar" aria-label="Fechar categorias">×</button></header><div class="categorias-conteudo" aria-live="polite"><p>Carregando categorias...</p></div><a class="categorias-todos" href="itens.html">Ver todas as doações →</a>';
    document.body.appendChild(painel);
    trigger.addEventListener('click', () => {
        painel.showModal();
        document.body.classList.add('categorias-abertas');
        trigger.setAttribute('aria-expanded', 'true');
    });
    painel.querySelector('.categorias-fechar').onclick = () => painel.close();
    painel.addEventListener('click', evento => { if (evento.target === painel) {
        const r = painel.getBoundingClientRect();
        if (evento.clientX < r.left || evento.clientX > r.right || evento.clientY < r.top || evento.clientY > r.bottom) painel.close();
    }});
    painel.addEventListener('close', () => {
        document.body.classList.remove('categorias-abertas');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.focus();
    });
    const conteudo = painel.querySelector('.categorias-conteudo');
    async function carregar() {
        try {
            const categorias = await api('/itens/categorias');
            const principais = categorias.filter(c => !c.categoria_pai_id);
            principais.sort((a,b) => (a.nome === 'Outros') - (b.nome === 'Outros') || a.nome.localeCompare(b.nome, 'pt-BR'));
            conteudo.innerHTML = principais.map(c => {
                const filhas = categorias.filter(sub => String(sub.categoria_pai_id) === String(c.id));
                const link = id => 'itens.html?categoria=' + encodeURIComponent(id);
                return '<details class="categorias-grupo"><summary>' + esc(c.nome) + '<span aria-hidden="true">›</span></summary><div class="categorias-sub"><a class="categorias-ver-tudo" href="' + link(c.id) + '">Ver tudo em ' + esc(c.nome) + '</a>' + filhas.map(sub => '<a href="' + link(sub.id) + '">' + esc(sub.nome) + '</a>').join('') + '</div></details>';
            }).join('') || '<p>Nenhuma categoria disponível.</p>';
        } catch {
            conteudo.innerHTML = '<p>Não foi possível carregar as categorias.</p><button type="button" class="categorias-retry">Tentar novamente</button>';
            conteudo.querySelector('button').onclick = carregar;
        }
    }
    carregar();
}

function atualizarAvatar(container, foto, classe = '') {
    if (!container) return;
    const arquivo = typeof foto === 'string' ? foto.trim() : '';
    if (container.dataset.foto === arquivo) return;
    container.dataset.foto = arquivo;
    if (!arquivo) {
        container.innerHTML = iconeNavegacao('conta');
        return;
    }

    const imagem = document.createElement('img');
    imagem.className = classe;
    imagem.alt = '';
    // Só aplica a imagem se ela ainda for a foto solicitada, evitando que uma carga antiga sobrescreva a mais recente.
    imagem.addEventListener('load', () => {
        if (container.dataset.foto === arquivo) container.replaceChildren(imagem);
    });
    imagem.addEventListener('error', () => {
        if (container.dataset.foto !== arquivo) return;
        delete container.dataset.foto;
        container.innerHTML = iconeNavegacao('conta');
    });
    imagem.src = API + '/uploads/' + encodeURIComponent(arquivo);
}

async function carregarFotoCabecalho() {
    const avatar = document.querySelector('.doese-topbar .profile-link');
    const sessao = token();
    if (!avatar || !sessao) return;
    let salvo = {};
    try { salvo = JSON.parse(sessionStorage.getItem('usuario') || '{}') || {}; } catch {}
    atualizarAvatar(avatar, salvo.foto_perfil, 'nav-avatar');
    try {
        const perfil = await api('/usuarios/perfil', {headers:authHeaders(false)});
        if (token() !== sessao) return;
        atualizarAvatar(avatar, perfil.foto_perfil, 'nav-avatar');
        const atual = JSON.parse(sessionStorage.getItem('usuario') || '{}');
        if (atual?.id != null && String(atual.id) === String(perfil.id)) {
            sessionStorage.setItem('usuario', JSON.stringify({...atual, foto_perfil:perfil.foto_perfil || null}));
        }
    } catch { /* Mantém o ícone ou a foto em cache quando a API estiver indisponível. */ }
}

function renderFooter() {
    if (document.body.classList.contains('chat-page') || document.querySelector('.site-footer')) return;

    const rodape = document.createElement('footer');
    rodape.className = 'site-footer';
    rodape.innerHTML = `
        <div class="site-footer-inner">
            <div class="footer-brand">
                <img src="uploads/logo-doese-com-slogan-transparente.png" alt="Doe-se. De mão em mão.">
                <p>Uma plataforma para aproximar pessoas por meio da doação e do reaproveitamento de itens.</p>
            </div>
            <div><h2>Explore</h2><a href="index.html">Início</a><a href="itens.html">Todos os itens</a><a href="sobre-nos.html">Sobre o Doe-se</a><a href="index.html#como-funciona">Como funciona</a></div>
            <div><h2>Sua conta</h2><a href="perfil.html">Meu perfil</a><a href="cadastrar-item.html">Publicar item</a><a href="minhas-solicitacoes.html">Minhas solicitações</a><a href="conversas.html">Conversas</a></div>
            <div><h2>Precisa de ajuda?</h2><a href="faq.html">Suporte e dúvidas</a><a href="faq.html#contatarSuporte">Fale com o suporte</a><a href="mailto:doe.se.contato@gmail.com">doe.se.contato@gmail.com</a><a href="privacidade.html">Privacidade e LGPD</a><a href="cookies.html">Cookies e armazenamento</a></div>
        </div>
        <div class="footer-final">
            <p>© ${new Date().getFullYear()} Doe-se · De mão em mão.</p>
            <div class="footer-legal"><a href="privacidade.html">Privacidade e LGPD</a><a href="cookies.html">Cookies e armazenamento</a></div>
        </div>
    `;
    document.body.appendChild(rodape);
}

// O painel reutiliza conversas.html e chat.html dentro de um iframe; as páginas embutidas omitem a navegação externa.
function configurarChatFlutuante() {
    if (document.getElementById('chatFab')) return;

    const widget = document.createElement('div');
    widget.className = 'chat-widget';
    widget.innerHTML = `
        <button id="chatFab" class="chat-fab" type="button" aria-label="Abrir conversas" aria-expanded="false">
            <ion-icon name="chatbubbles-outline"></ion-icon>
            <span id="chatUnreadBadge" class="chat-unread-badge" hidden>0</span>
        </button>
        <aside id="chatDrawer" class="chat-drawer" aria-label="Conversas" hidden>
            <div class="chat-drawer-header">
                <button id="chatDrawerBack" type="button" aria-label="Voltar à lista de conversas" hidden><ion-icon name="arrow-back-outline"></ion-icon></button>
                <strong id="chatDrawerTitle">Conversas</strong>
                <a id="chatDrawerExpand" href="conversas.html" title="Expandir em página inteira" aria-label="Expandir conversas em página inteira"><ion-icon name="expand-outline"></ion-icon></a>
                <button id="chatDrawerClose" type="button" aria-label="Fechar conversas"><ion-icon name="close-outline"></ion-icon></button>
            </div>
            <iframe id="chatDrawerFrame" title="Minhas conversas" src="conversas.html"></iframe>
        </aside>
    `;
    document.body.appendChild(widget);

    const fab = document.getElementById('chatFab');
    const drawer = document.getElementById('chatDrawer');
    const frame = document.getElementById('chatDrawerFrame');
    const expandir = document.getElementById('chatDrawerExpand');
    const voltar = document.getElementById('chatDrawerBack');
    const titulo = document.getElementById('chatDrawerTitle');

    function abrirOuFechar(aberto) {
        drawer.hidden = !aberto;
        fab.setAttribute('aria-expanded', String(aberto));
        if (aberto) configurarIndicadorConversas();
    }

    fab.addEventListener('click', () => abrirOuFechar(drawer.hidden));
    document.getElementById('chatDrawerClose').addEventListener('click', () => abrirOuFechar(false));
    voltar.addEventListener('click', () => { frame.src = 'conversas.html'; });
    frame.addEventListener('load', () => {
        try {
            const url = new URL(frame.contentWindow.location.href);
            const emConversa = url.pathname.endsWith('/chat.html');
            expandir.href = emConversa ? `chat.html${url.search}` : 'conversas.html';
            voltar.hidden = !emConversa;
            titulo.textContent = emConversa ? 'Chat' : 'Conversas';
            configurarIndicadorConversas();
        } catch (erro) {
            console.error('Não foi possível atualizar o painel de conversas:', erro);
        }
    });
    document.addEventListener('keydown', evento => {
        if (evento.key === 'Escape' && !drawer.hidden) abrirOuFechar(false);
    });
    window.setInterval(configurarIndicadorConversas, 15000);
}

async function configurarIndicadorConversas() {
    const link = document.getElementById("linkConversas");

    const badge = document.getElementById('chatUnreadBadge');
    if ((!link && !badge) || !token()) {
        return;
    }

    try {
        const conversas = await api("/conversas/minhas", {
            headers: authHeaders(false)
        });
        const quantidade = conversas.reduce(
            (total, conversa) =>
                total + Number(conversa.mensagens_nao_lidas || 0),
            0
        );

        if (badge) {
            badge.textContent = String(quantidade);
            badge.hidden = quantidade === 0;
            badge.setAttribute('aria-label', `${quantidade} mensagens não lidas`);
        }

        if (quantidade > 0 && link) {
            link.innerHTML = `
                Conversas
                <span class="contador-conversas" aria-label="${quantidade} ${quantidade === 1 ? "mensagem não lida" : "mensagens não lidas"}">
                    ${quantidade}
                </span>
            `;
        } else if (link) {
            link.textContent = 'Conversas';
        }
    } catch (erro) {
        console.error(
            "Erro ao carregar mensagens não lidas:",
            erro
        );
    }
}

// Este teste controla o link visível; a autorização efetiva de cada ação continua nos middlewares do backend.
async function configurarAcessoAdministrativo() {
    const link =
        document.getElementById(
            "linkAdministracao"
        );

    if (!link || !token()) {
        return;
    }

    try {
        const perfil =
            await api(
                "/usuarios/perfil",
                {
                    headers: authHeaders(false)
                }
            );

        if (
            Number(perfil.administrador) === 1
        ) {
            link.innerHTML = `
                <a href="admin.html">
                    Administração
                </a>
            `;
        }
    } catch (erro) {
        console.error(
            "Erro ao verificar acesso administrativo:",
            erro
        );
    }
}

function configurarNotificacoes() {
    const botao =
        document.getElementById(
            "botaoNotificacoes"
        );

    const painel =
        document.getElementById(
            "painelNotificacoes"
        );

    if (!botao || !painel) {
        return;
    }

    botao.addEventListener(
        "click",
        async () => {
            const aberto =
                painel.hidden === false;

            painel.hidden = aberto;

            botao.setAttribute(
                "aria-expanded",
                String(!aberto)
            );

            if (!aberto) {
                await carregarNotificacoes();
            }
        }
    );

    document.addEventListener(
        "click",
        evento => {
            if (
                painel.hidden ||
                evento.target.closest(
                    ".notificacoes"
                )
            ) {
                return;
            }

            painel.hidden = true;

            botao.setAttribute(
                "aria-expanded",
                "false"
            );
        }
    );

    carregarNotificacoes();

    if (window.atualizacaoNotificacoes) {
        clearInterval(
            window.atualizacaoNotificacoes
        );
    }

    // Renova os avisos a cada trinta segundos apenas com a aba visível; o intervalo anterior foi removido acima.
    window.atualizacaoNotificacoes = setInterval(
        () => {
            if (!document.hidden) {
                carregarNotificacoes();
            }
        },
        30000
    );
}

async function carregarNotificacoes() {
    const contador =
        document.getElementById(
            "contadorNotificacoes"
        );

    const painel =
        document.getElementById(
            "painelNotificacoes"
        );

    if (!contador || !painel || !token()) {
        return;
    }

    try {
        const notificacoes =
            await api(
                "/notificacoes",
                {
                    headers:
                        authHeaders(false)
                }
            );

        const naoLidas =
            notificacoes.filter(
                notificacao =>
                    Number(notificacao.lida) === 0
            );

        const totalNaoLidas =
            naoLidas.length;

        const totalAnterior =
            window.totalNotificacoesNaoLidas;

        if (
            Number.isInteger(totalAnterior) &&
            totalNaoLidas > totalAnterior
        ) {
            mostrarAvisoNotificacao(
                totalNaoLidas - totalAnterior
            );
        }

        window.totalNotificacoesNaoLidas =
            totalNaoLidas;

        const badge = contador.closest('.t-badge');
        clearTimeout(badge._hideTimer);
        cancelAnimationFrame(badge._frame);
        if (totalNaoLidas > 0) {
            if (badge.hidden || badge.dataset.open !== 'true') {
                badge.hidden = false;
                badge._frame = requestAnimationFrame(() => {
                    badge._frame = requestAnimationFrame(() => { badge.dataset.open = 'true'; });
                });
            }
        } else if (!badge.hidden) {
            badge.dataset.open = 'false';
            const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180;
            badge._hideTimer = setTimeout(() => { badge.hidden = true; }, delay);
        }

        contador.textContent =
            totalNaoLidas > 9
                ? "9+"
                : totalNaoLidas;

        if (notificacoes.length === 0) {
            painel.innerHTML = `
                <p class="notificacoes-vazio">
                    Você não possui notificações.
                </p>
            `;

            return;
        }

        painel.innerHTML = '<div class="notificacoes-topo"><strong>Notificações</strong><button type="button" onclick="limparNotificacoes()">Limpar todas</button></div>' +
            notificacoes
                .map(
                    notificacao => `
                        <button
                            class="notificacao-item ${
                                Number(
                                    notificacao.lida
                                ) === 0
                                    ? "nao-lida"
                                    : "lida"
                            }"
                            type="button"
                            data-notificacao-id="${
                                notificacao.id
                            }"
                            data-tipo="${esc(notificacao.tipo || "")}"
                            data-item-id="${
                                notificacao.item_id || ""
                            }"
                            data-conversa-id="${
                                notificacao.conversa_id || ""
                            }"
                            data-usuario-referencia-id="${
                                notificacao.usuario_referencia_id || ""
                            }"
                        >
                            <strong>
                                ${esc(
                                    notificacao.item_titulo ||
                                    notificacao.usuario_referencia_nome ||
                                    "Atualização"
                                )}
                            </strong>

                            <span>
                                ${esc(
                                    notificacao.mensagem
                                )}
                            </span>
                        </button>
                    `
                )
                .join("");

        painel
            .querySelectorAll(
                ".notificacao-item"
            )
            .forEach(
                botao => {
                    botao.addEventListener(
                        "click",
                        () =>
                            abrirNotificacao(
                                botao.dataset
                                    .notificacaoId,
                                botao.dataset
                                    .itemId,
                                botao.dataset
                                    .conversaId,
                                botao.dataset
                                    .usuarioReferenciaId, botao.dataset.tipo
                            )
                    );
                }
            );
    } catch (erro) {
        console.error(
            "Erro ao carregar notificações:",
            erro
        );

        const badge = contador.closest('.t-badge');
        clearTimeout(badge._hideTimer);
        cancelAnimationFrame(badge._frame);
        badge.dataset.open = 'false';
        badge.hidden = true;

        painel.innerHTML = `
            <p class="notificacoes-vazio">
                Não foi possível carregar as notificações.
            </p>
        `;
    }
}

// Marca o aviso como lido antes de escolher o destino pelo tipo e pelas referências devolvidas pela API.
async function abrirNotificacao(
    notificacaoId,
    itemId,
    conversaId,
    usuarioReferenciaId, tipo
) {
    try {
        await api(
            `/notificacoes/${notificacaoId}/lida`,
            {
                method: "PUT",
                headers: authHeaders()
            }
        );

        if (tipo === 'solicitacao_recusada') {
            location.href = 'minhas-solicitacoes.html';
            return;
        }
        if (tipo === 'nova_solicitacao') {
            location.href = 'solicitacoes.html' + (itemId ? '?item=' + encodeURIComponent(itemId) : '');
            return;
        }
        if (conversaId) {
            location.href =
                "chat.html?conversa=" +
                encodeURIComponent(conversaId);

            return;
        }

        if (usuarioReferenciaId) {
            location.href =
                "perfil-publico.html?id=" +
                encodeURIComponent(
                    usuarioReferenciaId
                );

            return;
        }

        if (itemId) {
            location.href =
                `item.html?id=${encodeURIComponent(itemId)}`;
        }
    } catch (erro) {
        avisar(erro.message);
    }
}

// A API retorna categorias e subcategorias juntas; os dois seletores representam essa hierarquia e enviam um único ID.
function configurarCategoriasItem(categorias, categoriaAtualId, { filtro = false } = {}) {
    const categoria = document.getElementById('categoria');
    const subcategoria = document.getElementById('subcategoria');
    const atual = categorias.find(opcao => String(opcao.id) === String(categoriaAtualId));
    const categoriaOriginal = !filtro && atual && atual.categoria_pai_id == null ? String(atual.id) : '';

    categoria.replaceChildren(new Option(filtro ? 'Todas as categorias' : 'Selecione uma categoria', ''));
    for (const opcao of categorias.filter(opcao => opcao.categoria_pai_id == null)) {
        categoria.add(new Option(opcao.nome, opcao.id));
    }

    function atualizarSubcategorias(selecao = '') {
        const opcoes = categorias.filter(opcao =>
            opcao.categoria_pai_id != null && String(opcao.categoria_pai_id) === categoria.value
        );
        subcategoria.disabled = opcoes.length === 0;
        subcategoria.required = !filtro && opcoes.length > 0;
        const placeholder = categoria.value ? 'Sem subcategorias disponíveis' : 'Escolha a categoria primeiro';
        const escolha = filtro ? 'Todas as subcategorias' : 'Selecione uma subcategoria';
        subcategoria.replaceChildren(new Option(opcoes.length ? escolha : placeholder, ''));

        // Permite editar um item antigo sem obrigar a troca de uma categoria principal já salva por uma subcategoria.
        if (opcoes.length && categoria.value === categoriaOriginal) {
            subcategoria.add(new Option('Manter somente a categoria principal', categoriaOriginal));
        }
        for (const opcao of opcoes) {
            subcategoria.add(new Option(opcao.nome, opcao.id));
        }
        if (selecao) subcategoria.value = selecao;
    }

    categoria.value = atual ? String(atual.categoria_pai_id ?? atual.id) : '';
    atualizarSubcategorias(atual && (atual.categoria_pai_id != null || !filtro) ? String(atual.id) : '');
    categoria.addEventListener('change', () => atualizarSubcategorias());
}

function categoriaSelecionadaItem() {
    const subcategoria = document.getElementById('subcategoria');
    return subcategoria.disabled || (!subcategoria.required && !subcategoria.value)
        ? document.getElementById('categoria').value
        : subcategoria.value;
}

// Prepara o formulário de publicação e combina seus campos com as imagens no mesmo envio multipart para /itens.
async function publicar() {

    const f =
        document.getElementById(
            'formItem'
        );

    if (!f) {
        return;
    }

    try {
        configurarCategoriasItem(await api('/itens/categorias'));
    } catch (erro) {
        document.getElementById('categoria').replaceChildren(new Option('Não foi possível carregar as categorias', ''));
        return;
    }

    f.addEventListener(
        'submit',
        async e => {

            e.preventDefault();

            if (!requireLogin()) {
                return;
            }

            const fd =
                new FormData(f);
            fd.set('categoria_id', categoriaSelecionadaItem());

            const usarLocalizacao =
                fd.get('usar_localizacao') === 'on';

            fd.delete('usar_localizacao');

            try {

                if (usarLocalizacao) {
                    const localizacao =
                        await obterLocalizacaoAproximada();

                    fd.append(
                        'latitude',
                        localizacao.latitude
                    );
                    fd.append(
                        'longitude',
                        localizacao.longitude
                    );
                }

                const d =
                    await fetch(
                        API + '/itens',
                        {
                            method: 'POST',
                            headers:
                                token()
                                    ? {
                                        Authorization:
                                            'Bearer ' +
                                            token()
                                    }
                                    : {},
                            body: fd
                        }
                    );

                const r =
                    await d.json();

                if (!d.ok) {
                    tratarSessaoInvalida(r.codigo);
                    throw new Error(
                        mensagemDeErroApi(d.status, r.mensagem, '/itens', 'POST')
                    );
                }

                const itemId = Number(r.itemId);

                if (!Number.isInteger(itemId) || itemId <= 0) {
                    throw new Error(
                        'O item não foi confirmado pelo servidor. Tente publicar novamente.'
                    );
                }

                location.href =
                    'item-publicado.html?id=' +
                    encodeURIComponent(itemId);

            } catch (err) {

                const out =
                    document.getElementById(
                        'resultado'
                    );

                if (out) {

                    out.textContent =
                        err instanceof TypeError
                            ? 'Não foi possível conectar ao servidor para publicar a doação. Verifique sua conexão e tente novamente.'
                            : err.message;

                    out.className =
                        'msg error';
                }
            }
        }
    );
}

// Monta o anúncio com os dados da API; botões de interação e gerenciamento variam conforme a sessão e a autoria.
async function item() {

    const id =
        new URLSearchParams(
            location.search
        ).get('id');

    const el =
        document.getElementById(
            'item'
        );

    if (!id || !el) {
        return;
    }

    try {

        const i =
            await api(
                '/itens/' + id,
                { headers: authHeaders(false) }
            );

        const usuario =
            JSON.parse(
                sessionStorage.getItem(
                    'usuario'
                ) || '{}'
            );

        const autenticado = Boolean(token());
        const podeInteragirComItem = autenticado && String(usuario.id) !== String(i.usuario_id);
        const disponivel = i.status === 'Disponível';
        const entrarNoAnuncio = urlLogin('item.html?id=' + encodeURIComponent(i.id));

        const imagensItem = Array.isArray(i.imagens)
            ? i.imagens.filter(imagem => imagem.caminho_imagem)
            : [];
        const imagemPrincipal = imagensItem[0]
            ? `${API}/uploads/${encodeURIComponent(imagensItem[0].caminho_imagem)}`
            : "uploads/simbolo-doese-transparente.png";

        el.innerHTML = `
            <nav class="item-breadcrumb" aria-label="Caminho até este item">
                <a href="index.html">Início</a>
                <ion-icon name="chevron-forward-outline" aria-hidden="true"></ion-icon>
                <a href="itens.html">Itens</a>
                <ion-icon name="chevron-forward-outline" aria-hidden="true"></ion-icon>
                <a href="itens.html?categoria=${encodeURIComponent(i.categoria_id)}">${esc(i.categoria || 'Categoria')}</a>
                <ion-icon name="chevron-forward-outline" aria-hidden="true"></ion-icon>
                <span>${esc(i.titulo)}</span>
            </nav>
            <div
                class="detail"
                data-dono-item-id="${i.usuario_id}"
            >
                <div class="item-cabecalho">
                    ${podeInteragirComItem ? `
                        <div class="item-denuncia-menu">
                            <button
                                class="item-denuncia-menu-botao"
                                id="botaoMenuDenuncia"
                                type="button"
                                aria-label="Abrir opções de denúncia"
                                aria-expanded="false"
                                aria-controls="opcoesDenuncia"
                                title="Denunciar"
                            >
                                ${iconeNavegacao('bandeira')}
                            </button>
                            <div class="item-denuncia-opcoes" id="opcoesDenuncia" role="menu" hidden>
                                <button type="button" role="menuitem" data-abrir-denuncia="item">
                                    <ion-icon name="alert-circle-outline" aria-hidden="true"></ion-icon>
                                    Denunciar item
                                </button>
                                <button type="button" role="menuitem" data-abrir-denuncia="doador">
                                    <ion-icon name="person-remove-outline" aria-hidden="true"></ion-icon>
                                    Denunciar doador
                                </button>
                            </div>
                        </div>
                    ` : ''}
                </div>

                <div class="item-conteudo">
                <section class="galeria-item" aria-label="Fotos do item">
                    <img
                        class="detail-img"
                        id="imagemPrincipalItem"
                        src="${imagemPrincipal}"
                        alt="${esc(i.titulo)}"
                    >

                    ${imagensItem.length > 1
                        ? `
                            <div class="miniaturas-item">
                                ${imagensItem.map((imagem, indice) => `
                                    <button
                                        class="miniatura-item${indice === 0 ? " ativa" : ""}"
                                        type="button"
                                        data-imagem-item="${API}/uploads/${encodeURIComponent(imagem.caminho_imagem)}"
                                        aria-label="Ver foto ${indice + 1} de ${imagensItem.length}"
                                    >
                                        <img
                                            src="${API}/uploads/${encodeURIComponent(imagem.caminho_imagem)}"
                                            alt="Foto ${indice + 1} de ${esc(i.titulo)}"
                                        >
                                    </button>
                                `).join("")}
                            </div>
                        `
                        : ""
                    }
                </section>

                <div class="item-informacoes">
                <p class="item-categoria">${esc(i.categoria || 'Sem categoria')}</p>
                <h1>${esc(i.titulo)}</h1>
                <span class="status">${esc(i.status)}</span>

                <div class="item-local">
                    <p><b>Estado:</b> ${esc(i.estado || '')}</p>
                    <p><b>Local:</b> ${esc(i.cidade || '')} - ${esc(i.bairro || '')}${i.estado_local ? ' - ' + esc(i.estado_local) : ''}</p>
                </div>

                <a class="doador-card" href="perfil-publico.html?id=${i.usuario_id}">
                    <span class="doador-avatar">
                        ${i.foto_doador
                            ? `<img src="${API}/uploads/${encodeURIComponent(i.foto_doador)}" alt="">`
                            : esc(String(i.nome_doador || 'D').charAt(0).toUpperCase())
                        }
                    </span>
                    <span><small>Doado por</small><strong>${esc(i.nome_doador || 'Usuário Doe-se')}</strong><em>Ver perfil</em></span>
                    <ion-icon name="chevron-forward-outline" aria-hidden="true"></ion-icon>
                </a>

                <p class="item-descricao">${esc(i.descricao || '')}</p>

                ${
                    disponivel && podeInteragirComItem
                        ? `<button class="btn item-interesse-botao" id="botaoInteresse" type="button" aria-controls="formSolicitacaoItem" aria-expanded="false" onclick="solicitar()">Tenho interesse</button>

                           <form
                                id="formSolicitacaoItem"
                                class="solicitacao-item-form"
                                hidden
                                onsubmit="enviarSolicitacao(event, ${i.id})"
                            >
                                <label for="mensagemSolicitacaoItem">
                                    Mensagem para o doador
                                </label>

                                <textarea
                                    id="mensagemSolicitacaoItem"
                                    rows="4"
                                    maxlength="1000"
                                    required
                                ></textarea>

                                <p class="small">
                                    Explique por que você tem interesse no item.
                                </p>

                                <button class="btn" type="submit">
                                    Enviar solicitação
                                </button>
                           </form>`
                        : disponivel && !autenticado
                            ? `<a class="btn item-interesse-botao" href="${entrarNoAnuncio}">Entre para pedir este item</a>`
                            : ''
                }

                ${
                    podeInteragirComItem
                        ? `
                            <section
                                class="form item-denuncia-form"
                                id="denunciaItem"
                                hidden
                            >
                                <div class="item-denuncia-form-cabecalho">
                                    <h2>${iconeNavegacao('bandeira')} Denunciar este item</h2>
                                    <button class="item-denuncia-fechar" type="button" data-fechar-denuncia aria-label="Fechar formulário de denúncia">&times;</button>
                                </div>

                                <p class="denuncia-instrucao">Escolha um motivo e descreva o ocorrido para a equipe analisar.</p>
                                <form id="formDenunciaItem">
                                    <label for="tipoDenunciaItem">
                                        Motivo
                                    </label>

                                    <select
                                        class="input"
                                        id="tipoDenunciaItem" name="tipo"
                                        required
                                    >
                                        <option value="">
                                            Selecione um motivo
                                        </option>
                                        <option value="item proibido ou inadequado">
                                            Item proibido ou inadequado
                                        </option>
                                        <option value="conteúdo inadequado">
                                            Imagem ou conteúdo inadequado
                                        </option>
                                    </select>

                                    <label for="motivoDenunciaItem">
                                        Descreva o ocorrido
                                    </label>

                                    <textarea
                                        class="input"
                                        id="motivoDenunciaItem" name="motivo"
                                        maxlength="1000"
                                        required
                                    ></textarea>

                                    <button
                                        class="btn danger"
                                        type="submit"
                                    >
                                        Enviar denúncia
                                    </button>
                                </form>
                                <p class="denuncia-status" role="status"></p>
                            </section>
                        `
                        : ''
                }

                ${
                    podeInteragirComItem
                        ? `
                            <section
                                class="form item-denuncia-form"
                                id="denunciaUsuario"
                                hidden
                            >
                                <div class="item-denuncia-form-cabecalho">
                                    <h2>${iconeNavegacao('bandeira')} Denunciar doador</h2>
                                    <button class="item-denuncia-fechar" type="button" data-fechar-denuncia aria-label="Fechar formulário de denúncia">&times;</button>
                                </div>

                                <p class="denuncia-instrucao">Escolha um motivo e descreva o ocorrido para a equipe analisar.</p>
                                <form id="formDenunciaUsuario">
                                    <label for="tipoDenunciaUsuario">
                                        Motivo
                                    </label>

                                    <select
                                        class="input"
                                        id="tipoDenunciaUsuario" name="tipo"
                                        required
                                    >
                                        <option value="">
                                            Selecione um motivo
                                        </option>
                                        <option value="não cumpriu o combinado">
                                            Não cumpriu o combinado
                                        </option>
                                        <option value="violação de dados">
                                            Violação de dados
                                        </option>
                                        <option value="pratica de coerção">
                                            Prática de coerção
                                        </option>
                                        <option value="conteúdo inadequado">
                                            Conteúdo inadequado
                                        </option>
                                    </select>

                                    <label for="motivoDenunciaUsuario">
                                        Descreva o ocorrido
                                    </label>

                                    <textarea
                                        class="input"
                                        id="motivoDenunciaUsuario" name="motivo"
                                        maxlength="1000"
                                        required
                                    ></textarea>

                                    <button
                                        class="btn danger"
                                        type="submit"
                                    >
                                        Enviar denúncia
                                    </button>
                                </form>
                                <p class="denuncia-status" role="status"></p>
                            </section>
                        `
                        : ''
                }

                <div id="acoes" class="item-acoes"></div>
                </div>
                </div>

                <section class="item-perguntas" aria-labelledby="tituloPerguntas">
                    <h2 id="tituloPerguntas">Perguntas e respostas</h2>
                    <div id="comentarios"></div>
                    ${
                        podeInteragirComItem
                            ? `<form id="formComentario" class="form item-comentario-form">
                                <textarea class="input" name="comentario" rows="3" placeholder="Faça uma pergunta ou comentário" required></textarea>
                                <button class="btn" type="submit">Publicar</button>
                            </form>`
                            : autenticado
                                ? '<p class="small">As perguntas dos interessados aparecerão aqui para você responder.</p>'
                                : `<p class="small"><a href="${entrarNoAnuncio}">Entre para perguntar</a>.</p>`
                    }
                </section>

                <section class="recomendacoes-item" aria-labelledby="tituloRecomendacoes">
                    <div class="section-heading"><div><h2 id="tituloRecomendacoes">Itens parecidos</h2></div></div>
                    <div id="recomendacoesItem" class="grid">Carregando recomendações...</div>
                </section>

            </div>
        `;

        await comentarios(id);
        carregarRecomendacoesItem(i);

        const imagemPrincipalItem = document.getElementById(
            "imagemPrincipalItem"
        );

        document.querySelectorAll("[data-imagem-item]").forEach(botao => {
            botao.addEventListener("click", () => {
                imagemPrincipalItem.src = botao.dataset.imagemItem;

                document
                    .querySelectorAll("[data-imagem-item]")
                    .forEach(miniatura =>
                        miniatura.classList.toggle(
                            "ativa",
                            miniatura === botao
                        )
                    );
            });
        });

        document.querySelectorAll('body > .item-denuncia-form').forEach(el => el.remove());
        document.addEventListener('keydown', evento => {
            if (evento.key === 'Escape') {
                document.querySelectorAll('.item-denuncia-form').forEach(el => { el.hidden = true; });
                document.getElementById('botaoMenuDenuncia')?.focus();
            }
        });
        const botaoMenuDenuncia = document.getElementById('botaoMenuDenuncia');
        const opcoesDenuncia = document.getElementById('opcoesDenuncia');

        botaoMenuDenuncia?.addEventListener('click', () => {
            const vaiAbrir = opcoesDenuncia.hidden;
            opcoesDenuncia.hidden = !vaiAbrir;
            botaoMenuDenuncia.setAttribute('aria-expanded', String(vaiAbrir));
        });

        document.querySelectorAll('[data-abrir-denuncia]').forEach(botao => {
            botao.addEventListener('click', () => {
                const tipoDenuncia = botao.dataset.abrirDenuncia;
                const formularioSelecionado = document.getElementById(
                    tipoDenuncia === 'item' ? 'denunciaItem' : 'denunciaUsuario'
                );

                if (!formularioSelecionado || !prepararFormularioDenuncia(formularioSelecionado)) return;

                document.querySelectorAll('.item-denuncia-form').forEach(formulario => {
                    formulario.hidden = formulario !== formularioSelecionado;
                });

                opcoesDenuncia.hidden = true;
                botaoMenuDenuncia?.setAttribute('aria-expanded', 'false');
                // Move o formulário para fora do anúncio para que o painel sobreposto não fique limitado pelo layout do item.
                document.body.appendChild(formularioSelecionado);
                formularioSelecionado.setAttribute('role', 'dialog');
                formularioSelecionado.setAttribute('aria-label', tipoDenuncia === 'item' ? 'Denunciar item' : 'Denunciar doador');
                formularioSelecionado.querySelector('select').focus();
            });
        });

        document.querySelectorAll('[data-fechar-denuncia]').forEach(botao => {
            botao.addEventListener('click', () => {
                botao.closest('.item-denuncia-form').hidden = true;
                botaoMenuDenuncia?.focus();
            });
        });

        document.addEventListener('click', evento => {
            if (
                opcoesDenuncia &&
                !evento.target.closest('.item-denuncia-menu') &&
                !opcoesDenuncia.hidden
            ) {
                opcoesDenuncia.hidden = true;
                botaoMenuDenuncia?.setAttribute('aria-expanded', 'false');
            }
        });

        document
            .getElementById(
                'formComentario'
            )
            ?.addEventListener(
                'submit',
                e =>
                    comentar(
                        e,
                        id,
                        null
                    )
            );

        document
            .getElementById(
                'formDenunciaItem'
            )
            ?.addEventListener(
                'submit',
                evento =>
                    enviarDenuncia(
                        evento,
                        'item',
                        i.id
                    )
            );

        document
            .getElementById(
                'formDenunciaUsuario'
            )
            ?.addEventListener(
                'submit',
                evento =>
                    enviarDenuncia(
                        evento,
                        'usuario',
                        i.usuario_id
                    )
            );

        if (token()) {

            const u =
                JSON.parse(
                    sessionStorage.getItem(
                        'usuario'
                    ) || '{}'
                );

            if (
                String(u.id) ===
                String(i.usuario_id)
            ) {

                const acoesStatus = [
                    {
                        status: "Disponível",
                        texto: "Marcar como disponível",
                        classe: "btn secondary"
                    },
                    {
                        status: "Reservado",
                        texto: "Reservar",
                        classe: "btn secondary"
                    },
                    {
                        status: "Cancelado",
                        texto: "Cancelar",
                        classe: "btn danger"
                    }
                ].filter(
                    acao => acao.status !== i.status
                );

                document
                    .getElementById(
                        "acoes"
                    )
                    .innerHTML = `
                        <details class="gerenciar-item"><summary>Gerenciar item <span aria-hidden="true">⌄</span></summary><div class="gerenciar-opcoes">
                            ${i.status !== 'Cancelado' ? `<a class="btn secondary" href="conversas.html?item=${encodeURIComponent(i.id)}">Registrar entrega no chat</a>` : ''}
                            ${acoesStatus.map(acao => `
                                <button
                                    class="${acao.classe}"
                                    onclick="mudarStatus(${i.id}, '${acao.status}')"
                                >
                                    ${acao.texto}
                                </button>
                            `).join("")}

                            <button
                                class="btn secondary"
                                onclick="location.href='editar-item.html?id=${i.id}'"
                            >
                                Editar item
                            </button>

                            <button
                                class="btn danger"
                                onclick="excluirItem(${i.id})"
                            >
                                Excluir item
                            </button>
                        </div></details>
                    `;
            }
        }

    } catch (e) {

        el.innerHTML =
            '<p class="msg error">' +
            esc(e.message) +
            '</p>';
    }
}

async function carregarRecomendacoesItem(itemAtual) {
    const area = document.getElementById('recomendacoesItem');
    if (!area) return;

    try {
        const relacionados = await api(`/itens?categoria=${encodeURIComponent(itemAtual.categoria_id)}`);
        const recomendados = relacionados.filter(item => String(item.id) !== String(itemAtual.id)).slice(0, 4);
        area.innerHTML = recomendados.length
            ? recomendados.map(item => `
                <article class="card">
                    <img src="${item.imagem ? `${API}/uploads/${encodeURIComponent(item.imagem)}` : 'uploads/simbolo-doese-transparente.png'}" alt="${esc(item.titulo)}" loading="lazy">
                    <h3>${esc(item.titulo)}</h3>
                    <p class="small">${esc(item.bairro || '')}${item.cidade ? `, ${esc(item.cidade)}` : ''}</p>
                    <a class="btn secondary" href="item.html?id=${encodeURIComponent(item.id)}">Ver item</a>
                </article>
            `).join('')
            : `<p>Ainda não há outros itens disponíveis nesta categoria. <a href="itens.html?categoria=${encodeURIComponent(itemAtual.categoria_id)}">Ver categoria</a></p>`;
    } catch (erro) {
        area.innerHTML = `<p class="msg error">Não foi possível carregar as recomendações: ${esc(erro.message)}</p>`;
    }
}

async function comentarios(id) {

    const box =
        document.getElementById(
            'comentarios'
        );

    if (!box) {
        return;
    }

    try {

        const cs =
            await api(
                '/comentarios/' + id
            );

        const usuario =
            JSON.parse(
                sessionStorage.getItem(
                    'usuario'
                ) || '{}'
            );

        const donoItemId =
            document
                .querySelector(
                    '[data-dono-item-id]'
                )
                ?.dataset.donoItemId;

        const usuarioEDonoDoItem =
            token() &&
            String(usuario.id) ===
            String(donoItemId);

        // Agrupa as respostas por parent_id para renderizá-las abaixo da pergunta correspondente.
        const respostasPorPergunta =
            cs
                .filter(
                    comentario => comentario.parent_id
                )
                .reduce(
                    (
                        respostas,
                        resposta
                    ) => {
                        if (
                            !respostas[
                                resposta.parent_id
                            ]
                        ) {
                            respostas[
                                resposta.parent_id
                            ] = [];
                        }

                        respostas[
                            resposta.parent_id
                        ].push(resposta);

                        return respostas;
                    },
                    {}
                );

        const perguntas =
            cs.filter(
                comentario => !comentario.parent_id
            );

        box.innerHTML =
            perguntas.length
                ? perguntas
                    .map(
                        pergunta => `
                            <div class="comment">

                                <b>
                                    ${esc(
                                        pergunta.nome_usuario
                                    )}
                                </b>

                                <p>
                                    ${esc(
                                        pergunta.comentario
                                    )}
                                </p>

                                <span class="small">
                                    ${new Date(
                                        pergunta.data
                                    ).toLocaleString(
                                        'pt-BR'
                                    )}
                                </span>

                                ${
                                    usuarioEDonoDoItem
                                        ? `
                                            <br>

                                            <button
                                                type="button"
                                                class="btn secondary"
                                                onclick="mostrarFormularioResposta(${id}, ${pergunta.id})"
                                            >
                                                Responder
                                            </button>

                                            <form
                                                id="formResposta-${pergunta.id}"
                                                class="form resposta-comentario-form"
                                                hidden
                                                onsubmit="enviarRespostaComentario(event, ${id}, ${pergunta.id})"
                                            >
                                                <label for="resposta-${pergunta.id}">
                                                    Sua resposta pública
                                                </label>

                                                <textarea
                                                    id="resposta-${pergunta.id}"
                                                    class="input"
                                                    name="comentario"
                                                    rows="3"
                                                    maxlength="500"
                                                    placeholder="Escreva uma resposta"
                                                    required
                                                ></textarea>

                                                <button class="btn" type="submit">
                                                    Publicar resposta
                                                </button>
                                            </form>
                                        `
                                        : ''
                                }

                                ${
                                    token() &&
                                    String(
                                        pergunta.usuario_id
                                    ) ===
                                    String(usuario.id)
                                        ? `
                                            <details class="comentario-menu"><summary aria-label="Opções do comentário">⋮</summary><div><button type="button" onclick="excluirComentario(${pergunta.id}, ${id})">Excluir</button></div></details>
                                        `
                                        : ''
                                }

                                ${
                                    token() &&
                                    String(
                                        pergunta.usuario_id
                                    ) !==
                                    String(usuario.id)
                                        ? `
                                            <button class="comentario-denunciar denuncia-icone-botao" type="button" aria-label="Denunciar comentário" title="Denunciar comentário" aria-haspopup="dialog" aria-controls="denunciaComentarioDialog" data-denunciar-comentario="${Number(pergunta.id)}">${iconeNavegacao('bandeira')}</button>
                                        `
                                        : ''
                                }

                                ${
                                    (
                                        respostasPorPergunta[
                                            pergunta.id
                                        ] || []
                                    )
                                        .map(
                                            resposta => `
                                                <div class="comment reply">
                                                    <b>
                                                        ${esc(
                                                            resposta.nome_usuario
                                                        )}
                                                    </b>

                                                    <p>
                                                        ${esc(
                                                            resposta.comentario
                                                        )}
                                                    </p>

                                                    <span class="small">
                                                        ${new Date(
                                                            resposta.data
                                                        ).toLocaleString(
                                                            'pt-BR'
                                                        )}
                                                    </span>

                                                    ${
                                                        token() &&
                                                        String(
                                                            resposta.usuario_id
                                                        ) ===
                                                        String(usuario.id)
                                                            ? `
                                                                <details class="comentario-menu"><summary aria-label="Opções do comentário">⋮</summary><div><button type="button" onclick="excluirComentario(${resposta.id}, ${id})">Excluir</button></div></details>
                                                            `
                                                            : ''
                                                    }

                                                    ${
                                                        token() &&
                                                        String(
                                                            resposta.usuario_id
                                                        ) !==
                                                        String(usuario.id)
                                                            ? `
                                                                <button class="comentario-denunciar denuncia-icone-botao" type="button" aria-label="Denunciar comentário" title="Denunciar comentário" aria-haspopup="dialog" aria-controls="denunciaComentarioDialog" data-denunciar-comentario="${Number(resposta.id)}">${iconeNavegacao('bandeira')}</button>
                                                            `
                                                            : ''
                                                    }
                                                </div>
                                            `
                                        )
                                        .join('')
                                }
                            </div>
                        `
                    )
                    .join('')
                : '<p>Nenhuma pergunta ainda.</p>';

    } catch (e) {

        box.innerHTML =
            '<p class="msg error">' +
            esc(e.message) +
            '</p>';
    }
}

async function comentar(
    e,
    id,
    parent
) {

    e.preventDefault();

    const texto =
        e.target.comentario.value;

    try {

        await api(
            '/comentarios/' + id,
            {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({
                    comentario: texto,
                    parent_id: parent
                })
            }
        );

        e.target.reset();

        await comentarios(id);

    } catch (x) {

        avisar(x.message);
    }
}

function mostrarFormularioResposta(
    itemId,
    parentId
) {

    const formulario =
        document.getElementById(
            `formResposta-${parentId}`
        );

    if (!formulario) {
        return;
    }

    formulario.hidden = !formulario.hidden;

    if (!formulario.hidden) {
        formulario.comentario.focus();
    }
}

async function enviarRespostaComentario(
    evento,
    itemId,
    parentId
) {

    evento.preventDefault();

    const texto =
        evento.target.comentario.value.trim();

    if (!texto) {
        return;
    }

    try {

        await api(
            '/comentarios/' + itemId,
            {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({
                    comentario: texto,
                    parent_id: parentId
                })
            }
        );

        await comentarios(itemId);

    } catch (erro) {

        avisar(erro.message);
    }
}

function prepararFormularioDenuncia(painel) {
    const form = painel.querySelector('form');
    if (form.querySelector('[type="submit"]').disabled) return false;

    form.reset();
    form.hidden = false;
    painel.querySelector('.denuncia-instrucao').hidden = false;
    const status = painel.querySelector('.denuncia-status');
    status.textContent = '';
    status.classList.remove('error');
    return true;
}

// Bloqueia novos envios enquanto a requisição está em andamento e mantém o erro no próprio painel.
async function enviarDenuncia(evento, tipoReferencia, referenciaId) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const painel = form.parentElement;
    const enviar = form.querySelector('[type="submit"]');
    if (enviar.disabled) return;

    const status = painel.querySelector('.denuncia-status');
    const motivo = form.elements.motivo.value.trim();
    status.classList.remove('error');
    status.textContent = '';
    if (!motivo) {
        status.classList.add('error');
        status.textContent = 'Descreva o ocorrido para continuar.';
        form.elements.motivo.focus();
        return;
    }

    enviar.disabled = true;
    enviar.textContent = 'Enviando…';
    try {
        await api('/denuncias', {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                tipo: form.elements.tipo.value,
                tipo_referencia: tipoReferencia,
                referencia_id: referenciaId,
                motivo
            })
        });
        form.hidden = true;
        painel.querySelector('.denuncia-instrucao').hidden = true;
        status.textContent = 'Denúncia enviada para análise.';
        painel.querySelector('.item-denuncia-fechar').focus();
    } catch (erro) {
        status.classList.add('error');
        status.textContent = erro.message;
    } finally {
        enviar.disabled = false;
        enviar.textContent = 'Enviar denúncia';
    }
}

// A delegação no contêiner continua funcionando quando a lista de comentários é substituída após uma publicação.
function configurarDenunciaComentario() {
    const dialogo = document.getElementById('denunciaComentarioDialog');
    const form = document.getElementById('formDenunciaComentario');
    const fechar = document.getElementById('fecharDenunciaComentario');
    let comentarioId;

    document.getElementById('item').addEventListener('click', evento => {
        const botao = evento.target.closest('[data-denunciar-comentario]');
        if (!botao || dialogo.open || !prepararFormularioDenuncia(dialogo)) return;

        comentarioId = Number(botao.dataset.denunciarComentario);
        dialogo.showModal();
    });

    fechar.addEventListener('click', () => dialogo.close());
    form.addEventListener('submit', evento => enviarDenuncia(evento, 'comentario', comentarioId));
}

async function excluirComentario(
    id,
    itemId
) {

    if (
        !await confirmarAcao(
            'Excluir este comentário?'
        )
    ) {
        return;
    }

    try {

        await api(
            '/comentarios/' + id,
            {
                method: 'DELETE',
                headers:
                    authHeaders(false)
            }
        );

        await comentarios(itemId);

    } catch (e) {

        avisar(e.message);
    }
}

async function mudarStatus(
    id,
    status,
    campoStatus
) {

    const mensagens = {
        "Disponível": "Deseja marcar este item como disponível novamente?",
        "Reservado": "Deseja marcar este item como reservado? Ele deixará de aparecer para novas pessoas interessadas.",
        "Doado": "Deseja marcar este item como doado? Ele deixará de aparecer publicamente.",
        "Cancelado": "Deseja cancelar este item? Ele deixará de aparecer publicamente."
    };

    if (!await confirmarAcao(mensagens[status] || "Deseja alterar o status deste item?")) {
        if (campoStatus?.dataset.statusAnterior) campoStatus.value = campoStatus.dataset.statusAnterior;

        return;
    }

    try {

        await api(
            '/itens/' +
            id +
            '/status',
            {
                method: 'PUT',
                headers: authHeaders(),
                body: JSON.stringify({
                    status
                })
            }
        );

        if (campoStatus) campoStatus.dataset.statusAnterior = status;
        else await item();

    } catch (e) {
        if (campoStatus?.dataset.statusAnterior) campoStatus.value = campoStatus.dataset.statusAnterior;
        avisar(e.message);
    }
}

function solicitar() {
    // abre o formulário de interesse sem usar caixas nativas do navegador
    const formulario = document.getElementById(
        "formSolicitacaoItem"
    );

    if (!formulario) {
        return;
    }

    const abrir = formulario.hidden;
    formulario.hidden = !abrir;
    document.getElementById('botaoInteresse')?.setAttribute('aria-expanded', String(abrir));
    if (abrir) document.getElementById('mensagemSolicitacaoItem')?.focus();
}

async function enviarSolicitacao(evento, id) {
    evento.preventDefault();

    const mensagem = document.getElementById(
        "mensagemSolicitacaoItem"
    )?.value.trim();

    if (!mensagem) {
        avisar("Escreva uma mensagem para o doador.");
        return;
    }

    try {
        await api(
            '/solicitacoes',
            {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({
                    item_id: id,
                    mensagem
                })
            }
        );

        location.href = 'minhas-solicitacoes.html';

    } catch (e) {
        avisar(e.message);
    }
}

function renderCartaoSolicitacao(pedido, recebida = false) {
    const id = Number(pedido.id);
    const item = 'item.html?id=' + encodeURIComponent(pedido.item_id);
    const data = pedido.criado_em && new Date(pedido.criado_em);
    const enviada = data && !Number.isNaN(data.getTime())
        ? `<time datetime="${data.toISOString()}">${recebida ? 'Recebida' : 'Enviada'} em ${data.toLocaleDateString('pt-BR')}</time>` : '';
    const foto = pedido.item_imagem
        ? `<img src="${API}/uploads/${encodeURIComponent(pedido.item_imagem)}" alt="" loading="lazy" onerror="this.remove()">` : '';
    const status = {pendente:'Aguardando resposta', aceita:'Aceita', recusada:'Recusada'};
    const situacao = Object.hasOwn(status, pedido.status) ? pedido.status : '';
    const pessoa = recebida ? pedido.nome_interessado : pedido.nome_doador;
    const local = recebida ? [pedido.bairro_interessado, pedido.cidade_interessado].filter(Boolean).join(', ') : '';
    let acoes = '';

    if (recebida && situacao === 'pendente') {
        acoes = `<button class="btn" type="button" data-pedido="${id}" data-status="aceita">Aceitar e abrir chat</button>
            <button class="pedido-cancelar" type="button" data-pedido="${id}" data-status="recusada">Recusar</button>`;
    } else if (!recebida && situacao === 'pendente') {
        acoes = `<button class="pedido-cancelar" type="button" data-cancelar-pedido="${id}">Cancelar solicitação</button>`;
    } else if (!recebida && situacao === 'aceita') {
        acoes = `<button class="btn" type="button" data-abrir-pedido="${id}">Abrir conversa</button>`;
    }

    return `
        <article class="pedido-card">
            <div class="pedido-capa" aria-hidden="true">${iconeNavegacao('pedidos')}${foto}</div>
            <div class="pedido-corpo">
                <div class="pedido-cabecalho">
                    <h2><a href="${item}">${esc(pedido.item_titulo)}</a></h2>
                    <span class="pedido-status ${situacao}">${esc(status[situacao] || 'Em acompanhamento')}</span>
                </div>
                <div class="pedido-dados">
                    <span>${recebida ? 'Interessado' : 'Doador'}: <strong>${esc(pessoa)}</strong></span>
                    ${local ? `<span>${esc(local)}</span>` : ''}
                    ${enviada}
                </div>
                ${pedido.mensagem ? `<p class="pedido-mensagem"><strong>${recebida ? 'Mensagem do interessado' : 'Sua mensagem'}</strong>${esc(pedido.mensagem)}</p>` : ''}
                <div class="pedido-acoes">
                    <a class="btn secondary" href="${item}">Ver anúncio</a>
                    ${acoes}
                </div>
            </div>
        </article>`;
}

// Reutiliza as duas listas na mesma tela e atualiza o histórico da URL, incluindo o retorno pelo botão Voltar.
function configurarAbasSolicitacoes() {
    const abas = document.querySelector('.pedidos-abas');
    const principal = abas?.closest('main');
    if (!abas || !principal) return;
    const titulo = principal.querySelector('.pedidos-cabecalho h1');
    const descricao = principal.querySelector('.pedidos-cabecalho div > p:last-child');
    const cabecalho = principal.querySelector('.pedidos-cabecalho');
    let explorar = cabecalho.querySelector('a[href="itens.html"]');
    if (!explorar) {
        explorar = document.createElement('a');
        explorar.className = 'btn secondary'; explorar.href = 'itens.html'; explorar.textContent = 'Explorar doações →';
        cabecalho.append(explorar);
    }
    let enviadas = document.getElementById('listaMinhasSolicitacoes');
    let recebidas = document.getElementById('listaSolicitacoes');
    if (!enviadas) { enviadas = document.createElement('div'); enviadas.id = 'listaMinhasSolicitacoes'; enviadas.className = 'pedidos-lista'; enviadas.setAttribute('aria-live', 'polite'); abas.after(enviadas); }
    if (!recebidas) { recebidas = document.createElement('div'); recebidas.id = 'listaSolicitacoes'; recebidas.className = 'pedidos-lista'; recebidas.setAttribute('aria-live', 'polite'); abas.after(recebidas); }
    function mostrar(tipo, atualizarUrl = false) {
        const recebeu = tipo === 'recebidas';
        enviadas.hidden = recebeu; recebidas.hidden = !recebeu;
        titulo.textContent = recebeu ? 'Solicitações recebidas' : 'Minhas solicitações';
        descricao.textContent = recebeu ? 'Veja quem se interessou pelas suas doações e combine a retirada pelo chat.' : 'Acompanhe os itens que você pediu e combine a retirada quando seu pedido for aceito.';
        explorar.hidden = recebeu;
        document.title = recebeu ? 'Solicitações recebidas | Doe-se' : 'Minhas solicitações | Doe-se';
        abas.querySelectorAll('a').forEach(link => {
            const ativa = link.getAttribute('href') === (recebeu ? 'solicitacoes.html' : 'minhas-solicitacoes.html');
            if (ativa) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
        });
        if (atualizarUrl) history.pushState({tipoSolicitacao: tipo}, '', recebeu ? 'solicitacoes.html' : 'minhas-solicitacoes.html');
        (recebeu ? carregarSolicitacoesRecebidas : carregarMinhasSolicitacoes)();
    }
    abas.querySelectorAll('a').forEach(link => link.addEventListener('click', evento => {
        if (evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
        evento.preventDefault();
        const tipo = link.getAttribute('href') === 'solicitacoes.html' ? 'recebidas' : 'enviadas';
        if (link.getAttribute('aria-current') !== 'page') mostrar(tipo, true);
    }));
    window.addEventListener('popstate', () => mostrar(location.pathname.endsWith('/solicitacoes.html') ? 'recebidas' : 'enviadas'));
    const recebeu = location.pathname.endsWith('/solicitacoes.html');
    enviadas.hidden = recebeu; recebidas.hidden = !recebeu; explorar.hidden = recebeu;
}
document.addEventListener('DOMContentLoaded', configurarAbasSolicitacoes);

async function carregarSolicitacoesRecebidas() {
    const lista = document.getElementById('listaSolicitacoes');
    if (!lista) return;

    try {
        const solicitacoes = await api('/solicitacoes/recebidas', {headers:authHeaders(false)});
        if (!solicitacoes.length) {
            lista.innerHTML = '<section class="pedidos-estado"><h2>Nenhuma solicitação recebida</h2><p>Quando alguém se interessar por um dos seus itens, o pedido aparece aqui.</p></section>';
            return;
        }

        lista.innerHTML = solicitacoes.map(pedido => renderCartaoSolicitacao(pedido, true)).join('');
        lista.querySelectorAll('[data-pedido][data-status]').forEach(botao => {
            botao.addEventListener('click', () => atualizarStatusSolicitacao(botao.dataset.pedido, botao.dataset.status));
        });
    } catch (erro) {
        lista.innerHTML = `<p class="pedidos-estado msg error">${esc(erro.message)}</p>`;
    }
}

// O aceite só abre o chat com o conversaId confirmado pelo backend; a recusa apenas recarrega os pedidos recebidos.
async function atualizarStatusSolicitacao(
    solicitacaoId,
    status
) {
    if (
        status === "recusada" &&
        !await confirmarAcao(
            "Deseja recusar esta solicitação?"
        )
    ) {
        return;
    }

    try {
        const resposta =
            await api(
                `/solicitacoes/${solicitacaoId}/status`,
                {
                    method: "PUT",
                    headers: authHeaders(),
                    body: JSON.stringify({
                        status
                    })
                }
            );

        if (
            status === "aceita" &&
            resposta.conversaId
        ) {
            location.href =
                `chat.html?conversa=${encodeURIComponent(
                    resposta.conversaId
                )}`;

            return;
        }

        await carregarSolicitacoesRecebidas();
    } catch (erro) {
        avisar(erro.message);
    }
}

// A API limita os resultados à conta; o parâmetro item filtra essa lista para facilitar o registro de entrega.
async function carregarMinhasConversas() {
    const lista =
        document.getElementById(
            "listaConversas"
        );

    if (!lista) {
        return;
    }

    try {
        const todasConversas =
            await api(
                "/conversas/minhas",
                {
                    headers:
                        authHeaders(false)
                }
            );

        const itemId = new URLSearchParams(location.search).get('item');
        const conversas = itemId ? todasConversas.filter(c => String(c.item_id) === itemId) : todasConversas;
        if (conversas.length === 0) {
            lista.innerHTML = itemId
                ? '<p class="conversas-vazio">Este item ainda não tem conversas. Aceite uma <a href="solicitacoes.html">solicitação recebida</a> para conversar.</p>'
                : '<p class="conversas-vazio">Você ainda não tem conversas iniciadas.</p>';
            return;
        }

        lista.innerHTML = conversas.map(conversa => {
            const naoLidas = Number(conversa.mensagens_nao_lidas) || 0;
            const data = conversa.ultima_mensagem_em && new Date(conversa.ultima_mensagem_em);
            const horario = data && !Number.isNaN(data.getTime())
                ? data.toDateString() === new Date().toDateString()
                    ? data.toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'})
                    : data.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit', year:'numeric'})
                : '';
            return `
                <a class="conversa-item ${naoLidas > 0 ? 'conversa-nao-lida' : ''}" href="chat.html?conversa=${encodeURIComponent(conversa.id)}">
                    ${avatarConexao({foto_perfil: conversa.outro_usuario_foto})}
                    <span class="conversa-textos">
                        <strong>${esc(conversa.outro_usuario_nome || 'Participante')}</strong>
                        <span class="conversa-assunto">${esc(conversa.item_titulo || 'Doação')}</span>
                        <span class="conversa-previa">${esc(conversa.ultima_mensagem || 'Nenhuma mensagem ainda.')}</span>
                    </span>
                    <span class="conversa-meta">
                        ${horario ? `<time datetime="${data.toISOString()}">${horario}</time>` : ''}
                        ${naoLidas > 0 ? `<span class="conversa-contador" aria-label="${naoLidas} mensagens não lidas">${naoLidas > 99 ? '99+' : naoLidas}</span>` : '<span class="conversa-seta" aria-hidden="true">›</span>'}
                    </span>
                </a>`;
        }).join('');
    } catch (erro) {
        lista.innerHTML = `
            <p class="msg error">
                ${esc(erro.message)}
            </p>
        `;
    }
}

async function carregarMinhasSolicitacoes() {
    const lista = document.getElementById('listaMinhasSolicitacoes');
    if (!lista) return;

    try {
        const solicitacoes = await api('/solicitacoes/minhas', {headers:authHeaders(false)});
        if (!solicitacoes.length) {
            lista.innerHTML = '<section class="pedidos-estado"><h2>Nenhuma solicitação enviada</h2><p>Quando encontrar um item de que precisa, clique em “Tenho interesse” no anúncio.</p><a href="itens.html" class="btn">Ver itens disponíveis</a></section>';
            return;
        }

        lista.innerHTML = solicitacoes.map(pedido => renderCartaoSolicitacao(pedido)).join('');

        lista.querySelectorAll('[data-abrir-pedido]').forEach(botao => {
            botao.addEventListener('click', () => abrirConversaDaSolicitacao(botao.dataset.abrirPedido));
        });
        lista.querySelectorAll('[data-cancelar-pedido]').forEach(botao => {
            botao.addEventListener('click', () => cancelarSolicitacao(botao.dataset.cancelarPedido));
        });
    } catch (erro) {
        lista.innerHTML = `<p class="pedidos-estado msg error">${esc(erro.message)}</p>`;
    }
}

// O POST recupera ou cria a conversa da solicitação aceita, sem depender de um ID de conversa guardado no navegador.
async function abrirConversaDaSolicitacao(
    solicitacaoId
) {
    try {
        const resposta =
            await api(
                `/conversas/solicitacao/${solicitacaoId}`,
                {
                    method: "POST",
                    headers: authHeaders()
                }
            );

        location.href =
            `chat.html?conversa=${encodeURIComponent(
                resposta.conversaId
            )}`;
    } catch (erro) {
        avisar(erro.message);
    }
}

async function cancelarSolicitacao(
    solicitacaoId
) {
    if (
        !await confirmarAcao(
            "Deseja cancelar esta solicitação?"
        )
    ) {
        return;
    }

    try {
        await api(
            `/solicitacoes/${solicitacaoId}`,
            {
                method: "DELETE",
                headers: authHeaders(false)
            }
        );

        await carregarMinhasSolicitacoes();
    } catch (erro) {
        avisar(erro.message);
    }
}

async function carregarPainelAdmin() {
    const lista =
        document.getElementById(
            "listaDenunciasAdmin"
        );

    if (!lista) {
        return;
    }

    try {
        const denuncias =
            await api(
                "/admin/denuncias",
                {
                    headers: authHeaders(false)
                }
            );

        if (denuncias.length === 0) {
            lista.innerHTML = `
                <p>
                    Nenhuma denúncia registrada.
                </p>
            `;

            return;
        }

        lista.innerHTML =
            denuncias
                .map(
                    denuncia => `
                        <article class="solicitacao">
                            <h2>
                                Denúncia #${denuncia.id}
                            </h2>

                            <p>
                                <strong>Denunciante:</strong>
                                ${esc(denuncia.nome_denunciante)}
                            </p>

                            <p>
                                <strong>Tipo:</strong>
                                ${esc(denuncia.tipo)}
                            </p>

                            <p>
                                <strong>Alvo:</strong>
                                ${esc(
                                    denuncia.alvo_descricao ||
                                    "Conteúdo removido"
                                )}
                            </p>

                            <p>
                                <strong>Relato:</strong>
                                ${esc(denuncia.motivo)}
                            </p>

                            <label
                                for="statusDenuncia${denuncia.id}"
                            >
                                Situação
                            </label>

                            <select
                                class="input"
                                id="statusDenuncia${denuncia.id}"
                            >
                                ${[
                                    "pendente",
                                    "em análise",
                                    "resolvida",
                                    "rejeitada"
                                ]
                                    .map(
                                        status => `
                                            <option
                                                value="${status}"
                                                ${
                                                    status === denuncia.status
                                                        ? "selected"
                                                        : ""
                                                }
                                            >
                                                ${status}
                                            </option>
                                        `
                                    )
                                    .join("")}
                            </select>

                            <button
                                class="btn secondary"
                                type="button"
                                onclick="atualizarStatusDenunciaAdmin(${denuncia.id})"
                            >
                                Salvar situação
                            </button>

                            ${
                                denuncia.tipo_referencia === "item"
                                    ? `
                                        <button
                                            class="btn danger"
                                            type="button"
                                            onclick="removerItemDenunciado(
                                                ${denuncia.referencia_id}
                                            )"
                                        >
                                            Remover item
                                        </button>
                                    `
                                    : ""
                            }

                            ${
                                denuncia.tipo_referencia === "comentario"
                                    ? `
                                        <button
                                            class="btn danger"
                                            type="button"
                                            onclick="removerComentarioDenunciado(
                                                ${denuncia.referencia_id}
                                            )"
                                        >
                                            Remover comentário
                                        </button>
                                    `
                                    : ""
                            }
                        </article>
                    `
                )
                .join("");
    } catch (erro) {
        lista.innerHTML = `
            <p class="msg error">
                ${esc(erro.message)}
            </p>
        `;
    }
}

async function removerComentarioDenunciado(
    comentarioId
) {
    if (
        !await confirmarAcao(
            "Deseja remover este comentário e suas respostas?"
        )
    ) {
        return;
    }

    try {
        await api(
            `/admin/comentarios/${comentarioId}`,
            {
                method: "DELETE",
                headers: authHeaders(false)
            }
        );

        await carregarPainelAdmin();
    } catch (erro) {
        avisar(erro.message);
    }
}

async function removerItemDenunciado(
    itemId
) {
    if (
        !await confirmarAcao(
            "Deseja remover este item permanentemente?"
        )
    ) {
        return;
    }

    try {
        await api(
            `/admin/itens/${itemId}`,
            {
                method: "DELETE",
                headers: authHeaders(false)
            }
        );

        await carregarPainelAdmin();
    } catch (erro) {
        avisar(erro.message);
    }
}

async function carregarUsuariosAdmin() {
    const lista =
        document.getElementById(
            "listaUsuariosAdmin"
        );

    if (!lista) {
        return;
    }

    try {
        const usuarios =
            await api(
                "/admin/usuarios",
                {
                    headers: authHeaders(false)
                }
            );

        if (usuarios.length === 0) {
            lista.innerHTML = `
                <p>
                    Nenhum usuário cadastrado.
                </p>
            `;

            return;
        }

        lista.innerHTML =
            usuarios
                .map(
                    usuario => `
                        <article class="solicitacao">
                            <h3>
                                ${esc(usuario.nome)}
                            </h3>

                            <p>
                                ${esc(usuario.email)}
                            </p>

                            <p>
                                ${esc(usuario.bairro || "")},
                                ${esc(usuario.cidade || "")}
                            </p>

                            <p>
                                <strong>Situação:</strong>
                                ${esc(usuario.status)}
                            </p>

                            ${
                                Number(usuario.administrador) === 1
                                    ? `
                                        <p>
                                            <strong>
                                                Conta administrativa
                                            </strong>
                                        </p>
                                    `
                                    : `
                                        <button
                                            class="btn ${
                                                usuario.status === "bloqueado"
                                                    ? "secondary"
                                                    : "danger"
                                            }"
                                            type="button"
                                            onclick="alterarStatusUsuarioAdmin(
                                                ${usuario.id},
                                                '${
                                                    usuario.status === "bloqueado"
                                                        ? "ativo"
                                                        : "bloqueado"
                                                }'
                                            )"
                                        >
                                            ${
                                                usuario.status === "bloqueado"
                                                    ? "Desbloquear usuário"
                                                    : "Bloquear usuário"
                                            }
                                        </button>
                                    `
                            }
                        </article>
                    `
                )
                .join("");
    } catch (erro) {
        lista.innerHTML = `
            <p class="msg error">
                ${esc(erro.message)}
            </p>
        `;
    }
}

async function alterarStatusUsuarioAdmin(
    usuarioId,
    status
) {
    const acao =
        status === "bloqueado"
            ? "bloquear"
            : "desbloquear";

    if (
        !await confirmarAcao(
            `Deseja ${acao} este usuário?`
        )
    ) {
        return;
    }

    try {
        await api(
            `/admin/usuarios/${usuarioId}/status`,
            {
                method: "PUT",
                headers: authHeaders(),
                body: JSON.stringify({ status })
            }
        );

        await carregarUsuariosAdmin();
    } catch (erro) {
        avisar(erro.message);
    }
}

async function atualizarStatusDenunciaAdmin(
    denunciaId
) {
    const campoStatus =
        document.getElementById(
            `statusDenuncia${denunciaId}`
        );

    if (!campoStatus) {
        return;
    }

    try {
        await api(
            `/admin/denuncias/${denunciaId}/status`,
            {
                method: "PUT",
                headers: authHeaders(),
                body: JSON.stringify({
                    status: campoStatus.value
                })
            }
        );

        await carregarPainelAdmin();
    } catch (erro) {
        avisar(erro.message);
    }
}

// Item e categorias são independentes e carregam juntos; a tela confere a autoria antes de preencher a edição.
async function carregarEdicaoItem() {
    const itemId =
        new URLSearchParams(
            location.search
        ).get("id");

    const formulario =
        document.getElementById(
            "formEditarItem"
        );

    if (!itemId || !formulario) {
        return;
    }

    try {
        const [item, categorias] =
            await Promise.all([
                api(`/itens/${itemId}`, {
                    headers: authHeaders(false)
                }),
                api("/itens/categorias")
            ]);

        const usuario = JSON.parse(
            sessionStorage.getItem(
                "usuario"
            ) || "{}"
        );

        if (
            String(usuario.id) !==
            String(item.usuario_id)
        ) {
            avisar("Você não tem permissão para editar este item.", true);

            location.href =
                `item.html?id=${encodeURIComponent(itemId)}`;

            return;
        }

        document.getElementById("titulo").value =
            item.titulo || "";

        document.getElementById("descricao").value =
            item.descricao || "";

        configurarCategoriasItem(categorias, item.categoria_id);

        document.getElementById("estado").value =
            item.estado;

        document.getElementById("cidade").value =
            item.cidade || "";

        document.getElementById("estadoLocal").value =
            item.estado_local || "";

        document.getElementById("bairro").value =
            item.bairro || "";

        renderizarImagensEdicao(
            itemId,
            item.imagens || []
        );

        document.getElementById(
            "botaoAdicionarImagens"
        ).addEventListener(
            "click",
            () => adicionarImagensEdicao(itemId)
        );

        formulario.addEventListener(
            "submit",
            evento => {
                evento.preventDefault();
                salvarEdicaoItem(itemId);
            }
        );
    } catch (erro) {
        avisar(erro.message, true);
        location.href = "index.html";
    }
}

function renderizarImagensEdicao(
    itemId,
    imagens
) {
    const lista = document.getElementById(
        "imagensEdicao"
    );
    const quantidade = document.getElementById(
        "quantidadeImagensEdicao"
    );
    const botaoAdicionar = document.getElementById(
        "botaoAdicionarImagens"
    );

    if (!lista || !quantidade || !botaoAdicionar) {
        return;
    }

    const imagensValidas = Array.isArray(imagens)
        ? imagens.filter(imagem => imagem.caminho_imagem)
        : [];

    quantidade.textContent =
        `${imagensValidas.length} de 5 imagens adicionadas.`;

    lista.innerHTML = imagensValidas.length
        ? imagensValidas.map((imagem, indice) => `
            <div class="imagem-edicao">
                <img
                    src="${API}/uploads/${encodeURIComponent(imagem.caminho_imagem)}"
                    alt="Imagem ${indice + 1} do item"
                >
                <button
                    type="button"
                    data-excluir-imagem="${Number(imagem.id)}"
                >
                    Remover
                </button>
            </div>
        `).join("")
        : "<p class=\"small\">Nenhuma imagem adicionada.</p>";

    botaoAdicionar.disabled = imagensValidas.length >= 5;

    lista.querySelectorAll("[data-excluir-imagem]").forEach(botao => {
        botao.addEventListener(
            "click",
            () => excluirImagemEdicao(
                itemId,
                Number(botao.dataset.excluirImagem)
            )
        );
    });
}

// Envia apenas as novas imagens e relê o item para atualizar a galeria com os nomes efetivamente gravados pela API.
async function adicionarImagensEdicao(itemId) {
    const campo = document.getElementById(
        "novasImagens"
    );
    const arquivos = Array.from(campo?.files || []);

    if (arquivos.length === 0) {
        avisar("Escolha ao menos uma imagem para adicionar.");
        return;
    }

    const imagensAtuais = document.querySelectorAll(
        "[data-excluir-imagem]"
    ).length;

    if (imagensAtuais + arquivos.length > 5) {
        avisar("O item pode ter no máximo 5 imagens.");
        return;
    }

    const formulario = new FormData();

    arquivos.forEach(arquivo => {
        formulario.append("imagem", arquivo);
    });

    try {
        await api(
            `/itens/${itemId}/imagens`,
            {
                method: "POST",
                headers: authHeaders(false),
                body: formulario
            }
        );

        const itemAtualizado = await api(`/itens/${itemId}`, {headers: authHeaders(false)});
        renderizarImagensEdicao(itemId, itemAtualizado.imagens || []);
        campo.value = '';
        campo.dispatchEvent(new Event('change'));
    } catch (erro) {
        avisar(erro.message);
    }
}

async function excluirImagemEdicao(
    itemId,
    imagemId
) {
    if (!Number.isInteger(imagemId) || imagemId <= 0) {
        avisar("Não foi possível identificar esta imagem.");
        return;
    }

    if (!await confirmarAcao("Deseja remover esta imagem do item?")) {
        return;
    }

    try {
        await api(
            `/itens/${itemId}/imagens/${imagemId}`,
            {
                method: "DELETE",
                headers: authHeaders()
            }
        );

        const itemAtualizado = await api(`/itens/${itemId}`, {headers: authHeaders(false)});
        renderizarImagensEdicao(itemId, itemAtualizado.imagens || []);
    } catch (erro) {
        avisar(erro.message);
    }
}

// O JSON informa se as coordenadas devem mudar, ser removidas ou permanecer como estavam; as fotos usam endpoints separados.
async function salvarEdicaoItem(itemId) {
    try {
        const atualizarLocalizacao =
            document.getElementById(
                "atualizarLocalizacao"
            ).checked;
        const removerLocalizacao =
            document.getElementById(
                "removerLocalizacao"
            ).checked;

        if (
            atualizarLocalizacao &&
            removerLocalizacao
        ) {
            throw new Error(
                "Escolha entre atualizar ou remover a localização aproximada."
            );
        }

        const dados = {
            titulo:
                document.getElementById(
                    "titulo"
                ).value.trim(),
            descricao:
                document.getElementById(
                    "descricao"
                ).value.trim(),
            categoria_id: Number(categoriaSelecionadaItem()),
            estado:
                document.getElementById(
                    "estado"
                ).value,
            cidade:
                document.getElementById(
                    "cidade"
                ).value.trim(),
            estado_local:
                document.getElementById(
                    "estadoLocal"
                ).value.trim().toUpperCase(),
            bairro:
                document.getElementById(
                    "bairro"
                ).value.trim(),
            atualizar_localizacao:
                atualizarLocalizacao,
            remover_localizacao:
                removerLocalizacao
        };

        if (atualizarLocalizacao) {
            const localizacao =
                await obterLocalizacaoAproximada();

            dados.latitude = localizacao.latitude;
            dados.longitude = localizacao.longitude;
        }

        await api(
            `/itens/${itemId}`,
            {
                method: "PUT",
                headers: authHeaders(),
                body: JSON.stringify(dados)
            }
        );

        location.href =
            `item.html?id=${encodeURIComponent(itemId)}`;
    } catch (erro) {
        avisar(erro.message);
    }
}

async function excluirItem(itemId) {
    if (
        !await confirmarAcao(
            "Deseja excluir este item permanentemente?"
        )
    ) {
        return;
    }

    try {
        await api(
            `/itens/${itemId}`,
            {
                method: "DELETE",
                headers: authHeaders(false)
            }
        );

        location.href = "index.html";
    } catch (erro) {
        avisar(erro.message);
    }
}


function avatarConexao(usuario) {
    const icone = '<ion-icon name="person-circle-outline" aria-hidden="true"></ion-icon>';
    return '<span class="conexao-avatar">' + icone + (usuario.foto_perfil ? '<img src="' + API + '/uploads/' + encodeURIComponent(usuario.foto_perfil) + '" alt="" onerror="this.remove()" onload="this.previousElementSibling.hidden=true">' : '') + '</span>';
}

// Cria prévias locais sem upload e libera as URLs temporárias ao trocar a seleção para não acumular imagens na memória.
function prepararSeletoresFotos() {
    document.querySelectorAll('input[type="file"]').forEach(campo => {
        if (campo.dataset.previewPronto) return;
        campo.dataset.previewPronto = 'true';
        const area = document.createElement('div'); area.className = 'upload-selecao';
        const status = document.createElement('span'); status.className = 'upload-status'; status.setAttribute('role','status');
        const alvo = campo.closest('.publicar-upload') || campo;
        alvo.insertAdjacentElement('afterend', status); status.insertAdjacentElement('afterend', area);
        let urls = [];
        const atualizarPrevia = () => {
            urls.forEach(url => URL.revokeObjectURL(url)); urls = []; area.replaceChildren();
            const arquivos = [...campo.files];
            const erro = arquivos.length > (campo.multiple ? 5 : 1) ? 'Selecione no máximo ' + (campo.multiple ? 5 : 1) + ' imagem(ns).' : arquivos.some(f => f.size > 5*1024*1024) ? 'Cada imagem deve ter no máximo 5 MB.' : arquivos.some(f => !/\.(jpe?g|png|webp)$/i.test(f.name)) ? 'Escolha imagens JPG, PNG ou WEBP.' : '';
            campo.setCustomValidity(erro); status.classList.toggle('erro', Boolean(erro));
            status.textContent = erro || (arquivos.length ? arquivos.length + ' imagem(ns) selecionada(s): ' + arquivos.map(f => f.name).join(', ') : 'Nenhuma imagem selecionada.');
            if (erro) return;
            arquivos.forEach((f, indice) => {
                const img = document.createElement('img'); img.className='upload-miniatura'; img.alt='Prévia de ' + f.name;
                img.src=URL.createObjectURL(f); urls.push(img.src);
                if (campo.closest('#formItem')) {
                    const miniatura = document.createElement('div'); miniatura.className = 'upload-miniatura-container';
                    const remover = document.createElement('button');
                    remover.type = 'button'; remover.className = 'upload-remover';
                    remover.setAttribute('aria-label', 'Remover foto ' + f.name);
                    remover.textContent = '×';
                    remover.addEventListener('click', () => {
                        const restantes = new DataTransfer();
                        [...campo.files].forEach((arquivo, i) => { if (i !== indice) restantes.items.add(arquivo); });
                        campo.files = restantes.files;
                        atualizarPrevia();
                    });
                    miniatura.append(img, remover); area.appendChild(miniatura);
                } else {
                    area.appendChild(img);
                }
            });
        };
        campo.addEventListener('change', atualizarPrevia);
    });
}
document.addEventListener('DOMContentLoaded', () => {
    prepararSeletoresFotos();
    new MutationObserver(prepararSeletoresFotos).observe(document.body, {childList:true, subtree:true});
    const form = document.getElementById('formSuporte');
    form?.addEventListener('submit', async evento => {
        evento.preventDefault();
        const status = document.getElementById('statusSuporte'); const botao = form.querySelector('button');
        botao.disabled = true; status.textContent='Enviando sua mensagem...';
        try {
            const dados = Object.fromEntries(new FormData(form));
            const resposta = await api('/suporte', {method:'POST', headers:authHeaders(), body:JSON.stringify(dados)});
            status.textContent=resposta.mensagem; form.reset();
        } catch(erro) { status.textContent=erro.message; }
        finally { botao.disabled=false; }
    });
});

async function limparNotificacoes() {
 if(!await confirmarAcao('Limpar todas as notificações?'))return;
 try{await api('/notificacoes',{method:'DELETE',headers:authHeaders(false)});await carregarNotificacoes();}catch(e){avisar(e.message);}
}
function prepararAjustesConta(){
    document.querySelectorAll('input[type="password"]').forEach(campo => {
        if (campo.closest('.campo-senha') || campo.dataset.olho) return;
        campo.dataset.olho = '1';
        const grupo = document.createElement('div');
        grupo.className = 'campo-senha campo-senha-dinamico';
        campo.before(grupo);
        grupo.append(campo);
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'botao-mostrar-senha t-icon-swap';
        botao.setAttribute('aria-label', 'Mostrar senha');
        botao.setAttribute('aria-pressed', 'false');
        botao.innerHTML = `<svg class="icone-olho icone-olho-aberto" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                    <svg class="icone-olho icone-olho-fechado" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2 12s3.5-7 10-7c2.1 0 3.9.7 5.4 1.7M22 12s-3.5 7-10 7c-2.1 0-3.9-.7-5.4-1.7"></path>
                        <path d="M3 3l18 18"></path>
                    </svg>`;
        botao.addEventListener('click', () => {
            const mostrar = campo.type === 'password';
            campo.type = mostrar ? 'text' : 'password';
            botao.classList.toggle('senha-visivel', mostrar);
            botao.setAttribute('aria-pressed', String(mostrar));
            botao.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
        });
        grupo.append(botao);
    });
 document.querySelectorAll('.gerenciar-opcoes').forEach(el=>{if(el.dataset.ordenado)return;el.dataset.ordenado='1';const botoes=[...el.children];botoes.sort((a,b)=>{const ordem=t=>t.includes('Editar')?0:t.includes('entrega')?1:t.includes('disponível')?2:t.includes('Reservar')?2:t.includes('doado')?3:t.includes('Cancelar')?4:5;return ordem(a.textContent)-ordem(b.textContent);});botoes.forEach(b=>el.append(b));});
}

function formatarLocalRetirada(local) {
    return [local.bairro, [local.cidade, local.estado].filter(Boolean).join(' – ')].filter(Boolean).join(', ');
}

function formularioEndereco() {
    return `
        <form id="salvarEnderecoForm" class="endereco-form">
            <h3>Adicionar local de retirada</h3>
            <div class="endereco-form-campos">
                <label class="endereco-apelido">Nome do local
                    <input class="input" name="apelido" placeholder="Ex.: Trabalho" maxlength="50" required>
                </label>
                <label>Cidade<input class="input" name="cidade" minlength="2" maxlength="100" required></label>
                <label>UF<input class="input" name="estado" maxlength="2" pattern="[A-Za-z]{2}" placeholder="SP" required></label>
                <label>Bairro<input class="input" name="bairro" minlength="2" maxlength="100" required></label>
            </div>
            <label class="endereco-padrao"><input type="checkbox" name="favorito"> Usar este local como padrão ao publicar</label>
            <button type="submit" class="btn">Salvar local</button>
            <p role="status"></p>
        </form>
    `;
}

// Após salvar, remover ou escolher o padrão, relê os locais da conta para reconstruir a lista com o estado do banco.
async function carregarEnderecosUI(mensagem = '') {
    const area = document.getElementById('enderecosSalvos');
    if (!area) return;

    try {
        const lista = await api('/enderecos', { headers: authHeaders(false) });
        const locais = lista.map(local => `
            <article class="endereco-card">
                <div>
                    <strong>${esc(local.apelido)}</strong>
                    ${local.favorito ? '<span class="endereco-etiqueta">Padrão</span>' : ''}
                    <p>${esc(formatarLocalRetirada(local))}</p>
                </div>
                <div class="endereco-card-acoes">
                    <button type="button" class="btn secondary" data-padrao="${esc(local.id)}" data-favorito="${!local.favorito}">${local.favorito ? 'Usar local do perfil como padrão' : 'Tornar padrão'}</button>
                    <button type="button" class="btn secondary" data-remover="${esc(local.id)}">Remover</button>
                </div>
            </article>
        `).join('');
        area.innerHTML = `
            <p class="small" role="status">${esc(mensagem)}</p>
            ${locais || '<p class="small">Quando você não escolhe um favorito como padrão, a publicação usa a região do perfil.</p>'}
            ${formularioEndereco()}
        `;

        area.querySelectorAll('[data-padrao], [data-remover]').forEach(botao => {
            botao.addEventListener('click', async () => {
                const remover = Boolean(botao.dataset.remover);
                if (remover && !await confirmarAcao('Remover este local de retirada?')) return;
                const id = encodeURIComponent(botao.dataset.remover || botao.dataset.padrao);
                const opcoes = remover
                    ? { method: 'DELETE', headers: authHeaders(false) }
                    : { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ favorito: botao.dataset.favorito === 'true' }) };
                botao.disabled = true;
                try {
                    await api('/enderecos/' + id + (remover ? '' : '/padrao'), opcoes);
                    await carregarEnderecosUI(remover ? 'Local removido.' : 'Local padrão atualizado.');
                } catch (erro) {
                    area.querySelector('[role="status"]').textContent = erro.message;
                } finally {
                    botao.disabled = false;
                }
            });
        });

        area.querySelector('form').addEventListener('submit', async evento => {
            evento.preventDefault();
            const form = evento.currentTarget;
            const dados = Object.fromEntries(new FormData(form));
            dados.favorito = form.elements.favorito.checked;
            const salvar = form.querySelector('button[type="submit"]');
            salvar.disabled = true;
            try {
                await api('/enderecos', { method: 'POST', headers: authHeaders(), body: JSON.stringify(dados) });
                await carregarEnderecosUI('Local salvo.');
            } catch (erro) {
                form.querySelector('[role="status"]').textContent = erro.message;
            } finally {
                salvar.disabled = false;
            }
        });
    } catch {
        area.textContent = 'Não foi possível carregar os locais de retirada.';
    }
}
document.addEventListener('DOMContentLoaded',()=>{prepararAjustesConta();new MutationObserver(prepararAjustesConta).observe(document.body,{childList:true,subtree:true});});

function exibirAvisoPrivacidade() {
 if (document.querySelector('.privacidade-aviso')) return;
 const aviso=document.createElement('aside');aviso.className='privacidade-aviso';aviso.setAttribute('aria-label','Privacidade e armazenamento');aviso.innerHTML='<strong>Sua privacidade importa</strong><p>Usamos armazenamento no navegador para login e funcionamento do site. Esta versão não possui rastreadores próprios de publicidade ou estatística.</p><p><a href="privacidade.html">Privacidade</a> · <a href="cookies.html">Como funciona o armazenamento</a></p><button type="button" class="btn">Entendi</button>';document.body.append(aviso);aviso.querySelector('button').onclick=()=>{localStorage.setItem('doese_aviso_privacidade_v1','ciente');aviso.remove();};
}
document.addEventListener('DOMContentLoaded',()=>{
 if(window.self!==window.top)return;
 if (document.getElementById('nav')) {
     renderFooter();
 } else {
     const links = document.createElement('footer');
     links.className = 'privacidade-links';
     links.innerHTML = '<a href="privacidade.html">Privacidade e LGPD</a> · <a href="cookies.html">Cookies e armazenamento</a>';
     document.body.append(links);
 }
 if(!localStorage.getItem('doese_aviso_privacidade_v1')) exibirAvisoPrivacidade();
});
