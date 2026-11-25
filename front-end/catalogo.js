function distanciaCatalogo(faixa) {
    return `<p class="small distancia-item"><ion-icon name="navigate-outline" aria-hidden="true"></ion-icon><span>${esc(faixa)} de você</span></p>`;
}

function cartaoCatalogo(item) {
    const id = encodeURIComponent(item.id);
    const imagem = item.imagem ? API + '/uploads/' + encodeURIComponent(item.imagem) : 'uploads/simbolo-doese-transparente.png';
    const titulo = esc(item.titulo);
    const local = esc([item.bairro, [item.cidade, item.estado_local].filter(Boolean).join(', ')].filter(Boolean).join(' · '));

    return `
        <article class="card catalogo-card" data-item-id="${id}">
            <a class="catalogo-card-imagem" href="item.html?id=${id}"><img src="${esc(imagem)}" alt="${titulo}"></a>
            <div class="catalogo-card-conteudo">
                <p class="catalogo-categoria">${esc(item.categoria || 'Sem categoria')}</p>
                <h3><a href="item.html?id=${id}">${titulo}</a></h3>
                <p class="small catalogo-localizacao"><ion-icon name="location-outline" aria-hidden="true"></ion-icon><span>${local}</span></p>
                ${item.faixa_distancia ? distanciaCatalogo(item.faixa_distancia) : ''}
            </div>
        </article>
    `;
}

async function listarItensCatalogo() {
    const grid = document.getElementById('lista');
    const contador = document.getElementById('contagemItens');
    const parametros = new URLSearchParams(location.search);
    parametros.delete('perto');

    // A listagem inicial não espera pela localização aproximada.
    const localizacaoPendente = obterLocalizacaoAproximada({ somentePermissaoConcedida: true });

    try {
        const itens = await api(parametros.size ? '/itens?' + parametros.toString() : '/itens', {headers: authHeaders(false)});
        const ordem = document.getElementById('ordenarItens').value;
        itens.sort((primeiro, segundo) => {
            if (ordem === 'titulo') return String(primeiro.titulo).localeCompare(String(segundo.titulo), 'pt-BR');
            if (ordem === 'proximos') return String(primeiro.faixa_distancia || '').localeCompare(String(segundo.faixa_distancia || ''), 'pt-BR');
            return Number(segundo.id) - Number(primeiro.id);
        });

        contador.textContent = itens.length === 1 ? '1 item' : `${itens.length} itens`;
        grid.innerHTML = itens.length ? itens.map(cartaoCatalogo).join('') : `
            <div class="catalogo-vazio">
                <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
                <h2>Nenhum item encontrado</h2>
                <p>Tente mudar os termos da busca ou limpar os filtros para ver outras doações.</p>
                <a class="btn secondary" href="itens.html">Limpar filtros</a>
            </div>
        `;
    } catch (erro) {
        contador.textContent = '';
        grid.innerHTML = `
            <div class="catalogo-vazio catalogo-erro">
                <ion-icon name="cloud-offline-outline" aria-hidden="true"></ion-icon>
                <h2>Não foi possível carregar os itens</h2>
                <p>${esc(erro.message)}</p>
                <button class="btn" type="button">Tentar novamente</button>
            </div>
        `;
        grid.querySelector('button').addEventListener('click', listarItensCatalogo);
        return;
    }

    // A consulta complementar só acrescenta a distância aos cards existentes, sem bloquear a primeira exibição da busca.
    const localizacao = await localizacaoPendente;
    if (!localizacao || !grid.isConnected) return;

    parametros.set('latitude', localizacao.latitude);
    parametros.set('longitude', localizacao.longitude);
    try {
        const itensComDistancia = await api('/itens?' + parametros.toString(), {headers: authHeaders(false)});
        const cartoes = new Map([...grid.querySelectorAll('[data-item-id]')].map(cartao => [cartao.dataset.itemId, cartao]));
        for (const item of itensComDistancia) {
            const cartao = cartoes.get(encodeURIComponent(item.id));
            if (!item.faixa_distancia || !cartao || cartao.querySelector('.distancia-item')) continue;

            cartao.querySelector('.catalogo-card-conteudo').insertAdjacentHTML('beforeend', distanciaCatalogo(item.faixa_distancia));
        }
    } catch (erro) {
        console.error('Não foi possível calcular a distância aproximada:', erro);
    }
}
// A URL guarda os filtros e a ordenação, permitindo compartilhar a busca e reconstruir os campos ao abrir a página.
async function configurarFiltrosCatalogo() {
    const form = document.getElementById('filtros');
    const parametros = new URLSearchParams(location.search);
    const categoriaNaUrl = parametros.get('categoria') || '';
    const ordenacao = document.getElementById('ordenarItens');
    const indicadorFiltros = document.getElementById('filtrosAtivos');
    const totalFiltros = ['nome', 'categoria', 'cidade', 'bairro'].filter(campo => parametros.get(campo)).length;
    if (indicadorFiltros && totalFiltros) {
        indicadorFiltros.textContent = String(totalFiltros);
        indicadorFiltros.hidden = false;
        indicadorFiltros.setAttribute('aria-label', `${totalFiltros} ${totalFiltros === 1 ? 'filtro ativo' : 'filtros ativos'}`);
    }

    for (const campo of ['nome', 'cidade', 'bairro']) {
        form.elements[campo].value = parametros.get(campo) || '';
    }
    if (parametros.has('ordem')) {
        ordenacao.value = parametros.get('ordem');
    }

    // Enquanto as categorias não chegam, conserva o ID da URL para não perder esse filtro ao enviar o formulário.
    let categoriasCarregadas = false;
    form.addEventListener('submit', evento => {
        evento.preventDefault();
        const novosFiltros = new URLSearchParams();
        for (const [campo, valor] of new FormData(form)) {
            if (valor) novosFiltros.set(campo, valor);
        }

        // A API usa o mesmo parâmetro para o ID da categoria principal ou da subcategoria.
        const categoria = categoriasCarregadas ? categoriaSelecionadaItem() : categoriaNaUrl;
        if (categoria) novosFiltros.set('categoria', categoria);
        if (ordenacao.value && parametros.has('ordem')) {
            novosFiltros.set('ordem', ordenacao.value);
        }
        location.href = novosFiltros.size ? 'itens.html?' + novosFiltros.toString() : 'itens.html';
    });

    ordenacao.addEventListener('change', () => {
        parametros.set('ordem', ordenacao.value);
        location.search = parametros.toString();
    });

    const categoria = document.getElementById('categoria');
    try {
        configurarCategoriasItem(await api('/itens/categorias'), categoriaNaUrl, { filtro: true });
        categoria.disabled = false;
        categoriasCarregadas = true;
    } catch {
        categoria.replaceChildren(new Option('Não foi possível carregar as categorias', ''));
    }
}

document.addEventListener('DOMContentLoaded', () => {
    renderNav();
    configurarFiltrosCatalogo();
    listarItensCatalogo();
});
