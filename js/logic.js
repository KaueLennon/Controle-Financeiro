// Modelo de dados e cálculos (sem DOM).
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const MESES_CURTO = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];

let _uid = 0;
const uid = () => 'i' + Date.now().toString(36) + (_uid++).toString(36) + Math.random().toString(36).slice(2, 5);
const num = x => Number(x) || 0;
const sum = arr => arr.reduce((a, b) => a + num(b.value), 0);
const brl = v => num(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brl0 = v => Math.round(num(v)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const pct = v => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
const monthLabel = k => { const [y, m] = k.split('-'); return `${MESES[+m - 1]} ${y}`; };
const shiftMonth = (k, d) => { let [y, m] = k.split('-').map(Number); m += d; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };

const item = (name, extra = {}) => ({ id: uid(), name, value: 0, ...extra });
const bill = (name, shared = false) => ({ id: uid(), name, value: 0, shared, pct: '' });

function defaultMonth() {
  return {
    gross: 0,
    extras: ['Extra/Bônus', 'Hora Extra', 'Férias', 'Outros'].map(n => item(n)),
    taxes: ['INSS', 'IRRF'].map(n => item(n)),
    deductions: ['Seguro Vida', 'Plano de saúde', 'Almoço', 'Estacionamento', 'Odonto'].map(n => item(n)),
    groups: [
      { id: uid(), name: 'Diversos', items: [bill('Telefone'), bill('Academia')] },
      { id: uid(), name: 'Casa', items: [bill('Prestação Apartamento'), bill('Condomínio'), bill('Energia', true), bill('IPTU'), bill('Água'), bill('Gás'), bill('Internet', true)] },
      { id: uid(), name: 'Faculdade', items: [bill('Fies')] },
      { id: uid(), name: 'Carro', items: [bill('Gasolina'), bill('Seguro'), bill('Manutenção'), bill('IPVA')] },
      { id: uid(), name: 'Alimentação', items: [bill('Alimentação', true)] },
      { id: uid(), name: 'Economia/Investimentos', items: [bill('Inglês'), bill('Reserva Emergência'), bill('Hotel')] },
    ],
    card: [],
  };
}

function cloneMonth(m, keepValues) {
  const c = JSON.parse(JSON.stringify(m));
  const fresh = list => list.forEach(i => { i.id = uid(); if (!keepValues) i.value = 0; });
  ['extras', 'taxes', 'deductions', 'card'].forEach(k => fresh(c[k]));
  c.groups.forEach(g => { g.id = uid(); fresh(g.items); });
  if (!keepValues) { c.gross = 0; c.card = []; }
  return c;
}

function calc(m, rate) {
  const extras = sum(m.extras), taxes = sum(m.taxes), deductions = sum(m.deductions);
  const net = num(m.gross) + extras - taxes - deductions;
  const groupTotals = m.groups.map(g => ({ id: g.id, name: g.name, total: sum(g.items) }));
  const card = sum(m.card);
  const expenses = groupTotals.reduce((a, g) => a + g.total, 0) + card;
  const shared = [];
  const addShared = i => {
    if (i.shared && num(i.value) > 0) {
      const p = i.pct === '' || i.pct == null ? rate : num(i.pct);
      shared.push({ name: i.name, value: num(i.value), pct: p, part: num(i.value) * p / 100 });
    }
  };
  m.groups.forEach(g => g.items.forEach(addShared));
  m.deductions.forEach(addShared);
  m.card.forEach(addShared);
  const reimb = shared.reduce((a, s) => a + s.part, 0);
  return { extras, taxes, deductions, net, groupTotals, card, expenses, shared, reimb, saldo: net - expenses + reimb, saldoSemRateio: net - expenses };
}

// Valor por nome de conta (soma de itens com o mesmo nome).
function itemMap(m) {
  const map = {};
  m.groups.forEach(g => g.items.forEach(i => { map[i.name] = (map[i.name] || 0) + num(i.value); }));
  if (m.card.length) map['Cartão de crédito'] = sum(m.card);
  return map;
}

// Opções de métrica para o histórico.
function metricOptions(months) {
  const items = new Set(), groups = new Set();
  Object.values(months).forEach(m => {
    m.groups.forEach(g => { groups.add(g.name); g.items.forEach(i => items.add(i.name)); });
    if (m.card.length) items.add('Cartão de crédito');
  });
  const sort = s => [...s].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return [
    { id: 'net', label: 'Salário líquido', g: 'Totais' },
    { id: 'expenses', label: 'Contas total', g: 'Totais' },
    { id: 'reimb', label: 'Rateio a receber', g: 'Totais' },
    { id: 'saldo', label: 'Saldo final', g: 'Totais' },
    ...sort(groups).map(n => ({ id: 'g:' + n, label: n, g: 'Grupos' })),
    ...sort(items).map(n => ({ id: 'i:' + n, label: n, g: 'Contas' })),
  ];
}

function metricValue(m, metric, rate) {
  const c = calc(m, rate);
  if (metric === 'net') return c.net;
  if (metric === 'expenses') return c.expenses;
  if (metric === 'reimb') return c.reimb;
  if (metric === 'saldo') return c.saldo;
  if (metric.startsWith('g:')) return c.groupTotals.filter(g => g.name === metric.slice(2)).reduce((a, g) => a + g.total, 0);
  return itemMap(m)[metric.slice(2)] || 0;
}

function yearSeries(months, year, metric, rate) {
  return MESES_CURTO.map((_, i) => {
    const m = months[`${year}-${String(i + 1).padStart(2, '0')}`];
    return m ? metricValue(m, metric, rate) : null;
  });
}
