(() => {
  const $ = id => document.getElementById(id);
  const estado = { denuncias: null, usuarios: null, selecionada: null, origem: null, ocupada: false };
  const normalizar = valor => String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const statusClasse = valor => normalizar(valor).replace(/\s+/g, '-');
  const selo = valor => `<span class="admin-status ${esc(statusClasse(valor))}">${esc(valor || 'Não informado')}</span>`;
  const celula = (label, valor) => `<td data-label="${label}">${valor}</td>`;
  function renderDenuncias() {
    if (!estado.denuncias) return;
    const busca = normalizar($('buscaDenuncias').value.trim()), situacao = $('filtroDenuncia').value, tipo = $('tipoDenuncia').value;
    let lista = estado.denuncias.filter(d => (!situacao || d.status === situacao) && (!tipo || d.tipo === tipo) && normalizar([d.id,d.tipo,d.nome_denunciante,d.alvo_descricao,d.motivo].join(' ')).includes(busca));
    if ($('ordemDenuncia').value === 'recente') lista.sort((a,b) => b.id-a.id);
    if ($('ordemDenuncia').value === 'antigo') lista.sort((a,b) => a.id-b.id);
    $('contagemDenuncias').textContent = `${lista.length} de ${estado.denuncias.length} denúncias`;
    $('listaDenunciasAdmin').innerHTML = lista.length ? `<table class="admin-table"><thead><tr><th scope="col">Denúncia</th><th scope="col">Tipo</th><th scope="col">Denunciante</th><th scope="col">Conteúdo denunciado</th><th scope="col">Situação</th><th scope="col">Ação</th></tr></thead><tbody>${lista.map(d => `<tr>${celula('Denúncia',`#${esc(d.id)}`)}${celula('Tipo',`${d.tipo_referencia === 'conversa' ? 'Conversa · ' : ''}${esc(d.tipo)}`)}${celula('Denunciante',esc(d.nome_denunciante))}${celula('Conteúdo',esc(d.alvo_descricao || 'Conteúdo removido'))}${celula('Situação',selo(d.status))}${celula('Ação',`<button class="admin-action" data-detalhes="${Number(d.id)}" aria-label="Ver detalhes da denúncia ${Number(d.id)}">Ver detalhes</button>`)}</tr>`).join('')}</tbody></table>` : '<p class="admin-empty">Nenhuma denúncia encontrada.</p>';
  }
  function renderUsuarios() {
    if (!estado.usuarios) return;
    const busca = normalizar($('buscaUsuarios').value.trim()), situacao = $('filtroUsuario').value;
    const lista = estado.usuarios.filter(u => (!situacao || u.status === situacao) && normalizar([u.nome,u.email].join(' ')).includes(busca));
    $('contagemUsuarios').textContent = `${lista.length} de ${estado.usuarios.length} usuários`;
    $('listaUsuariosAdmin').innerHTML = lista.length ? `<table class="admin-table"><thead><tr><th scope="col">Usuário</th><th scope="col">E-mail</th><th scope="col">Situação</th><th scope="col">Perfil</th><th scope="col">Ação</th></tr></thead><tbody>${lista.map(u => `<tr>${celula('Usuário',esc(u.nome))}${celula('E-mail',esc(u.email))}${celula('Situação',selo(u.status))}${celula('Perfil',Number(u.administrador) === 1 ? 'Administrador' : 'Usuário')}${celula('Ação',Number(u.administrador) === 1 ? 'Protegida' : `<button class="admin-action ${u.status === 'bloqueado' ? '' : 'danger'}" data-usuario="${Number(u.id)}">${u.status === 'bloqueado' ? 'Reativar' : 'Bloquear'}</button>`)}</tr>`).join('')}</tbody></table>` : '<p class="admin-empty">Nenhum usuário encontrado.</p>';
  }
  async function carregarDenuncias() {
    try {
      estado.denuncias = await api('/admin/denuncias', {headers:authHeaders(false)});
      $('totalDenuncias').textContent = estado.denuncias.length;
      $('totalPendentes').textContent = estado.denuncias.filter(d => d.status === 'pendente').length;
      const atual = $('tipoDenuncia').value;
      $('tipoDenuncia').innerHTML = '<option value="">Todos os tipos</option>' + [...new Set(estado.denuncias.map(d => d.tipo).filter(Boolean))].sort().map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
      $('tipoDenuncia').value = atual;
      renderDenuncias();
    } catch(e) { $('listaDenunciasAdmin').textContent = e.message; }
  }
  async function carregarUsuarios() {
    try { estado.usuarios = await api('/admin/usuarios', {headers:authHeaders(false)}); $('totalUsuarios').textContent = estado.usuarios.length; renderUsuarios(); }
    catch(e) { $('listaUsuariosAdmin').textContent = e.message; }
  }
  function abrirDetalhes(id, origem) {
    const d = estado.denuncias.find(x => Number(x.id) === Number(id)); if (!d) return;
    estado.selecionada = d; estado.origem = origem;
    $('tituloDetalhes').textContent = `Denúncia #${d.id}`;
    $('conteudoDetalhes').innerHTML = `<dl class="admin-details"><dt>Tipo</dt><dd>${d.tipo_referencia === 'conversa' ? 'Conversa · ' : ''}${esc(d.tipo)}</dd><dt>Situação atual</dt><dd>${selo(d.status)}</dd><dt>Denunciante</dt><dd>${esc(d.nome_denunciante)}<br>${esc(d.email_denunciante || '')}</dd><dt>Conteúdo denunciado</dt><dd>${esc(d.alvo_descricao || 'Conteúdo removido')}</dd><dt>Relato</dt><dd>${esc(d.motivo)}</dd></dl><label for="statusDetalhes">Alterar situação</label><select id="statusDetalhes">${['pendente','em análise','resolvida','rejeitada'].map(s=>`<option value="${s}" ${s === d.status ? 'selected' : ''}>${s}</option>`).join('')}</select><div class="admin-drawer-actions"><button type="button" class="admin-action primary" id="salvarDenuncia">Salvar situação</button>${['item','comentario'].includes(d.tipo_referencia) && d.alvo_descricao ? `<button type="button" class="admin-action danger" id="removerConteudo">Remover ${d.tipo_referencia === 'item' ? 'item' : 'comentário'}</button>` : ''}</div><p class="admin-feedback" role="status" id="retornoDetalhes"></p>`;
    $('detalhesDenuncia').hidden = false; $('fecharDetalhes').focus();
  }
  function fecharDetalhes(forcar = false) { if (estado.ocupada && forcar !== true) return; $('detalhesDenuncia').hidden = true; estado.selecionada = null; if (estado.origem?.isConnected) estado.origem.focus(); else $('tab-denuncias').focus(); }
  async function salvar() {
    if (estado.ocupada || !estado.selecionada) return;
    const botao = $('salvarDenuncia'), id = estado.selecionada.id, status = $('statusDetalhes').value;
    estado.ocupada = true; botao.disabled = true; $('retornoDetalhes').textContent = 'Salvando...';
    try { await api(`/admin/denuncias/${id}/status`, {method:'PUT',headers:authHeaders(),body:JSON.stringify({status})}); estado.selecionada.status = status; renderDenuncias(); $('totalPendentes').textContent = estado.denuncias.filter(d => d.status === 'pendente').length; $('retornoDetalhes').textContent = 'Situação atualizada com sucesso.'; const dd = $('conteudoDetalhes').querySelectorAll('dd')[1]; dd.innerHTML = selo(status); }
    catch(e) { $('retornoDetalhes').textContent = e.message; }
    finally { estado.ocupada = false; botao.disabled = false; }
  }
  async function remover() {
    if (estado.ocupada || !estado.selecionada) return;
    const d=estado.selecionada, item=d.tipo_referencia === 'item', nome=item ? 'item' : 'comentário';
    if (!await confirmarAcao(item ? `O item #${d.referencia_id} será removido permanentemente.` : `O comentário #${d.referencia_id} e suas respostas serão removidos.`, {titulo:`Remover este ${nome}?`,confirmar:`Remover ${nome}`})) return;
    const botao=$('removerConteudo'); estado.ocupada=true; botao.disabled=true; $('retornoDetalhes').textContent='Removendo...';
    try { await api(`/admin/${item?'itens':'comentarios'}/${Number(d.referencia_id)}`,{method:'DELETE',headers:authHeaders(false)}); await carregarDenuncias(); fecharDetalhes(true); avisar(`${item?'Item':'Comentário'} removido com sucesso.`); }
    catch(e) { $('retornoDetalhes').textContent=e.message; }
    finally { estado.ocupada=false; botao.disabled=false; }
  }
  async function alterarUsuario(id, botao) {
    if (estado.ocupada) return;
    const u=estado.usuarios.find(x=>Number(x.id)===Number(id)); if (!u || Number(u.administrador)===1) return;
    const bloquear=u.status!=='bloqueado', verbo=bloquear?'Bloquear':'Reativar', status=bloquear?'bloqueado':'ativo';
    if (!await confirmarAcao(`${verbo} a conta de ${u.nome} (${u.email})?`,{titulo:`${verbo} usuário?`,confirmar:`${verbo} usuário`})) return;
    estado.ocupada=true; botao.disabled=true;
    try { await api(`/admin/usuarios/${Number(u.id)}/status`,{method:'PUT',headers:authHeaders(),body:JSON.stringify({status})}); u.status=status; renderUsuarios(); avisar(`Conta ${bloquear?'bloqueada':'reativada'} com sucesso.`); }
    catch(e) { avisar(e.message); }
    finally { estado.ocupada=false; botao.disabled=false; }
  }
  function selecionarAba(nome) { if (estado.ocupada && nome === 'usuarios' && !$('detalhesDenuncia').hidden) return; for(const aba of ['denuncias','usuarios']) { const ativa=aba===nome; $(`tab-${aba}`).setAttribute('aria-selected',String(ativa)); $(`tab-${aba}`).tabIndex=ativa?0:-1; $(`painel-${aba}`).hidden=!ativa; } if(nome==='usuarios' && !$('detalhesDenuncia').hidden) fecharDetalhes(); }
  document.addEventListener('DOMContentLoaded', () => {
    renderNav(); if (!requireLogin()) return;
    for(const nome of ['denuncias','usuarios']) { const tab=$(`tab-${nome}`); tab.addEventListener('click',()=>selecionarAba(nome)); tab.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const outro=nome==='denuncias'?'usuarios':'denuncias';selecionarAba(outro);$(`tab-${outro}`).focus();}}); }
    ['buscaDenuncias','filtroDenuncia','tipoDenuncia','ordemDenuncia'].forEach(id=>$(id).addEventListener('input',renderDenuncias));
    ['buscaUsuarios','filtroUsuario'].forEach(id=>$(id).addEventListener('input',renderUsuarios));
    $('listaDenunciasAdmin').addEventListener('click',e=>{const b=e.target.closest('[data-detalhes]');if(b)abrirDetalhes(b.dataset.detalhes,b);});
    $('listaUsuariosAdmin').addEventListener('click',e=>{const b=e.target.closest('[data-usuario]');if(b)alterarUsuario(b.dataset.usuario,b);});
    $('conteudoDetalhes').addEventListener('click',e=>{if(e.target.id==='salvarDenuncia')salvar();if(e.target.id==='removerConteudo')remover();});
    $('fecharDetalhes').addEventListener('click',fecharDetalhes);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('detalhesDenuncia').hidden&&!document.querySelector('dialog[open]'))fecharDetalhes();});
    carregarDenuncias(); carregarUsuarios();
  });
})();

