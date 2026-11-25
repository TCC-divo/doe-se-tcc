const marcaHome = 'uploads/simbolo-doese-transparente.png';

async function carregarDoacoesHome() {
    const vitrine = document.getElementById('doacoesHome');
    const estado = vitrine.querySelector('[role="status"]');
    const localizacaoPendente = obterLocalizacaoAproximada({ somentePermissaoConcedida: true });

    try {
        // O catálogo devolve as doações disponíveis, da mais recente para a mais antiga.
        const itens = await api('/itens', {headers: authHeaders(false)});
        const recentes = itens;

        if (!recentes.length) {
            estado.textContent = 'Ainda não há doações disponíveis.';
            return;
        }

        const lista = document.createElement('ul');
        lista.className = 'inicio-doacoes';
        lista.id = 'listaDoacoes';
        lista.classList.toggle('tem-continuidade', recentes.length > 4);
        lista.setAttribute('role', 'list');
        lista.innerHTML = recentes.map(item => {
            const cidade = [item.cidade, item.estado_local].filter(Boolean).join(' – ');
            const local = [item.bairro, cidade].filter(Boolean).join(' · ');
            const imagem = item.imagem ? `${API}/uploads/${encodeURIComponent(item.imagem)}` : marcaHome;

            return `
                <li data-item-id="${encodeURIComponent(item.id)}">
                    <a class="inicio-doacao" href="item.html?id=${encodeURIComponent(item.id)}">
                        <div class="inicio-doacao-foto">
                            <img src="${esc(imagem)}" alt="" loading="lazy" ${item.imagem ? '' : 'data-sem-foto'}>
                        </div>
                        <div class="inicio-doacao-detalhes">
                            ${item.categoria ? `<p class="inicio-doacao-categoria">${esc(item.categoria)}</p>` : ''}
                            <h3>${esc(item.titulo)}</h3>
                            ${local ? `<p class="inicio-doacao-local">${esc(local)}</p>` : ''}
                        </div>
                    </a>
                </li>
            `;
        }).join('');

        lista.querySelectorAll('img:not([data-sem-foto])').forEach(foto => {
            foto.addEventListener('error', () => {
                foto.dataset.semFoto = '';
                foto.src = marcaHome;
            }, { once: true });
        });
        estado.textContent = '';
        vitrine.append(lista);
        const controles = document.querySelector('.inicio-vitrine-controles');
        const anterior = controles.querySelector('[data-vitrine-anterior]');
        const proximo = controles.querySelector('[data-vitrine-proximo]');
        const atualizarControles = () => {
            const limite = Math.max(0, lista.scrollWidth - lista.clientWidth);
            controles.hidden = limite <= 1;
            anterior.disabled = lista.scrollLeft <= 1;
            proximo.disabled = lista.scrollLeft >= limite - 1;
        };
        let animacaoVitrine = 0;
        const interromperAnimacao = () => {
            cancelAnimationFrame(animacaoVitrine);
            animacaoVitrine = 0;
            lista.style.scrollSnapType = '';
        };
        // Move um card por vez, suspendendo o scroll-snap durante a animação; gestos manuais podem interrompê-la.
        const mover = direcao => {
            const passo = lista.querySelector('li').getBoundingClientRect().width + parseFloat(getComputedStyle(lista).columnGap);
            const inicio = lista.scrollLeft;
            const destino = Math.max(0, Math.min(lista.scrollWidth - lista.clientWidth, inicio + direcao * passo));
            interromperAnimacao();
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
                lista.scrollTo({ left: destino, behavior: 'instant' });
                return;
            }
            lista.style.scrollSnapType = 'none';
            let comeco;
            const animar = tempo => {
                if (comeco === undefined) comeco = tempo;
                const progresso = Math.min((tempo - comeco) / 600, 1);
                const suave = 1 - Math.pow(1 - progresso, 3);
                lista.scrollLeft = inicio + (destino - inicio) * suave;
                if (progresso < 1) animacaoVitrine = requestAnimationFrame(animar);
                else interromperAnimacao();
            };
            animacaoVitrine = requestAnimationFrame(animar);
        };
        anterior.addEventListener('click', () => mover(-1));
        proximo.addEventListener('click', () => mover(1));
        lista.addEventListener('scroll', atualizarControles, { passive: true });
        lista.addEventListener('pointerdown', interromperAnimacao, { passive: true });
        lista.addEventListener('wheel', interromperAnimacao, { passive: true });
        if (window.ResizeObserver) new ResizeObserver(atualizarControles).observe(lista);
        else window.addEventListener('resize', atualizarControles);
        atualizarControles();
        // A vitrine já está visível. Se houver permissão prévia, uma segunda consulta acrescenta as distâncias sem recriar os cards.
        const localizacao = await localizacaoPendente;
        if (!localizacao || !lista.isConnected) return;
        try {
            const parametros = new URLSearchParams({ latitude: localizacao.latitude, longitude: localizacao.longitude });
            const itensComDistancia = await api('/itens?' + parametros.toString(), {headers: authHeaders(false)});
            const cartoes = new Map([...lista.querySelectorAll('[data-item-id]')].map(cartao => [cartao.dataset.itemId, cartao]));
            for (const item of itensComDistancia) {
                const cartao = cartoes.get(encodeURIComponent(item.id));
                if (!item.faixa_distancia || !cartao || cartao.querySelector('.inicio-doacao-distancia')) continue;
                const distancia = document.createElement('p');
                distancia.className = 'inicio-doacao-distancia';
                distancia.textContent = `${item.faixa_distancia} de você`;
                cartao.querySelector('.inicio-doacao-detalhes').append(distancia);
            }
        } catch (erro) {
            console.error('Não foi possível calcular a distância aproximada:', erro);
        }
    } catch {
        estado.textContent = 'Não foi possível carregar as doações agora.';
    }
}

