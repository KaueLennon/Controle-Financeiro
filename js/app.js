// Interface do app.
let S = { v: 1, settings: { rate: 35, theme: null }, months: {} };
let UI = { tab: 'mes', cur: null, hist: { metric: 'i:Energia', yb: null }, focus: null };
const app = document.getElementById('app');

/* ---------- helpers ---------- */
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = v;
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
  return e;
}
let saveTimer;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => Storage.save(S), 250); }
function toast(msg) { const t = h('div', { class: 'toast' }, msg); document.body.append(t); setTimeout(() => t.remove(), 2200); }
const nowKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const sortedKeys = () => Object.keys(S.months).sort();
const cls = v => (v < 0 ? 'neg' : 'pos');

/* ---------- tema ---------- */
function applyTheme() {
  const t = S.settings.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t;
  document.getElementById('themeBtn').textContent = t === 'dark' ? '☀️ Claro' : '🌙 Escuro';
}
document.getElementById('themeBtn').onclick = () => {
  S.settings.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(); save(); render();
};

/* ---------- navegação ---------- */
const TABS = [['mes', 'Mês'], ['painel', 'Painel'], ['hist', 'Histórico'], ['rateio', 'Rateio'], ['config', 'Configurações']];
const needLogin = () => Storage.mode === 'cloud' && !Storage.user;
function renderNav() {
  const nav = document.getElementById('nav'); nav.innerHTML = '';
  if (needLogin()) return;
  TABS.forEach(([id, label]) => nav.append(h('button', { class: UI.tab === id ? 'active' : '', onclick: () => { UI.tab = id; render(); } }, label)));
}
function render() {
  renderNav(); renderUser(); app.innerHTML = '';
  if (needLogin()) return renderLogin();
  ({ mes: viewMes, painel: viewPainel, hist: viewHist, rateio: viewRateio, config: viewConfig })[UI.tab]();
  if (UI.focus) { const el = app.querySelector(`[data-id="${UI.focus}"] input`); if (el) { el.focus(); el.select(); } UI.focus = null; }
}

