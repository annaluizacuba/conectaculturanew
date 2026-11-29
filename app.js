/* =============================================================
   Conecta Cultura — app.js
   Organizado em blocos: estado · utilitários · ícones · render
   de filtros · filtragem · render de cards · mapa · modal ·
   curadoria · formulários · inicialização.
   Nenhuma dependência externa.
   ============================================================= */
(function () {
  'use strict';

  const { CATEGORIES, REGIONS, ACCESSIBILITY_OPTIONS, EVENTS } = window.ConectaData;
  const $  = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  /* ---------- 1. Estado ---------- */
  const estado = {
    termo: '',
    categorias: new Set(),
    periodo: 'todos',
    dataInicio: null,
    dataFim: null,
    preco: 'todos',
    precoMax: 200,
    regioes: new Set(),
    local: '',
    acessibilidade: new Set(),
    distanciaMax: null,
    geoAtiva: false,
    ordenacao: 'relevancia',
    vista: 'lista',
    curadoria: 'hoje',
    favoritos: new Set(carregarFavoritos())
  };

  const PERIODOS = [
    { id: 'todos',        label: 'Qualquer data' },
    { id: 'hoje',         label: 'Hoje' },
    { id: 'amanha',       label: 'Amanhã' },
    { id: 'semana',       label: 'Esta semana' },
    { id: 'fimdesemana',  label: 'Este fim de semana' },
    { id: 'mes',          label: 'Este mês' },
    { id: 'personalizado',label: 'Intervalo personalizado' }
  ];

  /* ---------- 2. Utilitários ---------- */
  function carregarFavoritos() {
    try { return JSON.parse(localStorage.getItem('cc:favoritos') || '[]'); }
    catch (e) { return []; }
  }
  function salvarFavoritos() {
    try { localStorage.setItem('cc:favoritos', JSON.stringify([...estado.favoritos])); }
    catch (e) { /* navegação privada ou arquivo local: segue sem persistir */ }
  }

  const debounce = (fn, ms = 280) => {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  };

  const catLabel = id => (CATEGORIES.find(c => c.id === id) || {}).label || id;

  /* price: null = preço não divulgado na fonte (mostra "a confirmar"). */
  const precoConhecido = ev => ev.isFree || typeof ev.price === 'number';
  const fmtPreco = ev => {
    if (ev.isFree) return 'Gratuito';
    if (typeof ev.price !== 'number') return 'Preço a confirmar';
    return 'A partir de ' + ev.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  };

  const fmtData = (iso, comHora = true) => {
    const d = new Date(iso);
    const dia = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })
                 .replace('.', '').replace('-feira', '');
    return comHora ? `${dia} · ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : dia;
  };

  const inicioDoDia = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const fimDoDia    = d => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

  function janelaPeriodo(periodo) {
    const hoje = inicioDoDia(new Date());
    switch (periodo) {
      case 'hoje':   return [hoje, fimDoDia(hoje)];
      case 'amanha': {
        const a = new Date(hoje); a.setDate(a.getDate() + 1);
        return [a, fimDoDia(a)];
      }
      case 'semana': {
        const f = new Date(hoje); f.setDate(f.getDate() + 7);
        return [hoje, fimDoDia(f)];
      }
      case 'fimdesemana': {
        const dow = hoje.getDay();                 // 0 dom … 6 sáb
        const ateSabado = (6 - dow + 7) % 7;
        const sab = new Date(hoje); sab.setDate(sab.getDate() + ateSabado);
        const dom = new Date(sab);  dom.setDate(dom.getDate() + 1);
        return [inicioDoDia(sab), fimDoDia(dom)];
      }
      case 'mes': {
        const f = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
        return [hoje, fimDoDia(f)];
      }
      case 'personalizado':
        return [
          estado.dataInicio ? inicioDoDia(new Date(estado.dataInicio + 'T00:00')) : null,
          estado.dataFim    ? fimDoDia(new Date(estado.dataFim + 'T00:00'))       : null
        ];
      default: return [null, null];
    }
  }

  /* Paleta de capa por categoria: gera arte própria, nunca foto de evento real. */
  const PALETAS = {
    shows:      ['#6C2BD9', '#FF2E93', '#FF8A00'],
    teatro:     ['#3B1D8F', '#C22BD9', '#FF6B6B'],
    musical:    ['#FF2E93', '#FF8A00', '#FFC24B'],
    concerto:   ['#1E2A78', '#6C2BD9', '#FF2E93'],
    danca:      ['#D9006C', '#FF5E3A', '#FFC24B'],
    festival:   ['#FF8A00', '#FF2E93', '#6C2BD9'],
    exposicao:  ['#2B7FD9', '#6C2BD9', '#FF2E93'],
    cinema:     ['#161A3A', '#4B2BD9', '#FF6B9A'],
    literatura: ['#7A3E00', '#FF8A00', '#FFC24B'],
    infantil:   ['#00A3A3', '#5ED9A0', '#FFC24B']
  };
  const paleta = cat => PALETAS[cat] || PALETAS.shows;

  const ICONES = {
    music:'<circle cx="7" cy="17" r="3"/><circle cx="18" cy="15" r="3"/><path d="M10 17V5l11-2v12"/>',
    masks:'<path d="M3 5h8v8a4 4 0 0 1-8 0z"/><path d="M13 9h8v8a4 4 0 0 1-8 0z"/>',
    star:'<path d="M12 3l2.6 6.1 6.4.5-4.9 4.2 1.5 6.2L12 16.7 6.4 20l1.5-6.2L3 9.6l6.4-.5z"/>',
    note:'<circle cx="8" cy="18" r="3"/><path d="M11 18V4l9 3v9"/><circle cx="17" cy="16" r="3"/>',
    dance:'<circle cx="12" cy="4" r="2"/><path d="M12 6v6m0 0l-4 8m4-8l4 8M6 9l6 2 6-2"/>',
    flag:'<path d="M5 21V4m0 0h13l-3 4 3 4H5"/>',
    frame:'<rect x="3" y="4" width="18" height="14" rx="1"/><path d="M3 15l5-4 3 2 4-4 6 5"/>',
    film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16M16 4v16M3 12h18"/>',
    book:'<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z"/><path d="M20 4h-7a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7z"/>',
    kite:'<path d="M12 3l7 7-7 11-7-11z"/><path d="M5 10h14M12 3v18"/>'
  };
  const iconeSvg = nome => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome] || ICONES.star}</svg>`;

  /* ---------- 3. Render dos controles de filtro ---------- */
  function montarFiltros() {
    $('#filtro-categorias').innerHTML = CATEGORIES.map(c => `
      <label class="opt"><input type="checkbox" name="categoria" value="${c.id}"><span>${c.label}</span></label>
    `).join('');

    $('#filtro-periodo').innerHTML = PERIODOS.map((p, i) => `
      <label class="opt"><input type="radio" name="periodo" value="${p.id}"${i === 0 ? ' checked' : ''}><span>${p.label}</span></label>
    `).join('');

    $('#filtro-regioes').innerHTML = REGIONS.map(r => `
      <label class="opt"><input type="checkbox" name="regiao" value="${r}"><span>${r}</span></label>
    `).join('');

    $('#filtro-acessibilidade').innerHTML = ACCESSIBILITY_OPTIONS.map(a => `
      <label class="opt"><input type="checkbox" name="acessibilidade" value="${a.id}"><span>${a.label}</span></label>
    `).join('');

    $('#cat-grid').innerHTML = CATEGORIES.map(c => {
      const [g1, g2] = paleta(c.id);
      const qtd = EVENTS.filter(e => e.category === c.id).length;
      return `<button class="cat-item" data-cat="${c.id}">
        <span class="cat-icone" style="background:linear-gradient(135deg,${g1},${g2})">${iconeSvg(c.icon)}</span>
        <span><span class="cat-nome">${c.label}</span><span class="cat-qtd">${qtd} ${qtd === 1 ? 'evento' : 'eventos'}</span></span>
      </button>`;
    }).join('');
  }

  /* ---------- 4. Filtragem e ordenação ---------- */
  function filtrar() {
    const termo = estado.termo.trim().toLowerCase();
    const [ini, fim] = janelaPeriodo(estado.periodo);

    return EVENTS.filter(ev => {
      if (termo) {
        const alvo = [ev.title, ev.venue, ev.neighborhood, ev.region, ev.description, catLabel(ev.category), ev.organizer]
          .join(' ').toLowerCase();
        if (!alvo.includes(termo)) return false;
      }
      if (estado.categorias.size && !estado.categorias.has(ev.category)) return false;

      if (ini || fim) {
        const s = new Date(ev.startDate);
        const e = new Date(ev.endDate || ev.startDate);
        if (ini && e < ini) return false;   // já terminou antes da janela
        if (fim && s > fim) return false;   // começa depois da janela
      }

      if (estado.preco === 'gratuito' && !ev.isFree) return false;
      if (estado.preco === 'pago' && ev.isFree) return false;
      if (!ev.isFree && typeof ev.price === 'number' && ev.price > estado.precoMax) return false;
      /* com teto de preço ativo, não mostra eventos de preço desconhecido */
      if (estado.precoMax < 200 && !precoConhecido(ev)) return false;

      if (estado.regioes.size && !estado.regioes.has(ev.region)) return false;

      if (estado.local) {
        const alvo = (ev.neighborhood + ' ' + ev.venue).toLowerCase();
        if (!alvo.includes(estado.local.toLowerCase())) return false;
      }

      if (estado.acessibilidade.size) {
        for (const a of estado.acessibilidade) if (!ev.accessibility.includes(a)) return false;
      }

      if (estado.geoAtiva && estado.distanciaMax && ev.distanceKm > estado.distanciaMax) return false;

      return true;
    }).sort(ordenador());
  }

  function ordenador() {
    switch (estado.ordenacao) {
      case 'data':        return (a, b) => new Date(a.startDate) - new Date(b.startDate);
      case 'proximidade': return (a, b) => a.distanceKm - b.distanceKm;
      case 'preco': {
        /* preço desconhecido vai para o fim da lista */
        const valor = ev => ev.isFree ? 0 : (typeof ev.price === 'number' ? ev.price : Infinity);
        return (a, b) => valor(a) - valor(b);
      }
      default:            return (a, b) => {
        /* Relevância: gratuitos e datas próximas primeiro, depois alfabético. */
        const peso = ev => (ev.isFree ? 0 : 1) * 1e11 + new Date(ev.startDate).getTime();
        return peso(a) - peso(b) || a.title.localeCompare(b.title, 'pt-BR');
      };
    }
  }

  /* ---------- 5. Cards ---------- */
  /* Rótulo relativo de tempo para o selo do card: acontece agora, hoje,
     amanhã ou em N dias. Recalculado a cada render — sempre relativo a "agora". */
  function rotuloTempo(ev) {
    const agora = new Date();
    const inicio = new Date(ev.startDate);
    const fim = new Date(ev.endDate || ev.startDate);
    if (inicio <= agora && agora <= fim) return { texto: 'Ao vivo agora', classe: 'ao-vivo' };
    if (fim < agora) return null; /* já encerrado */

    const msPorDia = 86400000;
    const diffDias = Math.floor((inicioDoDia(inicio) - inicioDoDia(agora)) / msPorDia);
    if (diffDias <= 0) {
      const diffH = Math.max(1, Math.round((inicio - agora) / 3600000));
      return { texto: `Começa em ${diffH}h`, classe: 'hoje' };
    }
    if (diffDias === 1) return { texto: 'Amanhã', classe: '' };
    if (diffDias > 1 && diffDias <= 6) return { texto: `Em ${diffDias} dias`, classe: '' };
    return null;
  }

  function cardHTML(ev) {
    const [g1, g2, g3] = paleta(ev.category);
    const cat = CATEGORIES.find(c => c.id === ev.category) || CATEGORIES[0];
    const fav = estado.favoritos.has(ev.id);
    const tempo = rotuloTempo(ev);
    return `
      <article class="card" data-id="${ev.id}">
        <div class="card-capa" style="--g1:${g1};--g2:${g2};--g3:${g3}">
          <span class="card-capa-glyph">${iconeSvg(cat.icon)}</span>
          <div class="card-selos">
            <span class="selo">${cat.label}</span>
            ${tempo ? `<span class="selo selo-tempo ${tempo.classe}">${tempo.classe === 'ao-vivo' ? '<i></i>' : ''}${tempo.texto}</span>` : ''}
            <span class="selo selo-demo">Demonstração</span>
          </div>
          <button class="fav" aria-pressed="${fav}" data-fav="${ev.id}"
                  aria-label="${fav ? 'Remover' : 'Salvar'} ${ev.title} dos favoritos">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.6-7-9.3A4 4 0 0 1 12 7a4 4 0 0 1 7 3.7C19 15.4 12 20 12 20z"/></svg>
          </button>
        </div>
        <div class="card-corpo">
          <p class="card-meta">${fmtData(ev.startDate)}${estado.geoAtiva ? ` · ${ev.distanceKm.toString().replace('.', ',')} km` : ''}</p>
          <h3 class="card-titulo">${ev.title}</h3>
          <p class="card-local">${ev.venue} · ${ev.neighborhood}, ${ev.region}</p>
          <p class="card-desc">${ev.description}</p>
        </div>
        <div class="card-perfuracao" aria-hidden="true"></div>
        <div class="card-canhoto">
          <span class="card-preco ${ev.isFree ? 'gratis' : ''}">${fmtPreco(ev)}</span>
          <span class="card-barcode" aria-hidden="true"></span>
          <button class="card-link" data-detalhes="${ev.id}">Ver detalhes</button>
        </div>
      </article>`;
  }

  function skeletons(n = 6) {
    return Array.from({ length: n }, () => `
      <div class="card" aria-hidden="true">
        <div class="skeleton sk-capa"></div>
        <div class="skeleton sk-linha"></div>
        <div class="skeleton sk-linha curta"></div>
      </div>`).join('');
  }

  /* ---------- 6. Render principal ---------- */
  function render() {
    const lista = filtrar();
    const grid  = $('#grid-eventos');
    const vazio = $('#estado-vazio');

    $('#contagem').innerHTML = lista.length
      ? `<strong>${lista.length}</strong> ${lista.length === 1 ? 'evento encontrado' : 'eventos encontrados'} em São Paulo`
      : 'Nenhum evento encontrado';

    grid.innerHTML = lista.map(cardHTML).join('');
    grid.hidden = lista.length === 0;
    vazio.hidden = lista.length !== 0;

    renderPillsAtivos();
    renderMapa(lista);
    atualizarBadge();
  }

  function renderPillsAtivos() {
    const pills = [];
    if (estado.termo) pills.push({ tipo: 'termo', label: `“${estado.termo}”` });
    estado.categorias.forEach(c => pills.push({ tipo: 'categoria', valor: c, label: catLabel(c) }));
    if (estado.periodo !== 'todos') {
      pills.push({ tipo: 'periodo', label: (PERIODOS.find(p => p.id === estado.periodo) || {}).label });
    }
    if (estado.preco !== 'todos') pills.push({ tipo: 'preco', label: estado.preco === 'gratuito' ? 'Gratuitos' : 'Pagos' });
    if (estado.precoMax < 200)    pills.push({ tipo: 'precoMax', label: `Até R$ ${estado.precoMax}` });
    estado.regioes.forEach(r => pills.push({ tipo: 'regiao', valor: r, label: r }));
    if (estado.local) pills.push({ tipo: 'local', label: estado.local });
    estado.acessibilidade.forEach(a => {
      const o = ACCESSIBILITY_OPTIONS.find(x => x.id === a);
      pills.push({ tipo: 'acessibilidade', valor: a, label: o ? o.label : a });
    });
    if (estado.geoAtiva && estado.distanciaMax) pills.push({ tipo: 'distancia', label: `Até ${estado.distanciaMax} km` });

    $('#pills-ativos').innerHTML = pills.map(p => `
      <li class="pill-ativo">${p.label}
        <button data-remove="${p.tipo}" data-valor="${p.valor || ''}" aria-label="Remover filtro ${p.label}">×</button>
      </li>`).join('');
    $('#badge-filtros').textContent = pills.length;
    $('#badge-filtros').hidden = pills.length === 0;
  }

  function atualizarBadge() {
    $('#faixa-distancia').hidden = !estado.geoAtiva;
    $('#intervalo-personalizado').hidden = estado.periodo !== 'personalizado';
  }

  function removerFiltro(tipo, valor) {
    switch (tipo) {
      case 'termo': estado.termo = ''; $('#busca').value = ''; $('#busca-hero').value = ''; break;
      case 'categoria': estado.categorias.delete(valor); sincronizarCheckbox('categoria', valor, false); break;
      case 'periodo': estado.periodo = 'todos'; sincronizarRadio('periodo', 'todos'); break;
      case 'preco': estado.preco = 'todos'; sincronizarRadio('preco', 'todos'); break;
      case 'precoMax': estado.precoMax = 200; $('#preco-max').value = 200; $('#preco-max-valor').textContent = 'R$ 200'; break;
      case 'regiao': estado.regioes.delete(valor); sincronizarCheckbox('regiao', valor, false); break;
      case 'local': estado.local = ''; $('#filtro-local').value = ''; break;
      case 'acessibilidade': estado.acessibilidade.delete(valor); sincronizarCheckbox('acessibilidade', valor, false); break;
      case 'distancia': estado.distanciaMax = null; break;
    }
    sincronizarChips();
    render();
  }

  const sincronizarCheckbox = (name, valor, marcado) => {
    const el = document.querySelector(`input[name="${name}"][value="${valor}"]`);
    if (el) el.checked = marcado;
  };
  const sincronizarRadio = (name, valor) => {
    const el = document.querySelector(`input[name="${name}"][value="${valor}"]`);
    if (el) el.checked = true;
  };
  function sincronizarChips() {
    $$('.chip').forEach(chip => {
      const q = chip.dataset.quick;
      let ativo = false;
      if (q.startsWith('cat:')) ativo = estado.categorias.has(q.slice(4));
      else if (q === 'gratuitos') ativo = estado.preco === 'gratuito';
      else ativo = estado.periodo === q;
      chip.setAttribute('aria-pressed', ativo);
    });
  }

  /* ---------- 7. Mapa ----------
     PONTO DE INTEGRAÇÃO: substitua initMap() por um mapa real
     (Google Maps, Mapbox, Leaflet/OpenStreetMap). A lista lateral
     e os filtros já estão prontos para receber os mesmos dados. */
  function initMap() { /* integrar serviço de mapas aqui */ }

  function renderMapa(lista) {
    const canvas = $('#mapa-canvas');
    const listaEl = $('#mapa-lista');
    if (!lista.length) {
      canvas.innerHTML = '<p style="padding:24px;color:#6C6A75;font-size:.9rem">Nenhum evento para mostrar com os filtros atuais.</p>';
      listaEl.innerHTML = '';
      return;
    }
    const lats = lista.map(e => e.latitude), lngs = lista.map(e => e.longitude);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    const spanLat = (maxLat - minLat) || 0.02, spanLng = (maxLng - minLng) || 0.02;

    canvas.innerHTML = lista.map(ev => {
      const x = 8 + ((ev.longitude - minLng) / spanLng) * 84;
      const y = 92 - ((ev.latitude - minLat) / spanLat) * 84;
      return `<button class="marcador ${ev.isFree ? 'is-free' : ''}" style="left:${x}%;top:${y}%"
                data-detalhes="${ev.id}" title="${ev.title}">
                <i></i><span>${ev.title}</span>
              </button>`;
    }).join('');

    listaEl.innerHTML = lista.map(ev => `
      <li><button class="mapa-item" data-detalhes="${ev.id}">
        <b>${ev.title}</b>
        <small>${ev.venue} · ${ev.neighborhood} · ${fmtData(ev.startDate, false)} · ${ev.isFree ? 'Gratuito' : fmtPreco(ev)}</small>
      </button></li>`).join('');
  }

  /* ---------- 8. Modal de detalhes ---------- */
  let ultimoFoco = null;

  function abrirModal(id) {
    const ev = EVENTS.find(e => e.id === id);
    if (!ev) return;
    const [g1, g2, g3] = paleta(ev.category);
    const cat = CATEGORIES.find(c => c.id === ev.category) || CATEGORIES[0];
    const acess = ev.accessibility.map(a => (ACCESSIBILITY_OPTIONS.find(o => o.id === a) || {}).label).filter(Boolean);
    const fav = estado.favoritos.has(ev.id);

    $('#modal-conteudo').innerHTML = `
      <div class="modal-capa" style="--g1:${g1};--g2:${g2};--g3:${g3}">
        <span class="card-capa-glyph" style="color:rgba(255,255,255,.85)">${iconeSvg(cat.icon)}</span>
        <div class="card-selos"><span class="selo selo-demo">Evento de demonstração</span></div>
      </div>
      <div class="modal-corpo">
        <h2 id="modal-titulo">${ev.title}</h2>
        <div class="modal-linha-meta">
          <span class="tag">${cat.label}</span>
          <span class="tag ${ev.isFree ? 'tag-free' : ''}">${fmtPreco(ev)}</span>
          <span class="tag">Classificação: ${ev.rating}</span>
        </div>
        <p class="modal-desc">${ev.longDescription}</p>

        <div class="info-grid">
          <div class="info-item"><h4>Quando</h4><p>${fmtData(ev.startDate)} até ${fmtData(ev.endDate)}</p></div>
          <div class="info-item"><h4>Onde</h4><p>${ev.venue}<br>${ev.address}<br>${ev.neighborhood} · ${ev.region} · São Paulo</p></div>
          <div class="info-item"><h4>Como chegar</h4><p>${ev.transport}</p></div>
          <div class="info-item"><h4>Preço</h4><p>${ev.isFree
            ? 'Entrada gratuita. Sujeito à lotação do espaço.'
            : typeof ev.price === 'number'
              ? `${fmtPreco(ev)}. Meia-entrada conforme a legislação; confirme as condições com o organizador.`
              : 'Preço não divulgado na fonte consultada. Confira no canal oficial de venda.'}</p></div>
          <div class="info-item"><h4>Acessibilidade</h4><p>${acess.length ? acess.join(', ') : 'Sem informação disponível.'}</p></div>
          <div class="info-item"><h4>Organização</h4><p>${ev.organizer}</p></div>
        </div>

        <h4 style="font-size:.78rem;margin-bottom:8px">Localização aproximada</h4>
        <div class="mini-mapa"><span class="ponto"><i></i></span></div>

        <div class="modal-acoes">
          <button class="btn btn-solid" data-ingresso="${ev.id}">
            ${ev.isFree ? 'Ver informações oficiais' : 'Comprar ingresso'}
          </button>
          <button class="btn btn-pill" data-agenda="${ev.id}">Adicionar à agenda</button>
          <button class="btn btn-pill" data-rota="${ev.id}">Como chegar</button>
          <button class="btn btn-pill" data-compartilhar="${ev.id}">Compartilhar</button>
          <button class="btn btn-pill" data-fav="${ev.id}" aria-pressed="${fav}">
            ${fav ? 'Salvo nos favoritos' : 'Salvar evento'}
          </button>
        </div>

        <p class="modal-nota">
          Antes de sair de casa, confirme data, horário, preço e endereço no canal oficial de quem organiza.
          Programações culturais mudam com frequência.
        </p>
        <p class="modal-fonte">
          Fonte: ${ev.sourceUrl ? ev.sourceUrl : 'link oficial ainda não configurado'} ·
          Atualizado em ${new Date(ev.lastUpdated).toLocaleDateString('pt-BR')}
        </p>
      </div>`;

    ultimoFoco = document.activeElement;
    $('#modal').hidden = false;
    document.body.classList.add('travado');
    $('#modal-caixa').focus();
  }

  function fecharModal() {
    $('#modal').hidden = true;
    document.body.classList.remove('travado');
    if (ultimoFoco) ultimoFoco.focus();
  }

  /* ---------- 9. Favoritos, toast e ações ---------- */
  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function alternarFavorito(id) {
    const ev = EVENTS.find(e => e.id === id);
    if (estado.favoritos.has(id)) {
      estado.favoritos.delete(id);
      toast(`“${ev.title}” saiu dos favoritos`);
    } else {
      estado.favoritos.add(id);
      toast(`“${ev.title}” salvo nos favoritos`);
    }
    salvarFavoritos();
    $$(`[data-fav="${id}"]`).forEach(btn => {
      const ativo = estado.favoritos.has(id);
      btn.setAttribute('aria-pressed', ativo);
      if (btn.classList.contains('btn')) btn.textContent = ativo ? 'Salvo nos favoritos' : 'Salvar evento';
      else btn.setAttribute('aria-label', `${ativo ? 'Remover' : 'Salvar'} ${ev.title} dos favoritos`);
    });
    atualizarBadgeFavoritos();
    renderFavoritos();
  }

  function atualizarBadgeFavoritos() {
    const n = estado.favoritos.size;
    const badge = $('#fav-badge');
    badge.textContent = n;
    badge.hidden = n === 0;
  }

  function renderFavoritos() {
    const lista = EVENTS.filter(ev => estado.favoritos.has(ev.id));
    const painel = $('#favoritos-lista');
    if (!lista.length) {
      painel.innerHTML = `
        <div class="drawer-vazio">
          <p>Você ainda não salvou nenhum evento.</p>
          <p>Toque no coração de um card para guardá-lo aqui.</p>
        </div>`;
      return;
    }
    painel.innerHTML = lista.map(ev => `
      <article class="drawer-item">
        <button class="drawer-item-corpo" data-detalhes="${ev.id}">
          <span class="drawer-item-data">${fmtData(ev.startDate)}</span>
          <span class="drawer-item-titulo">${ev.title}</span>
          <span class="drawer-item-local">${ev.venue} · ${ev.neighborhood}</span>
        </button>
        <button class="icon-btn drawer-item-remover" data-fav="${ev.id}" aria-label="Remover ${ev.title} dos favoritos">
          <span aria-hidden="true">×</span>
        </button>
      </article>`).join('');
  }

  /* Gera um convite de calendário (.ics) a partir dos próprios dados do
     evento — nada externo, funciona inteiramente no navegador. */
  function gerarICS(ev) {
    const fmt = iso => new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const escapar = t => String(t).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
    const linhas = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Conecta Cultura//Demonstracao//PT-BR',
      'BEGIN:VEVENT',
      `UID:${ev.id}@conectacultura.demo`,
      `DTSTAMP:${fmt(new Date().toISOString())}`,
      `DTSTART:${fmt(ev.startDate)}`,
      `DTEND:${fmt(ev.endDate || ev.startDate)}`,
      `SUMMARY:${escapar(ev.title)}`,
      `LOCATION:${escapar(ev.venue + ', ' + ev.address)}`,
      `DESCRIPTION:${escapar(ev.description + ' (evento de demonstração — confirme no canal oficial)')}`,
      'END:VEVENT', 'END:VCALENDAR'
    ];
    const blob = new Blob([linhas.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${ev.id}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Convite de calendário baixado');
  }

  /* ---------- 9b. Marquise, estatísticas e voltar ao topo ---------- */
  function renderMarquise() {
    const trilho = $('#marquise-trilho');
    if (!trilho) return;
    const itens = EVENTS.map(ev => `${ev.title} — ${ev.venue}, ${ev.neighborhood}`);
    const bloco = itens.map(t => `<span>${t}</span>`).join('<span class="marquise-ponto" aria-hidden="true">•</span>');
    /* Duas trilhas idênticas lado a lado: a animação desloca 50% para a
       esquerda e reinicia sem emenda perceptível (loop contínuo em CSS). */
    trilho.innerHTML =
      `<div class="marquise-set">${bloco}</div>` +
      `<div class="marquise-set" aria-hidden="true">${bloco}</div>`;
  }

  function contarEstatisticas() {
    return {
      total: EVENTS.length,
      gratuitos: EVENTS.filter(e => e.isFree).length,
      categorias: new Set(EVENTS.map(e => e.category)).size,
      regioes: new Set(EVENTS.map(e => e.region)).size
    };
  }

  function animarContagem(el, alvo, duracaoMs = 900) {
    const inicio = performance.now();
    function passo(agora) {
      const p = Math.min(1, (agora - inicio) / duracaoMs);
      const valor = Math.round(alvo * (1 - Math.pow(1 - p, 3))); /* easing suave */
      el.textContent = valor;
      if (p < 1) requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  }

  function renderEstatisticas() {
    const dados = contarEstatisticas();
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $$('#hero-stats [data-stat]').forEach(el => {
      const alvo = dados[el.dataset.stat] || 0;
      reduzido ? (el.textContent = alvo) : animarContagem(el, alvo);
    });
  }

  function ligarVoltarAoTopo() {
    const btn = $('#botao-topo');
    window.addEventListener('scroll', () => { btn.hidden = window.scrollY < 640; }, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  function ligarDrawerFavoritos() {
    const abrir = aberto => {
      $('#painel-favoritos').hidden = !aberto;
      $('#favoritos-backdrop').hidden = !aberto;
      $('#abrir-favoritos').setAttribute('aria-expanded', aberto);
      if (aberto) renderFavoritos();
    };
    $('#abrir-favoritos').addEventListener('click', () => abrir($('#painel-favoritos').hidden));
    $('#fechar-favoritos').addEventListener('click', () => abrir(false));
    $('#favoritos-backdrop').addEventListener('click', () => abrir(false));
    window._fecharFavoritos = () => abrir(false);
  }

  /* Links externos só abrem quando configurados — nada inventado. */
  function abrirLinkConfiguravel(url, mensagem) {
    if (!url) { toast(mensagem); return; }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function compartilhar(id) {
    const ev = EVENTS.find(e => e.id === id);
    const texto = `${ev.title} — ${ev.venue}, ${ev.neighborhood}. ${fmtData(ev.startDate)}.`;
    const url = location.href.split('#')[0] + '#evento-' + ev.id;
    try {
      if (navigator.share) { await navigator.share({ title: ev.title, text: texto, url }); return; }
      await navigator.clipboard.writeText(`${texto} ${url}`);
      toast('Link copiado para a área de transferência');
    } catch (e) {
      toast('Não foi possível compartilhar agora. Copie o endereço da página.');
    }
  }

  /* ---------- 10. Curadoria ---------- */
  function renderCuradoria() {
    const lista = EVENTS.filter(e => (e.curation || []).includes(estado.curadoria)).slice(0, 4);
    $('#curadoria-trilho').innerHTML = lista.length
      ? lista.map(cardHTML).join('')
      : '<p class="curadoria-vazia">Nenhum evento nesta seleção por enquanto. A equipe atualiza as listas toda semana.</p>';
  }

  /* Alterna lista/mapa preservando todos os filtros ativos. */
  function trocarVista(vista) {
    estado.vista = vista;
    $$('.view-switch button').forEach(b => {
      const ativo = b.dataset.view === vista;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', ativo);
    });
    $('#painel-lista').hidden = vista !== 'lista';
    $('#painel-mapa').hidden  = vista !== 'mapa';
  }

  /* ---------- 11. Eventos da interface ---------- */
  function ligarEventos() {
    /* menu mobile */
    $('#menu-toggle').addEventListener('click', e => {
      const nav = $('#nav-principal');
      const aberto = nav.classList.toggle('aberto');
      e.currentTarget.setAttribute('aria-expanded', aberto);
    });
    $$('.nav a').forEach(a => a.addEventListener('click', () => {
      $('#nav-principal').classList.remove('aberto');
      $('#menu-toggle').setAttribute('aria-expanded', 'false');
    }));

    /* busca (hero + barra) com debounce */
    const aplicarTermo = debounce(valor => { estado.termo = valor; render(); });
    $('#busca').addEventListener('input', e => aplicarTermo(e.target.value));
    $('#busca-hero').addEventListener('input', e => { $('#busca').value = e.target.value; aplicarTermo(e.target.value); });
    $('#form-busca').addEventListener('submit', e => { e.preventDefault(); estado.termo = $('#busca').value; render(); });
    $('#form-busca-hero').addEventListener('submit', e => {
      e.preventDefault();
      estado.termo = $('#busca-hero').value;
      $('#busca').value = estado.termo;
      render();
      $('#explorar').scrollIntoView({ behavior: 'smooth' });
    });

    /* chips rápidos */
    $$('.chip').forEach(chip => chip.addEventListener('click', () => {
      const q = chip.dataset.quick;
      if (q.startsWith('cat:')) {
        const id = q.slice(4);
        estado.categorias.has(id) ? estado.categorias.delete(id) : estado.categorias.add(id);
        sincronizarCheckbox('categoria', id, estado.categorias.has(id));
      } else if (q === 'gratuitos') {
        estado.preco = estado.preco === 'gratuito' ? 'todos' : 'gratuito';
        sincronizarRadio('preco', estado.preco);
      } else {
        estado.periodo = estado.periodo === q ? 'todos' : q;
        sincronizarRadio('periodo', estado.periodo);
      }
      sincronizarChips();
      render();
      $('#explorar').scrollIntoView({ behavior: 'smooth' });
    }));

    /* painel de filtros */
    const abrirPainel = aberto => {
      $('#painel-filtros').classList.toggle('aberto', aberto);
      $('#filtros-backdrop').hidden = !aberto;
      $('#abrir-filtros').setAttribute('aria-expanded', aberto);
    };
    $('#abrir-filtros').addEventListener('click', () => abrirPainel(!$('#painel-filtros').classList.contains('aberto')));
    $('#fechar-filtros').addEventListener('click', () => abrirPainel(false));
    $('#filtros-backdrop').addEventListener('click', () => abrirPainel(false));

    $('#painel-filtros').addEventListener('change', e => {
      const el = e.target;
      if (el.name === 'categoria')       el.checked ? estado.categorias.add(el.value)     : estado.categorias.delete(el.value);
      if (el.name === 'regiao')          el.checked ? estado.regioes.add(el.value)        : estado.regioes.delete(el.value);
      if (el.name === 'acessibilidade')  el.checked ? estado.acessibilidade.add(el.value) : estado.acessibilidade.delete(el.value);
      if (el.name === 'periodo')         estado.periodo = el.value;
      if (el.name === 'preco')           estado.preco = el.value;
      if (el.id === 'data-inicio')       estado.dataInicio = el.value || null;
      if (el.id === 'data-fim')          estado.dataFim = el.value || null;
      sincronizarChips();
      render();
    });
    $('#preco-max').addEventListener('input', e => {
      estado.precoMax = Number(e.target.value);
      $('#preco-max-valor').textContent = 'R$ ' + estado.precoMax;
      render();
    });
    $('#distancia-max').addEventListener('input', e => {
      estado.distanciaMax = Number(e.target.value);
      $('#distancia-max-valor').textContent = estado.distanciaMax + ' km';
      render();
    });
    $('#filtro-local').addEventListener('input', debounce(e => { estado.local = e.target.value; render(); }));
    $('#aplicar-filtros').addEventListener('click', () => { abrirPainel(false); render(); toast('Filtros aplicados'); });
    $('#limpar-filtros').addEventListener('click', limparTudo);
    $('#vazio-limpar').addEventListener('click', limparTudo);
    $('#ordenacao').addEventListener('change', e => { estado.ordenacao = e.target.value; render(); });

    /* geolocalização */
    $('#usar-localizacao').addEventListener('click', () => {
      if (!navigator.geolocation) {
        $('#aviso-geo').textContent = 'Este navegador não oferece localização. Use o filtro por região.';
        return;
      }
      $('#aviso-geo').textContent = 'Buscando sua localização…';
      navigator.geolocation.getCurrentPosition(
        () => {
          /* Demonstração: as distâncias já vêm no dado fictício.
             Em produção, calcule a distância real entre coords do usuário e do evento. */
          estado.geoAtiva = true;
          estado.distanciaMax = Number($('#distancia-max').value);
          $('#aviso-geo').textContent = 'Localização ativa. As distâncias desta demonstração são fictícias.';
          render();
          toast('Distâncias ativadas');
        },
        () => {
          $('#aviso-geo').textContent = 'Localização não autorizada. Filtre por região ou bairro.';
        },
        { timeout: 8000 }
      );
    });

    /* abas lista/mapa — os filtros continuam valendo nas duas */
    $$('.view-switch button').forEach(btn =>
      btn.addEventListener('click', () => trocarVista(btn.dataset.view)));

    /* qualquer link para #mapa abre a aba de mapa */
    $$('a[href="#mapa"]').forEach(a => a.addEventListener('click', () => trocarVista('mapa')));

    /* abas de curadoria */
    $$('.curadoria-tabs button').forEach(btn => btn.addEventListener('click', () => {
      estado.curadoria = btn.dataset.cur;
      $$('.curadoria-tabs button').forEach(b => {
        const ativo = b === btn;
        b.classList.toggle('is-active', ativo);
        b.setAttribute('aria-selected', ativo);
      });
      renderCuradoria();
    }));

    /* categorias -> filtro */
    $('#cat-grid').addEventListener('click', e => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      const id = btn.dataset.cat;
      estado.categorias.clear();
      estado.categorias.add(id);
      $$('input[name="categoria"]').forEach(i => { i.checked = i.value === id; });
      sincronizarChips();
      render();
      $('#explorar').scrollIntoView({ behavior: 'smooth' });
    });

    /* delegação global: favoritos, detalhes, pills, ações do modal */
    document.addEventListener('click', e => {
      const fav = e.target.closest('[data-fav]');
      if (fav) { alternarFavorito(fav.dataset.fav); return; }

      const det = e.target.closest('[data-detalhes]');
      if (det) { abrirModal(det.dataset.detalhes); return; }

      const rem = e.target.closest('[data-remove]');
      if (rem) { removerFiltro(rem.dataset.remove, rem.dataset.valor); return; }

      const ing = e.target.closest('[data-ingresso]');
      if (ing) {
        const ev = EVENTS.find(x => x.id === ing.dataset.ingresso);
        abrirLinkConfiguravel(ev.ticketUrl, 'Link oficial ainda não configurado para este evento.');
        return;
      }
      const rota = e.target.closest('[data-rota]');
      if (rota) {
        const ev = EVENTS.find(x => x.id === rota.dataset.rota);
        abrirLinkConfiguravel(ev.directionsUrl, 'Serviço de rotas ainda não configurado. Use o endereço acima.');
        return;
      }
      const comp = e.target.closest('[data-compartilhar]');
      if (comp) { compartilhar(comp.dataset.compartilhar); return; }

      const agenda = e.target.closest('[data-agenda]');
      if (agenda) { gerarICS(EVENTS.find(x => x.id === agenda.dataset.agenda)); return; }

      const cfg = e.target.closest('[data-config]');
      if (cfg) { e.preventDefault(); toast('Esta página ainda precisa ser configurada.'); return; }

      if (e.target.closest('[data-fechar-modal]')) fecharModal();
    });

    document.addEventListener('keydown', e => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        const heroVisivel = $('#busca-hero').offsetParent !== null &&
          $('#busca-hero').getBoundingClientRect().bottom > 0;
        (heroVisivel ? $('#busca-hero') : $('#busca')).focus();
        return;
      }
      if (e.key !== 'Escape') return;
      if (!$('#modal').hidden) fecharModal();
      else if (!$('#painel-favoritos').hidden) window._fecharFavoritos();
      else if ($('#painel-filtros').classList.contains('aberto')) abrirPainel(false);
    });

    /* newsletter */
    $('#form-news').addEventListener('submit', e => {
      e.preventDefault();
      const email = $('#email-news');
      const consent = $('#news-consent');
      const msg = $('#news-msg');
      const valido = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());

      if (!valido) {
        email.setAttribute('aria-invalid', 'true');
        msg.className = 'form-msg erro';
        msg.textContent = 'Digite um e-mail válido, como nome@email.com.';
        email.focus();
        return;
      }
      if (!consent.checked) {
        msg.className = 'form-msg erro';
        msg.textContent = 'Marque a autorização para receber a agenda.';
        consent.focus();
        return;
      }
      email.removeAttribute('aria-invalid');
      msg.className = 'form-msg ok';
      msg.textContent = 'Pronto. Na demonstração nada é enviado — conecte seu serviço de e-mail aqui.';
      toast('Inscrição registrada nesta demonstração');
      e.target.reset();
    });
  }

  function limparTudo() {
    estado.termo = '';
    estado.categorias.clear();
    estado.regioes.clear();
    estado.acessibilidade.clear();
    estado.periodo = 'todos';
    estado.preco = 'todos';
    estado.precoMax = 200;
    estado.local = '';
    estado.dataInicio = estado.dataFim = null;

    $('#busca').value = '';
    $('#busca-hero').value = '';
    $('#filtro-local').value = '';
    $('#preco-max').value = 200;
    $('#preco-max-valor').textContent = 'R$ 200';
    $$('#painel-filtros input[type="checkbox"]').forEach(i => { i.checked = false; });
    sincronizarRadio('periodo', 'todos');
    sincronizarRadio('preco', 'todos');
    $('#data-inicio').value = '';
    $('#data-fim').value = '';

    sincronizarChips();
    render();
    toast('Filtros limpos');
  }

  /* ---------- 12. Inicialização ---------- */
  function iniciar() {
    montarFiltros();
    $('#grid-eventos').innerHTML = skeletons(6);
    $('#curadoria-trilho').innerHTML = skeletons(4);
    ligarEventos();
    ligarDrawerFavoritos();
    ligarVoltarAoTopo();
    initMap();
    renderMarquise();
    renderEstatisticas();
    atualizarBadgeFavoritos();

    /* Pequeno atraso apenas para mostrar os skeletons desta demonstração.
       Com API real, troque por await fetch(...) e trate erro e lista vazia. */
    setTimeout(() => {
      try {
        render();
        renderCuradoria();
      } catch (erro) {
        $('#grid-eventos').innerHTML = '';
        $('#contagem').textContent = 'Não foi possível carregar a programação. Atualize a página para tentar de novo.';
        console.error(erro);
      }
    }, 550);
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