async function carregarCategoriasHome() {
    const area = document.getElementById('homeCategorias');
    const estado = area.querySelector('.inicio-estado');

    try {
        const categorias = await api('/itens/categorias');
        const fotografias = new Map([
            ['eletrodomésticos', 'uploads/categoria-soft-31352262.jpg'],
            ['outros', 'uploads/categoria-outros-31122083.jpg'],
            ['livros', 'uploads/categoria-soft-32024219.jpg'],
            ['móveis', 'uploads/categoria-moveis-30601088.jpg'],
            ['roupas', 'uploads/categoria-roupas-6461325.jpg']
        ]);
        const ordem = ['móveis', 'roupas', 'livros', 'eletrodomésticos', 'outros'];
        // As imagens são associadas aos nomes, mas os links usam os IDs reais das categorias principais retornadas pela API.
        const principais = categorias.filter(categoria => categoria.categoria_pai_id == null);
        principais.sort((a, b) => {
            const indiceA = ordem.indexOf(a.nome.trim().toLocaleLowerCase('pt-BR'));
            const indiceB = ordem.indexOf(b.nome.trim().toLocaleLowerCase('pt-BR'));
            const posicaoA = indiceA < 0 ? ordem.length - 1 : indiceA;
            const posicaoB = indiceB < 0 ? ordem.length - 1 : indiceB;
            if (posicaoA !== posicaoB) return posicaoA - posicaoB;
            if (indiceA === -1 && indiceB !== -1) return -1;
            if (indiceB === -1 && indiceA !== -1) return 1;
            return a.nome.localeCompare(b.nome, 'pt-BR');
        });

        if (!principais.length) {
            estado.textContent = 'Ainda não há categorias disponíveis.';
            return;
        }

        const cartoes = document.createDocumentFragment();
        for (const categoria of principais) {
            const arquivo = fotografias.get(categoria.nome.toLocaleLowerCase('pt-BR'));
            const link = document.createElement('a');
            link.className = 'home-categoria-card';
            link.href = `itens.html?categoria=${encodeURIComponent(categoria.id)}`;
            const imagem = document.createElement('div');
            imagem.className = 'home-categoria-imagem';

            const foto = document.createElement('img');
            foto.alt = '';
            foto.loading = 'lazy';
            if (categoria.nome.toLocaleLowerCase('pt-BR') === 'eletrodomésticos') foto.className = 'categoria-eletro-foto';
            if (arquivo) {
                foto.addEventListener('error', () => {
                    foto.dataset.semFoto = '';
                    foto.src = marcaHome;
                }, { once: true });
            } else {
                foto.dataset.semFoto = '';
            }
            foto.src = arquivo || marcaHome;
            imagem.append(foto);

            const rotulo = document.createElement('span');
            rotulo.className = 'home-categoria-rotulo';
            const nome = document.createElement('strong');
            nome.textContent = categoria.nome;
            rotulo.append(nome);
            link.append(imagem, rotulo);
            cartoes.append(link);
        }
        area.replaceChildren(cartoes);
    } catch {
        estado.textContent = 'Não foi possível carregar as categorias agora.';
    }
}