/* ---------- login / usuário ---------- */
const G_LOGO = '<svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
function renderUser() {
  const box = document.getElementById('userBox'); box.innerHTML = '';
  if (Storage.mode === 'local') { box.append(h('span', { class: 'chip', title: 'Aberto como arquivo: os dados ficam só neste navegador. Para usar o login Google, abra pelo endereço http://localhost:5173 (use o abrir-site.bat).' }, '💾 Modo local')); return; }
  const u = Storage.user; if (!u) return;
  box.append(h('span', { class: 'sync', id: 'syncStatus' }),
    u.photoURL ? h('img', { class: 'avatar', src: u.photoURL, alt: '', referrerpolicy: 'no-referrer' }) : null,
    h('span', { class: 'uname', title: u.email }, (u.displayName || u.email || '').split(' ')[0]),
    h('button', { class: 'btn', onclick: async () => { await Storage.signOut(); } }, 'Sair'));
}
Storage.onStatus = (st, err) => {
  const el = document.getElementById('syncStatus'); if (!el) return;
  el.className = 'sync ' + st;
  el.textContent = st === 'saving' ? 'Salvando…' : st === 'saved' ? '✓ Salvo' : '⚠ Erro ao salvar';
  el.title = st === 'error' ? String(err && err.message || err) : '';
};
function renderLogin(msg) {
  app.innerHTML = '';
  app.append(h('div', { class: 'card login' },
    h('div', { class: 'logo big' }, 'R$'),
    h('h2', {}, 'Controle Financeiro'),
    h('p', { class: 'muted' }, 'Entre para ver e organizar as suas contas. Cada pessoa tem o próprio espaço, só seu.'),
    h('button', { class: 'btn gbtn', onclick: async e => {
      e.currentTarget.disabled = true;
      try { await Storage.signIn(); } catch (err) { if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') renderLogin('Não foi possível entrar: ' + (err.message || err.code)); else renderLogin(); }
    } }, h('span', { html: '' }), 'Entrar com Google'),
    msg ? h('p', { class: 'neg', style: 'font-size:13px' }, msg) : null));
  app.querySelector('.gbtn span').innerHTML = G_LOGO;
}

/* ---------- barra de mês ---------- */
function monthBar() {
  const go = k => { UI.cur = k; render(); };
  return h('div', { class: 'monthbar' },
    h('button', { class: 'btn', onclick: () => go(shiftMonth(UI.cur, -1)) }, '◀'),
    h('div', { class: 'title' }, monthLabel(UI.cur)),
    h('button', { class: 'btn', onclick: () => go(shiftMonth(UI.cur, 1)) }, '▶'),
    h('input', { type: 'month', value: UI.cur, onchange: e => e.target.value && go(e.target.value), title: 'Ir para qualquer mês' }),
    S.months[UI.cur] ? null : h('span', { class: 'muted' }, 'mês ainda não criado'));
}

/* ---------- MÊS ---------- */
function viewMes() {
  app.append(monthBar());
  const m = S.months[UI.cur];
  if (!m) return app.append(emptyMonth());

  const ICON = { net: '💼', expenses: '🧾', saldo: '✨' };
  const kpi = (k, label, sub) => h('div', { class: 'kpi k-' + k }, h('div', { class: 'ic' }, ICON[k]), h('div', { class: 'l' }, label), h('div', { class: 'v', 'data-k': k }), h('div', { class: 's', 'data-k': k + '%' }, sub || ''));
  app.append(h('div', { class: 'kpis' },
    kpi('net', 'Salário líquido'), kpi('expenses', 'Contas total'), kpi('saldo', 'Saldo final')));

  const left = h('div', {},
    h('div', { class: 'card' }, h('h2', {}, 'Receitas e descontos'),
      h('div', { class: 'row' }, h('strong', {}, 'Salário bruto'), numInput(m.gross, v => { m.gross = v; }), h('span')),
      section('Extras / Bônus', m.extras, 'extra'),
      section('Impostos', m.taxes, 'imposto'),
      section('Descontos em folha', m.deductions, 'desconto', true)));

  const right = h('div', {},
    ...m.groups.map(g => groupCard(m, g)),
    h('div', { class: 'card' },
      h('h2', {}, h('span', {}, '💳 Cartão de crédito'), h('span', { class: 'subtotal', 'data-k': 'card' })),
      listRows(m.card, true),
      h('button', { class: 'addbtn', onclick: () => { const i = bill(''); m.card.push(i); UI.focus = i.id; save(); render(); } }, '+ compra / assinatura')),
    h('button', { class: 'btn', onclick: () => { const g = { id: uid(), name: 'Novo grupo', items: [] }; m.groups.push(g); save(); render(); } }, '+ Novo grupo de contas'));

  app.append(h('div', { class: 'grid cols-2' }, left, right));
  updateTotals();
}

function numInput(val, onset) {
  return h('input', { type: 'number', step: '0.01', value: num(val) ? val : '', placeholder: '0,00', oninput: e => { onset(e.target.value === '' ? 0 : parseFloat(e.target.value)); save(); updateTotals(); } });
}

function listRows(list, isBill) {
  const wrap = h('div');
  list.forEach((it, idx) => {
    const row = h('div', { class: 'row' + (isBill ? ' bill' : '') + (isBill && it.shared ? ' on' : ''), 'data-id': it.id },
      h('input', { value: it.name, placeholder: 'Nome', oninput: e => { it.name = e.target.value; save(); } }),
      numInput(it.value, v => { it.value = v; }),
      isBill ? h('input', { type: 'checkbox', title: 'Conta dividida (rateio)', checked: !!it.shared, onchange: e => { it.shared = e.target.checked; row.classList.toggle('on', it.shared); save(); updateTotals(); } }) : null,
      isBill ? h('input', { class: 'pct', type: 'number', min: '0', max: '100', placeholder: S.settings.rate + '%', title: '% da outra pessoa (vazio = padrão)', value: it.pct, oninput: e => { it.pct = e.target.value === '' ? '' : parseFloat(e.target.value); save(); updateTotals(); } }) : null,
      h('button', { class: 'icon', title: 'Remover', onclick: () => { list.splice(idx, 1); save(); render(); } }, '×'));
    wrap.append(row);
  });
  return wrap;
}

function section(title, list, noun, canShare) {
  const total = h('span', { class: 'subtotal muted', 'data-k': 'sec:' + title });
  return h('div', {},
    h('div', { class: 'subhead' }, h('span', {}, title), total),
    listRows(list, !!canShare),
    h('button', { class: 'addbtn', onclick: () => { const i = canShare ? bill('') : item(''); list.push(i); UI.focus = i.id; save(); render(); } }, '+ ' + noun));
}

function groupCard(m, g) {
  return h('div', { class: 'card' },
    h('h2', {}, h('input', { value: g.name, style: 'font-weight:650;font-size:15px;background:none;border-color:transparent', oninput: e => { g.name = e.target.value; save(); } }),
      h('span', { style: 'display:flex;gap:6px;align-items:center' }, h('span', { class: 'subtotal', 'data-g': g.id }),
        h('button', { class: 'icon', title: 'Remover grupo', onclick: () => { if (confirm(`Remover o grupo "${g.name}" e suas contas?`)) { m.groups.splice(m.groups.indexOf(g), 1); save(); render(); } } }, '×'))),
    listRows(g.items, true),
    h('button', { class: 'addbtn', onclick: () => { const i = bill(''); g.items.push(i); UI.focus = i.id; save(); render(); } }, '+ conta'));
}

function updateTotals() {
  const m = S.months[UI.cur]; if (!m) return;
  const c = calc(m, S.settings.rate);
  const set = (k, t, c2) => app.querySelectorAll(`[data-k="${CSS.escape(k)}"]`).forEach(e => { e.textContent = t; if (c2 !== undefined) e.className = (e.className.replace(/\b(pos|neg)\b/g, '') + ' ' + c2).trim(); });
  set('net', brl(c.net)); set('net%', 'bruto ' + brl(m.gross));
  set('expenses', brl(c.expenses)); set('expenses%', c.net ? pct(c.expenses / c.net) + ' do líquido' : '');
  set('reimb', brl(c.reimb)); set('reimb%', c.shared.length + ' conta(s) dividida(s)');
  set('saldo', brl(c.saldo), cls(c.saldo)); set('saldo%', c.net ? pct(c.saldo / c.net) + ' do líquido' : '');
  set('card', brl(c.card));
  set('sec:Extras / Bônus', brl(c.extras)); set('sec:Impostos', brl(c.taxes)); set('sec:Descontos em folha', brl(c.deductions));
  c.groupTotals.forEach(g => set2(g.id, brl(g.total), c.net ? pct(g.total / c.net) : ''));
  function set2(id, t, p) { app.querySelectorAll(`[data-g="${id}"]`).forEach(e => { e.textContent = t + (p ? '  ·  ' + p : ''); }); }
}

function emptyMonth() {
  const prev = sortedKeys().filter(k => k < UI.cur).pop();
  const create = m => { S.months[UI.cur] = m; save(); render(); };
  return h('div', { class: 'card empty' },
    h('h2', { style: 'justify-content:center' }, `${monthLabel(UI.cur)} ainda não foi criado`),
    h('p', { class: 'muted' }, 'Escolha como começar:'),
    h('div', { class: 'btns' },
      prev ? h('button', { class: 'btn primary', onclick: () => create(cloneMonth(S.months[prev], true)) }, `Copiar ${monthLabel(prev)} (manter valores)`) : null,
      prev ? h('button', { class: 'btn', onclick: () => create(cloneMonth(S.months[prev], false)) }, 'Copiar estrutura (zerar valores)') : null,
      h('button', { class: 'btn' + (prev ? '' : ' primary'), onclick: () => create(defaultMonth()) }, 'Começar do zero (estrutura padrão)')));
}

/* ---------- PAINEL ---------- */
function viewPainel() {
  app.append(monthBar());
  const m = S.months[UI.cur];
  if (!m) return app.append(emptyMonth());
  const c = calc(m, S.settings.rate);

  app.append(h('div', { class: 'kpis' },
    k('Salário líquido', brl0(c.net), 'bruto ' + brl0(m.gross), '', 1, '💼'),
    k('Contas total', brl0(c.expenses), c.net ? pct(c.expenses / c.net) + ' do líquido' : '', '', 2, '🧾'),
    k('Saldo final', brl0(c.saldo), c.net ? pct(c.saldo / c.net) + ' do líquido' : '', cls(c.saldo), 3, '✨')));
  function k(l, v, s, c2, n, ic) { return h('div', { class: 'kpi k-' + n }, h('div', { class: 'ic' }, ic), h('div', { class: 'l' }, l), h('div', { class: 'v ' + (c2 || '') }, v), h('div', { class: 's' }, s)); }

  // Para onde vai o salário
  const rows = [...c.groupTotals.map(g => [g.name, g.total]), ['Cartão de crédito', c.card]].filter(r => r[1] > 0).sort((x, y) => y[1] - x[1]);
  if (c.saldoSemRateio > 0) rows.push(['Saldo', c.saldoSemRateio]);
  const max = Math.max(...rows.map(r => r[1]), 1);
  app.append(h('div', { class: 'card' }, h('h2', {}, 'Para onde vai o salário líquido'),
    rows.length ? rows.map(([n, v], i) => h('div', { class: 'bar', style: `--c:${n === 'Saldo' ? 'var(--pos)' : `var(--c${(i % 8) + 1})`}` }, h('span', {}, n), h('div', { class: 't' }, h('b', { style: `width:${v / max * 100}%` })), h('span', { class: 'n' }, brl0(v), c.net ? h('small', {}, ` · ${pct(v / c.net)}`) : null))) : h('p', { class: 'muted' }, 'Preencha os valores do mês para ver a distribuição.')));

  // Saldo por mês no ano
  const year = UI.cur.slice(0, 4);
  const ser = yearSeries(S.months, year, 'saldo', S.settings.rate);
  const mx = Math.max(...ser.map(v => Math.abs(v || 0)), 1);
  app.append(h('div', { class: 'card' }, h('h2', {}, 'Saldo final por mês em ' + year),
    h('div', { class: 'vbars' }, ser.map((v, i) => h('div', { class: 'c' + (v < 0 ? ' neg' : '') + (`${year}-${String(i + 1).padStart(2, '0')}` === UI.cur ? ' cur' : '') },
      v == null ? h('span', {}, '—') : h('span', {}, Math.round(v)), h('b', { style: `height:${v == null ? 0 : Math.abs(v) / mx * 130}px` }), h('span', {}, MESES_CURTO[i]))))));

  // Maiores variações vs mês anterior
  const pk = shiftMonth(UI.cur, -1), pm = S.months[pk];
  if (pm) {
    const a = itemMap(m), b = itemMap(pm);
    const diffs = [...new Set([...Object.keys(a), ...Object.keys(b)])].map(n => ({ n, d: (a[n] || 0) - (b[n] || 0), a: a[n] || 0, b: b[n] || 0 })).filter(x => Math.abs(x.d) >= 0.5).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 8);
    app.append(h('div', { class: 'card' }, h('h2', {}, `Maiores variações vs ${monthLabel(pk)}`),
      diffs.length ? h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Conta'), h('th', {}, 'Antes'), h('th', {}, 'Agora'), h('th', {}, 'Variação'))),
        h('tbody', {}, diffs.map(x => h('tr', {}, h('td', {}, x.n), h('td', {}, brl0(x.b)), h('td', {}, brl0(x.a)), h('td', { class: x.d > 0 ? 'neg' : 'pos' }, (x.d > 0 ? '▲ ' : '▼ ') + brl0(Math.abs(x.d))))))) : h('p', { class: 'muted' }, 'Sem variações.')));
  }
}