// A rolagem reduz o efeito de cinza na foto; requestAnimationFrame reúne eventos e respeita a preferência de movimento reduzido.
function configurarMovimentoHome() {
    const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
    const moldura = document.querySelector('[data-moment="picture-develops"]');
    const foto = moldura.querySelector('img');
    let agendado = false;
    function atualizarCor() {
        if (movimentoReduzido.matches) {
            foto.style.filter = '';
        } else {
            const topo = moldura.getBoundingClientRect().top;
            const progresso = Math.max(0, Math.min(1, (window.innerHeight * .8 - topo) / (window.innerHeight * .6)));
            foto.style.filter = `grayscale(${(1 - progresso).toFixed(3)})`;
        }
        agendado = false;
    }
    function agendar() {
        if (!agendado) { agendado = true; requestAnimationFrame(atualizarCor); }
    }
    window.addEventListener('scroll', agendar, { passive: true });
    window.addEventListener('resize', agendar);
    movimentoReduzido.addEventListener('change', agendar);
    atualizarCor();
}

function configurarGaleriaHome() {
    const area = document.getElementById('homeCategorias');
    const desktop = matchMedia('(hover: hover) and (min-width: 1051px)');
    function selecionar(indice) {
        area.querySelectorAll('.home-categoria-card').forEach((card, posicao) => {
            card.classList.toggle('is-ativa', posicao === indice);
        });
    }
    area.addEventListener('pointermove', evento => {
        if (!desktop.matches || evento.pointerType !== 'mouse') return;
        const cartoes = area.querySelectorAll('.home-categoria-card');
        if (!cartoes.length) return;
        const limites = area.getBoundingClientRect();
        const indice = Math.min(cartoes.length - 1, Math.max(0, Math.floor((evento.clientX - limites.left) / limites.width * cartoes.length)));
        selecionar(indice);
    }, { passive: true });
    area.addEventListener('pointerleave', () => selecionar(-1));
    area.addEventListener('focusin', evento => {
        const cartoes = [...area.querySelectorAll('.home-categoria-card')];
        const indice = cartoes.indexOf(evento.target.closest('.home-categoria-card'));
        if (indice >= 0) selecionar(indice);
    });
    area.addEventListener('focusout', evento => {
        if (!area.contains(evento.relatedTarget)) selecionar(-1);
    });
    desktop.addEventListener('change', () => selecionar(-1));
}

function configurarAnimacaoComo() {
    if (!('IntersectionObserver' in window)) return;
    const alvos = document.querySelectorAll('.inicio-como .inicio-secao-titulo, .inicio-caminho, .inicio-final, .inicio-proposito-frase');
    const observador = new IntersectionObserver(entradas => {
        entradas.forEach(entrada => {
            if (!entrada.isIntersecting) return;
            entrada.target.classList.add('is-visivel');
            observador.unobserve(entrada.target);
        });
    }, { threshold: 0.2 });
    alvos.forEach(alvo => observador.observe(alvo));
}

// Mede a posição real de cada passo para sincronizar a linha de preenchimento com a entrada dos itens, inclusive ao redimensionar.
function configurarSequenciaPassos() {
    const listas = document.querySelectorAll('.inicio-passos');
    const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
    const atualizarLinhas = () => listas.forEach(lista => {
        const passos = lista.querySelectorAll('li');
        if (!passos.length) return;
        const primeiro = passos[0];
        const ultimo = passos[passos.length - 1];
        const altura = ultimo.offsetTop - primeiro.offsetTop;
        const duracao = 1800;
        lista.style.setProperty('--linha-inicio', (primeiro.offsetTop + 33) + 'px');
        lista.style.setProperty('--linha-altura', altura + 'px');
        lista.style.setProperty('--linha-duracao', duracao + 'ms');
        passos.forEach((passo, indice) => {
            const distancia = passo.offsetTop - primeiro.offsetTop;
            const atraso = indice === 0 || altura <= 0 ? 0 : Math.max(0, (distancia - 16) / altura * duracao);
            passo.style.setProperty('--preenchimento-atraso', Math.round(atraso) + 'ms');
        });
    });
    atualizarLinhas();
    if ('ResizeObserver' in window) {
        const dimensoes = new ResizeObserver(atualizarLinhas);
        listas.forEach(lista => dimensoes.observe(lista));
    } else {
        window.addEventListener('resize', atualizarLinhas);
    }
    if (movimentoReduzido.matches || !('IntersectionObserver' in window)) {
        listas.forEach(lista => lista.classList.add('passos-concluidos'));
        return;
    }
    const observador = new IntersectionObserver(entradas => entradas.forEach(entrada => {
        if (!entrada.isIntersecting) return;
        entrada.target.classList.add('passo-entrando');
        observador.unobserve(entrada.target);
    }), { threshold: 0.15 });
    listas.forEach(lista => {
        const passos = [...lista.querySelectorAll('li')];
        lista.classList.add('passos-animados');
        passos.forEach(passo => {
            passo.addEventListener('animationend', evento => {
                if (evento.target !== passo || evento.animationName !== 'passo-entrar') return;
                passo.classList.add('passo-concluido');
                if (passos.every(item => item.classList.contains('passo-concluido'))) {
                    lista.classList.add('passos-concluidos');
                }
            });
            observador.observe(passo);
        });
    });
    movimentoReduzido.addEventListener('change', evento => {
        if (!evento.matches) return;
        observador.disconnect();
        listas.forEach(lista => {
            lista.classList.remove('passos-animados');
            lista.classList.add('passos-concluidos');
        });
    });
}

// O CSS consome esta variável para ajustar a navbar conforme os primeiros 160 pixels de rolagem.
function configurarNavbarScroll() {
    let agendado = false;
    function atualizar() {
        document.documentElement.style.setProperty('--navbar-scroll-progress', Math.min(1, Math.max(0, window.scrollY / 160)).toFixed(3));
        agendado = false;
    }
    window.addEventListener('scroll', () => {
        if (!agendado) { agendado = true; requestAnimationFrame(atualizar); }
    }, { passive: true });
    atualizar();
}

document.addEventListener('DOMContentLoaded', () => {
    renderNav();
    configurarNavbarScroll();

    if (token()) {
        document.querySelectorAll('[data-home-doar]').forEach(link => {
            link.href = 'cadastrar-item.html';
        });
    }

    carregarDoacoesHome();
    carregarCategoriasHome();
    configurarMovimentoHome();
    configurarAnimacaoComo();
    configurarSequenciaPassos();
    configurarGaleriaHome();
}, { once: true });