/* ---------- HISTÓRICO ---------- */
function viewHist() {
  const keys = sortedKeys();
  if (!keys.length) return app.append(h('div', { class: 'card empty' }, h('p', { class: 'muted' }, 'Crie e preencha alguns meses para acompanhar a evolução das contas.')));
  const years = [...new Set(keys.map(k => k.slice(0, 4)))].sort();
  const ya = UI.hist.ya && years.includes(UI.hist.ya) ? UI.hist.ya : (years[years.length - 2] || years[0]);
  const yb = UI.hist.yb && years.includes(UI.hist.yb) ? UI.hist.yb : years[years.length - 1];
  const opts = metricOptions(S.months);
  if (!opts.find(o => o.id === UI.hist.metric)) UI.hist.metric = opts[0].id;
  const metric = UI.hist.metric;
  const A = yearSeries(S.months, ya, metric, S.settings.rate), B = yearSeries(S.months, yb, metric, S.settings.rate);

  const sel = (val, items, on) => h('select', { onchange: e => { on(e.target.value); render(); } }, items.map(o => h('option', { value: o.v, selected: o.v === val ? '' : null }, o.l)));
  const groups = [...new Set(opts.map(o => o.g))];
  const metricSel = h('select', { onchange: e => { UI.hist.metric = e.target.value; render(); } },
    groups.map(g => h('optgroup', { label: g }, opts.filter(o => o.g === g).map(o => h('option', { value: o.id, selected: o.id === metric ? '' : null }, o.label)))));
  const yopts = years.map(y => ({ v: y, l: y }));

  app.append(h('div', { class: 'toolbar' }, h('strong', {}, 'Acompanhar:'), metricSel, h('span', { class: 'muted' }, 'comparar'), sel(ya, yopts, v => UI.hist.ya = v), h('span', { class: 'muted' }, 'com'), sel(yb, yopts, v => UI.hist.yb = v)));

  app.append(h('div', { class: 'card' },
    h('div', { class: 'legend', style: 'margin-bottom:8px' }, h('span', {}, h('i', { style: 'background:var(--series-a)' }), ya), h('span', {}, h('i', { style: 'background:var(--accent)' }), yb)),
    lineChart(A, B)));

  const isIncome = metric === 'net' || metric === 'saldo' || metric === 'reimb';
  const rows = MESES_CURTO.map((mn, i) => {
    const a = A[i], b = B[i];
    const aa = a != null && b != null && a !== 0 ? b / a - 1 : null;
    const prev = i > 0 ? B[i - 1] : null;
    const ma = b != null && prev != null && prev !== 0 ? b / prev - 1 : null;
    return h('tr', {}, h('td', {}, mn), h('td', {}, a == null ? '—' : brl(a)), h('td', {}, b == null ? '—' : brl(b)), cell(aa), cell(ma));
  });
  function cell(v) { if (v == null) return h('td', { class: 'muted' }, '—'); const up = v > 0; return h('td', { class: Math.abs(v) < 0.0005 ? '' : (up !== isIncome ? 'neg' : 'pos') }, (up ? '▲ ' : v < 0 ? '▼ ' : '') + pct(Math.abs(v))); }
  app.append(h('div', { class: 'card' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Mês'), h('th', {}, ya), h('th', {}, yb), h('th', { title: 'Contra o mesmo mês do ano anterior' }, '% AA'), h('th', { title: 'Contra o mês anterior' }, '% MA'))), h('tbody', {}, rows))));
}

function lineChart(A, B) {
  const W = 760, H = 260, pl = 56, pr = 12, pt = 12, pb = 26;
  const vals = [...A, ...B].filter(v => v != null);
  const mx = Math.max(...vals, 1) * 1.1, mn = 0;
  const x = i => pl + (W - pl - pr) * i / 11, y = v => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn));
  const ns = 'http://www.w3.org/2000/svg';
  const el = (t, a, txt) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img' });
  const g = el('g', { class: 'grid' }); svg.append(g);
  for (let i = 0; i <= 4; i++) { const v = mx * i / 4; g.append(el('line', { x1: pl, x2: W - pr, y1: y(v), y2: y(v) })); svg.append(el('text', { x: pl - 6, y: y(v) + 4, 'text-anchor': 'end' }, Math.round(v).toLocaleString('pt-BR'))); }
  MESES_CURTO.forEach((m, i) => svg.append(el('text', { x: x(i), y: H - 8, 'text-anchor': 'middle' }, m)));
  const draw = (S2, color) => {
    let d = '', pen = false;
    S2.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i) + ' ' + y(v); pen = true; });
    svg.append(el('path', { d, fill: 'none', stroke: color, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
    S2.forEach((v, i) => { if (v != null) { const c = el('circle', { cx: x(i), cy: y(v), r: 4, fill: color }); c.append(el('title', {}, `${MESES_CURTO[i]}: ${brl(v)}`)); svg.append(c); } });
  };
  draw(A, getComputedStyle(document.documentElement).getPropertyValue('--series-a').trim());
  draw(B, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  return svg;
}

/* ---------- RATEIO ---------- */
function viewRateio() {
  app.append(monthBar());
  const m = S.months[UI.cur];
  if (!m) return app.append(emptyMonth());
  const c = calc(m, S.settings.rate);
  const who = S.settings.partner || 'Amor';
  const msg = c.shared.length
    ? `Oi, ${who}! Rateio de ${monthLabel(UI.cur)}:\n\n` + c.shared.map(s => `• ${s.name}: ${brl(s.part)} (${s.pct}% de ${brl(s.value)})`).join('\n') + `\n\nTotal: ${brl(c.reimb)}`
    : '';
  app.append(h('div', { class: 'card' }, h('h2', {}, 'Contas divididas em ' + monthLabel(UI.cur)),
    c.shared.length ? h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Conta'), h('th', {}, 'Valor'), h('th', {}, '%'), h('th', {}, 'Parte dela(e)'))),
      h('tbody', {}, c.shared.map(s => h('tr', {}, h('td', {}, s.name), h('td', {}, brl(s.value)), h('td', {}, s.pct + '%'), h('td', {}, brl(s.part))))),
      h('tfoot', {}, h('tr', {}, h('td', {}, 'Total a receber'), h('td', {}, brl(c.shared.reduce((a, s) => a + s.value, 0))), h('td'), h('td', {}, brl(c.reimb)))))
      : h('p', { class: 'muted' }, 'Nenhuma conta dividida com valor neste mês. Na aba Mês, marque o checkbox das contas que vocês dividem.')));
  if (msg) {
    const ta = h('textarea', { class: 'msg' }, msg); ta.value = msg;
    app.append(h('div', { class: 'card' }, h('h2', {}, 'Mensagem pronta', h('button', { class: 'btn primary', onclick: async () => { try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand('copy'); } toast('Mensagem copiada!'); } }, 'Copiar')), ta));
  }
}

/* ---------- CONFIGURAÇÕES ---------- */
function viewConfig() {
  const rate = h('input', { type: 'number', min: '0', max: '100', value: S.settings.rate, style: 'width:90px', oninput: e => { S.settings.rate = num(e.target.value); save(); } });
  const partner = h('input', { value: S.settings.partner || '', placeholder: 'Nome (para a mensagem)', oninput: e => { S.settings.partner = e.target.value; save(); } });
  const file = h('input', { type: 'file', accept: 'application/json', style: 'display:none', onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d.months) throw 0; if (!confirm('Isto substitui TODOS os dados atuais pelo backup. Continuar?')) return; S = d; await Storage.save(S); applyTheme(); UI.cur = sortedKeys().pop() || nowKey(); render(); toast('Backup restaurado'); } catch { alert('Arquivo de backup inválido.'); }
  } });
  app.append(
    h('div', { class: 'card' }, h('h2', {}, 'Rateio'),
      h('div', { class: 'toolbar' }, h('span', {}, 'Percentual padrão da outra pessoa nas contas divididas:'), rate, '%'),
      h('div', { class: 'toolbar' }, h('span', {}, 'Nome dela(e):'), partner),
      h('p', { class: 'muted' }, 'Você pode sobrescrever o % por conta, na aba Mês.')),
    h('div', { class: 'card' }, h('h2', {}, 'Backup dos dados'),
      h('p', { class: 'muted' }, Storage.mode === 'cloud' ? 'Seus dados ficam salvos na sua conta (Firebase). "Restaurar backup" substitui tudo o que está na conta pelo conteúdo do arquivo, então serve também para enviar o histórico importado.' : 'Seus dados ficam salvos neste navegador. Exporte um backup de vez em quando.'),
      h('div', { class: 'toolbar' },
        h('button', { class: 'btn primary', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })), download: `controle-financeiro-${nowKey()}.json` }); a.click(); } }, 'Exportar backup (.json)'),
        h('button', { class: 'btn', onclick: () => file.click() }, 'Restaurar backup'), file)),
    h('div', { class: 'card' }, h('h2', {}, 'Zona de perigo'),
      h('button', { class: 'btn', style: 'color:var(--neg)', onclick: async () => { if (confirm('Apagar TODOS os meses e configurações desta conta?') && confirm('Tem certeza? Não dá para desfazer (exporte um backup antes).')) { S = { v: 1, settings: { rate: 35, theme: S.settings.theme }, months: {} }; await Storage.save(S); UI.cur = nowKey(); render(); } } }, 'Apagar todos os dados')));
}

/* ---------- início ---------- */
async function loadState() {
  S = { v: 1, settings: { rate: 35, theme: null }, months: {} };
  const saved = await Storage.load();
  if (saved && saved.months) S = saved;
  S.settings = { rate: 35, theme: null, ...S.settings };
  UI.cur = sortedKeys().pop() || nowKey(); UI.tab = 'mes';
}
(async function init() {
  Storage.init();
  if (Storage.mode === 'local') { await loadState(); applyTheme(); render(); return; }
  applyTheme(); render();
  Storage.onAuth(async user => {
    if (user) {
      app.innerHTML = '<div class="card empty muted">Carregando seus dados…</div>';
      try { await loadState(); } catch (e) { console.error(e); app.innerHTML = ''; app.append(h('div', { class: 'card empty' }, h('h2', { style: 'justify-content:center' }, 'Não consegui carregar seus dados'), h('p', { class: 'muted' }, 'Confira se as regras do Firestore foram publicadas. Detalhe: ' + (e.message || e)), h('button', { class: 'btn', onclick: () => Storage.signOut() }, 'Sair'))); return; }
    } else { S = { v: 1, settings: { rate: 35, theme: null }, months: {} }; }
    applyTheme(); render();
  });
})();
