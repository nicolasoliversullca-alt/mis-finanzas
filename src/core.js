/* Lógica pura de la app (sin pantalla). Se prueba en node. */
const Core = (() => {
  const ACCOUNTS = [
    { id: 'b1', name: 'Banco 1', sub: 'Ventas', color: '#ff4a1c', init: 0, kind: 'banco' },
    { id: 'b2', name: 'Banco 2', sub: 'Capital', color: '#0f9d6b', init: 0, kind: 'banco' },
    { id: 'b3', name: 'Banco 3', sub: 'Personal', color: '#4f46e5', init: 0, kind: 'banco' },
    { id: 'en', name: 'Efectivo', sub: 'Negocios', color: '#e8457f', init: 0, kind: 'efectivo' },
    { id: 'ep', name: 'Efectivo', sub: 'Personal', color: '#f2a900', init: 0, kind: 'efectivo' },
  ];
  /* Colores para las cuentas y partes nuevas */
  const COLORS = ['#ff4a1c', '#0f9d6b', '#4f46e5', '#e8457f', '#f2a900', '#15a3c7', '#8a5cf6', '#6b625c', '#d4370c', '#2f855a'];
  const ACTS = [
    { id: 'bikinis', name: 'Tienda de bikinis', short: 'Bikinis', color: '#ff4a1c', kind: 'negocio' },
    { id: 'dulces', name: 'Tienda de dulces', short: 'Dulces', color: '#e8457f', kind: 'negocio' },
    { id: 'personal', name: 'Personal', short: 'Personal', color: '#4f46e5', kind: 'personal' },
    { id: 'capital', name: 'Capital', short: 'Capital', color: '#0f9d6b', kind: 'capital' },
  ];
  const CATS = {
    gasto: ['Mercadería', 'Alquiler', 'Servicios', 'Envíos', 'Publicidad', 'Ayudantes', 'Comida', 'Transporte',
      'Salud', 'Educación', 'Ropa', 'Hogar', 'Comisiones', 'Otros'],
    ingreso: ['Ventas', 'Sueldo', 'Regalo', 'Otros'],
    diezmo: ['Diezmo', 'Ofrenda'],
  };
  const TYPES = {
    gasto: 'Gasto', ingreso: 'Ingreso', transferencia: 'Transferencia', prestamo: 'Préstamo dado',
    cobro: 'Cobro de préstamo', diezmo: 'Diezmo u ofrenda', ajuste: 'Ajuste de saldo',
  };
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
    'octubre', 'noviembre', 'diciembre'];

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const addMonths = (s, n) => {
    const d = parseYmd(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return ymd(d);
  };
  const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
  const r2 = n => Math.round(n * 100) / 100;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const money = (n, dec, cur) => {
    const neg = n < 0; n = Math.abs(n);
    const fixed = dec === false || (dec !== true && Number.isInteger(r2(n))) ? Math.round(n).toString() : n.toFixed(2);
    const [i, f] = fixed.split('.');
    return (neg ? '-' : '') + (cur === 'USD' ? 'US$ ' : 'Bs ') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (f ? ',' + f : '');
  };
  const fmtDate = s => { const d = parseYmd(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
  const fmtDateLong = s => { const d = parseYmd(s); return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`; };

  /* Versión 2 de los datos: las cuentas, las partes y las categorías se guardan con los datos de cada persona,
     así cada quien las crea, renombra y oculta a su gusto. */
  function emptyData() {
    return {
      v: 2, accounts: ACCOUNTS.map(a => ({ ...a, cur: 'BOB' })), acts: ACTS.map(a => ({ ...a })), movs: [], loans: [],
      cats: { gasto: CATS.gasto.slice(), ingreso: CATS.ingreso.slice() }, budgets: {},
      settings: { name: '', diezmoOn: false, diezmoPct: 10, pinHash: null, salt: null, bioId: null, secretQ: null, secretHash: null, lastBackup: null, backupEvery: 'semanal', sample: false, created: Date.now() },
    };
  }

  /* Convierte datos viejos (v1) a v2 sin perder nada. Quien ya tenía la app conserva sus cuentas,
     sus partes y el diezmo activado. También completa lo que falte en datos v2. */
  function migrate(data) {
    if (data.v === 1) {
      data.accounts.forEach(a => { if (!a.kind) a.kind = /^e/.test(a.id) ? 'efectivo' : 'banco'; });
      data.acts = ACTS.map(a => ({ ...a }));
      data.cats = { gasto: CATS.gasto.slice(), ingreso: CATS.ingreso.slice() };
      data.settings.diezmoOn = true;
      if (data.settings.name === undefined) data.settings.name = '';
      data.v = 2;
    }
    data.accounts.forEach(a => { if (!a.kind) a.kind = 'banco'; if (a.sub === undefined) a.sub = ''; });
    if (!Array.isArray(data.acts) || !data.acts.length) data.acts = ACTS.map(a => ({ ...a }));
    if (!data.cats || typeof data.cats !== 'object') data.cats = {};
    for (const k of ['gasto', 'ingreso']) if (!Array.isArray(data.cats[k])) data.cats[k] = CATS[k].slice();
    if (data.settings.diezmoOn === undefined) data.settings.diezmoOn = false;
    if (data.settings.name === undefined) data.settings.name = '';
    if (!BACKUP_DAYS.hasOwnProperty(data.settings.backupEvery)) data.settings.backupEvery = 'semanal';
    data.accounts.forEach(a => { if (a.cur !== 'USD') a.cur = 'BOB'; });
    if (!data.budgets || typeof data.budgets !== 'object') data.budgets = {};
    return data;
  }
  /* Moneda: cada cuenta es en bolivianos (BOB) o en dólares (USD). Un movimiento tiene la moneda de su cuenta.
     En una transferencia entre monedas distintas, fx = bolivianos por 1 dólar y amountTo = lo que llega. */
  const curOf = (data, id) => ((data.accounts.find(a => a.id === id) || {}).cur === 'USD' ? 'USD' : 'BOB');
  const movCur = (data, m) => curOf(data, m.from || m.to);
  const crossCur = (data, m) => m.type === 'transferencia' && m.from && m.to && curOf(data, m.from) !== curOf(data, m.to);
  function convert(data, m) { const fx = +m.fx; if (!(fx > 0)) return 0; return r2(curOf(data, m.from) === 'USD' ? m.amount * fx : m.amount / fx); }
  /* Presupuestos del mes (en Bs): cuánto se lleva gastado en cada categoría con límite */
  function budgetStatus(data, prefix) {
    const s = summary(data, prefix); const out = [];
    for (const cat in data.budgets || {}) {
      const limit = +data.budgets[cat]; if (!(limit > 0)) continue;
      const spent = r2(s.cats[cat] || 0); out.push({ cat, limit, spent, left: r2(limit - spent), pct: Math.round(spent / limit * 100) });
    }
    return out.sort((a, b) => b.pct - a.pct);
  }
  /* Recordatorio de respaldo: cada cuántos días toca (nunca = no recuerda) */
  const BACKUP_DAYS = { diario: 1, semanal: 7, nunca: 0 };
  function backupDue(data, now) {
    const days = BACKUP_DAYS[data.settings.backupEvery] === undefined ? 7 : BACKUP_DAYS[data.settings.backupEvery];
    if (!days || data.settings.sample || !data.movs.length) return false;
    const lb = data.settings.lastBackup;
    return !lb || now - lb >= days * 864e5 - 36e5; // una hora de margen: "cada día" no depende del minuto exacto
  }

  const accLabel = a => a ? (a.sub ? `${a.name} ${a.sub}` : a.name) : '';
  const shown = list => list.filter(x => !x.hidden);
  const actOfKind = (data, kind) => (shown(data.acts).find(a => a.kind === kind) || data.acts.find(a => a.kind === kind) || {}).id || '';

  const active = data => data.movs.filter(m => !m.void);

  /* Saldo de cada cuenta: saldo inicial + entradas - salidas */
  function balances(data, upTo) {
    const b = {}; data.accounts.forEach(a => { b[a.id] = a.init || 0; });
    for (const m of active(data)) {
      if (upTo && m.date > upTo) continue;
      if (m.from && b[m.from] !== undefined) b[m.from] -= m.amount;
      if (m.to && b[m.to] !== undefined) b[m.to] += m.amountTo != null ? m.amountTo : m.amount;
    }
    for (const k in b) b[k] = r2(b[k]);
    return b;
  }

  function loanInfo(data, loan, today) {
    const ms = active(data).filter(m => m.loan === loan.id);
    const lent = r2(ms.filter(m => m.type === 'prestamo').reduce((s, m) => s + m.amount, 0));
    const pays = ms.filter(m => m.type === 'cobro').sort((a, b) => a.date < b.date ? -1 : 1);
    const interest = r2(pays.reduce((s, m) => s + (m.interest || 0), 0));
    const capitalBack = r2(pays.reduce((s, m) => s + m.amount - (m.interest || 0), 0));
    const pending = r2(Math.max(0, lent - capitalBack));
    const startMov = ms.find(m => m.type === 'prestamo');
    const date = startMov ? startMov.date : loan.date;
    const monthly = r2(pending * (loan.rate || 0) / 100);
    let status = 'aldia', daysLeft = null;
    if (pending <= 0.005) status = 'pagado';
    else if (loan.due) {
      daysLeft = daysBetween(today, loan.due);
      if (daysLeft < 0) status = 'vencido'; else if (daysLeft <= 7) status = 'pronto';
    }
    return { ...loan, date, lent, pays, interest, capitalBack, pending, monthly, status, daysLeft, from: startMov && startMov.from };
  }

  const loansInfo = (data, today) => data.loans.map(l => loanInfo(data, l, today))
    .filter(l => l.lent > 0 || l.pays.length);

  /* Resumen de un periodo: prefijo 'YYYY-MM' o 'YYYY' */
  function summary(data, prefix) {
    const ms = active(data).filter(m => m.date.startsWith(prefix));
    const s = {
      acts: {}, cats: {}, ingresos: 0, gastos: 0, sueldo: 0, intereses: 0, diezmo: 0, ofrenda: 0,
      prestado: 0, cobradoCapital: 0, transferido: 0, count: ms.length,
    };
    data.acts.forEach(a => { s.acts[a.id] = { in: 0, out: 0 }; });
    s.usd = { in: 0, out: 0, count: 0 }; // lo que pasa en cuentas en dólares se cuenta aparte (no se mezcla con Bs)
    for (const m of ms) {
      if (movCur(data, m) === 'USD' && m.type !== 'transferencia') {
        s.usd.count++; if (m.type === 'ingreso' || m.type === 'cobro') s.usd.in += m.amount; else if (m.type === 'gasto' || m.type === 'diezmo') s.usd.out += m.amount;
        continue;
      }
      if (m.type === 'ingreso') {
        s.ingresos += m.amount; if (s.acts[m.act]) s.acts[m.act].in += m.amount;
        if (m.cat === 'Sueldo') s.sueldo += m.amount;
      } else if (m.type === 'gasto') {
        s.gastos += m.amount; if (s.acts[m.act]) s.acts[m.act].out += m.amount;
        const c = m.cat || 'Otros'; s.cats[c] = (s.cats[c] || 0) + m.amount;
      } else if (m.type === 'cobro') {
        s.intereses += m.interest || 0; s.cobradoCapital += m.amount - (m.interest || 0);
      } else if (m.type === 'diezmo') {
        if (m.cat === 'Ofrenda') s.ofrenda += m.amount; else s.diezmo += m.amount;
      } else if (m.type === 'prestamo') s.prestado += m.amount;
      else if (m.type === 'transferencia') s.transferido += m.amount;
    }
    const sum = (kind, k) => r2(data.acts.filter(a => a.kind === kind).reduce((x, a) => x + s.acts[a.id][k], 0));
    s.ganTiendas = r2(sum('negocio', 'in') - sum('negocio', 'out'));
    s.personalIn = sum('personal', 'in'); s.personalOut = sum('personal', 'out');
    s.gastoCapital = sum('capital', 'out');
    s.gananciaReal = r2(s.ganTiendas + s.intereses - s.gastoCapital);
    s.ingresoReal = r2(s.personalIn + Math.max(0, s.ganTiendas) + s.intereses);
    s.diezmoSugerido = data.settings.diezmoOn ? r2(s.ingresoReal * (data.settings.diezmoPct || 0) / 100) : 0;
    s.diezmoFalta = r2(Math.max(0, s.diezmoSugerido - s.diezmo));
    s.usd.in = r2(s.usd.in); s.usd.out = r2(s.usd.out);
    for (const k of ['ingresos', 'gastos', 'sueldo', 'intereses', 'diezmo', 'ofrenda', 'prestado', 'cobradoCapital', 'transferido']) s[k] = r2(s[k]);
    return s;
  }

  function monthSeries(data, endPrefix, n) {
    const [y, m] = endPrefix.split('-').map(Number); const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1); const p = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      const s = summary(data, p);
      out.push({ p, label: MONTHS[d.getMonth()].slice(0, 3), in: r2(s.ingresos + s.intereses), out: r2(s.gastos), s });
    }
    return out;
  }

  function alerts(data, today) {
    const out = [];
    for (const l of loansInfo(data, today)) {
      if (l.status === 'vencido') out.push({ kind: 'bad', text: `${l.person} debía pagar el ${fmtDate(l.due)}. Faltan ${money(l.pending)}.`, loan: l.id });
      else if (l.status === 'pronto') out.push({ kind: 'warn', text: l.daysLeft === 0 ? `El préstamo de ${l.person} vence hoy (${money(l.pending)}).` : `El préstamo de ${l.person} vence en ${l.daysLeft} día${l.daysLeft === 1 ? '' : 's'} (${money(l.pending)}).`, loan: l.id });
    }
    const s = summary(data, today.slice(0, 7));
    if (data.settings.diezmoOn && s.diezmoFalta > 0 && s.ingresoReal > 0) out.push({ kind: 'info', text: `Diezmo de ${MONTHS[parseYmd(today).getMonth()]}: faltan ${money(s.diezmoFalta)} de ${money(s.diezmoSugerido)}.`, go: 'reportes' });
    for (const b of budgetStatus(data, today.slice(0, 7))) {
      if (b.pct >= 100) out.push({ kind: 'bad', text: `Te pasaste del presupuesto de ${b.cat}: llevas ${money(b.spent)} de ${money(b.limit)}.`, go: 'reportes' });
      else if (b.pct >= 80) out.push({ kind: 'warn', text: `${b.cat}: ya usaste el ${b.pct}% de tu presupuesto (quedan ${money(b.left)}).`, go: 'reportes' });
    }
    const lb = data.settings.lastBackup;
    if (backupDue(data, Date.now())) out.push({ kind: 'info', text: lb ? (data.settings.backupEvery === 'diario' ? 'Hoy todavía no guardaste tu respaldo.' : 'Tu último respaldo tiene más de una semana.') : 'Todavía no guardaste un respaldo de tus datos.', go: 'respaldo' });
    return out;
  }

  /* Revisa un movimiento antes de guardar: devuelve la lista de lo que falta */
  function missing(m, data) {
    const f = [];
    if (!m.type) return ['tipo'];
    if (!(m.amount > 0)) f.push('monto');
    if (!m.date) f.push('fecha');
    const needFrom = ['gasto', 'transferencia', 'prestamo', 'diezmo'].includes(m.type) || (m.type === 'ajuste' && m.dir === '-');
    const needTo = ['ingreso', 'transferencia', 'cobro'].includes(m.type) || (m.type === 'ajuste' && m.dir === '+');
    if (needFrom && !m.from) f.push(m.type === 'transferencia' ? 'cuenta de salida' : 'cuenta');
    if (needTo && !m.to) f.push(m.type === 'transferencia' ? 'cuenta de entrada' : 'cuenta');
    if (m.type === 'transferencia' && m.from && m.from === m.to) f.push('dos cuentas distintas');
    if (data && crossCur(data, m) && !(+m.fx > 0)) f.push('tipo de cambio');
    if (['gasto', 'ingreso'].includes(m.type)) { if (!m.act) f.push('de qué parte'); if (!m.cat) f.push('categoría'); }
    if (m.type === 'diezmo' && !m.cat) f.push('diezmo u ofrenda');
    if (m.type === 'prestamo') { if (!m.person) f.push('persona'); if (!(m.rate >= 0) || m.rate === '' || m.rate === null) f.push('interés'); if (!m.due) f.push('vencimiento'); }
    if (m.type === 'cobro') {
      if (!m.loan) f.push('préstamo');
      if (m.interest > m.amount) f.push('interés menor al monto');
      else if (m.loan && data) {
        const l = data.loans.find(x => x.id === m.loan);
        if (l) { const li = loanInfo(data, l, ymd(new Date())); const cap = m.amount - (m.interest || 0); const already = m.prev ? (data.movs.find(x => x.id === m.prev) || {}) : {}; const room = li.pending + (already.loan === m.loan && !already.void ? already.amount - (already.interest || 0) : 0); if (cap > room + 0.005) f.push(`capital mayor a lo que debe (${money(room)})`); }
      }
    }
    return f;
  }

  /* Guarda un movimiento nuevo o una corrección. La versión anterior queda en el historial. */
  function save(data, m) {
    const clean = { ...m, id: uid(), amount: r2(+m.amount), created: Date.now() };
    if (clean.type === 'ajuste') { if (clean.dir === '+') clean.from = ''; else clean.to = ''; }
    if (!['gasto', 'ingreso'].includes(clean.type)) { if (clean.type !== 'diezmo') clean.cat = ''; clean.act = clean.type === 'diezmo' ? actOfKind(data, 'personal') : ''; }
    if (clean.type !== 'cobro') clean.interest = 0; else clean.interest = r2(+clean.interest || 0);
    if (crossCur(data, clean)) { clean.fx = +clean.fx; clean.amountTo = convert(data, clean); } else { delete clean.fx; delete clean.amountTo; }
    if (clean.type === 'prestamo') {
      let loan = clean.loan && data.loans.find(l => l.id === clean.loan);
      if (!loan) { loan = { id: uid(), person: '', rate: 0, due: '', note: '' }; data.loans.push(loan); }
      Object.assign(loan, { person: clean.person.trim(), rate: +clean.rate || 0, due: clean.due, note: clean.note || '' });
      clean.loan = loan.id;
    }
    delete clean.person; delete clean.rate; delete clean.due;
    if (clean.type !== 'prestamo' && clean.type !== 'cobro') clean.loan = '';
    if (m.prev) {
      const old = data.movs.find(x => x.id === m.prev);
      if (old) old.void = { at: Date.now(), why: 'corregido', by: clean.id };
    }
    data.movs.push(clean);
    return clean;
  }

  function annul(data, id, why) {
    const m = data.movs.find(x => x.id === id);
    if (m && !m.void) m.void = { at: Date.now(), why: why || 'anulado' };
    return m;
  }

  function historyOf(data, id) {
    const chain = []; let cur = data.movs.find(x => x.id === id);
    while (cur) { chain.unshift(cur); cur = cur.prev ? data.movs.find(x => x.id === cur.prev) : null; }
    let next = data.movs.find(x => x.prev === id);
    while (next) { chain.push(next); next = data.movs.find(x => x.prev === next.id); }
    return chain;
  }

  function describe(m, data) {
    const acc = id => accLabel(data.accounts.find(x => x.id === id));
    const loan = m.loan && data.loans.find(l => l.id === m.loan);
    switch (m.type) {
      case 'gasto': return { title: m.note || m.cat, sub: `${(data.acts.find(a => a.id === m.act) || {}).short || ''} · ${m.cat} · ${acc(m.from)}`, sign: -1 };
      case 'ingreso': return { title: m.note || m.cat, sub: `${(data.acts.find(a => a.id === m.act) || {}).short || ''} · ${m.cat} · ${acc(m.to)}`, sign: 1 };
      case 'transferencia': return { title: m.note || 'Transferencia', sub: `${acc(m.from)} → ${acc(m.to)}`, sign: 0 };
      case 'prestamo': return { title: `Préstamo a ${loan ? loan.person : '?'}`, sub: `${acc(m.from)}${loan && loan.rate ? ' · ' + loan.rate + '% al mes' : ''}`, sign: -1 };
      case 'cobro': return { title: `Pago de ${loan ? loan.person : '?'}`, sub: `${m.interest ? 'Interés ' + money(m.interest) + ' · ' : ''}${acc(m.to)}`, sign: 1 };
      case 'diezmo': return { title: m.cat || 'Diezmo', sub: acc(m.from), sign: -1 };
      case 'ajuste': return { title: m.note || 'Ajuste de saldo', sub: acc(m.from || m.to), sign: m.from ? -1 : 1 };
    }
    return { title: '', sub: '', sign: 0 };
  }

  /* ---------- Intérprete de frases (sin IA) ---------- */
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function toNumber(raw) {
    let s = raw.replace(/\s/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    else s = s.replace(',', '.');
    const n = parseFloat(s); return isNaN(n) ? null : n;
  }

  const ACC_RX = [
    ['b1', /\b(banco\s*(1|uno)|b1|cuenta\s+de\s+ventas|banco\s+de\s+ventas)\b/g],
    ['b2', /\b(banco\s*(2|dos)|b2|cuenta\s+(de\s+)?capital|banco\s+(de\s+)?capital|(del|al|a|desde|en\s+el|de\s+mi|a\s+mi|mi)\s+capital)\b/g],
    ['b3', /\b(banco\s*(3|tres)|b3|cuenta\s+personal|banco\s+personal)\b/g],
    ['ef', /\b(efectivo|caja|billetera|cajero|en\s+mano|plata\s+fisica)\b/g],
  ];

  const CAT_RX = [
    ['Ayudantes', /\b(ayudante|vendedora|empleada|trabajador|sueldo\s+de|pago\s+a\s+la\s+chica)/],
    ['Mercadería', /\b(mercaderia|telas?|insumos?|producto|stock|bolsas|cintas|hilo|empaques?|caramelos\s+para|dulces\s+para\s+vender|reponer)/],
    ['Alquiler', /\b(alquiler|anticretico|renta\s+del\s+local)/],
    ['Servicios', /\b(luz|agua|internet|telefono|credito\s+del\s+celular|gas\b|servicios?)/],
    ['Envíos', /\b(envios?|delivery|courier|flete|encomienda)/],
    ['Publicidad', /\b(publicidad|anuncios?|facebook|tiktok|instagram|promocion)/],
    ['Comida', /\b(comida|almuerzo|cena|desayuno|mercado|supermercado|restaurante|pollo|pan\b|verduras)/],
    ['Transporte', /\b(taxi|micro|pasajes?|transporte|gasolina|combustible|trufi|uber|bus)/],
    ['Salud', /\b(farmacia|medic|doctor|salud|remedio|dentista|clinica|consulta)/],
    ['Educación', /\b(curso|colegio|universidad|libros?|educacion|matricula|pension)/],
    ['Ropa', /\b(ropa|zapatos|zapatillas|vestido|polera|pantalon)/],
    ['Hogar', /\b(casa|hogar|muebles|limpieza|detergente)/],
    ['Comisiones', /\b(comision|mantenimiento\s+de\s+cuenta|cargo\s+del\s+banco)/],
  ];

  const STOP = new Set(['Hoy', 'Ayer', 'Anteayer', 'Banco', 'Bs', 'Salio', 'Salió', 'Me', 'Le', 'Les', 'Pague', 'Pagué', 'Gaste', 'Gasté',
    'Cobre', 'Cobré', 'Preste', 'Presté', 'El', 'La', 'Los', 'Las', 'De', 'Del', 'Al', 'En', 'Por', 'Para', 'Con', 'Y', 'Un', 'Una',
    'Mi', 'Mis', 'Efectivo', 'Capital', 'Ventas', 'Personal', 'Tienda', 'Interes', 'Interés', 'Pago', 'Pagó', 'Recibi', 'Recibí',
    'Transferi', 'Transferí', 'Pase', 'Pasé', 'Deposite', 'Deposité', 'Diezmo', 'Ofrenda', 'Compre', 'Compré', 'Vendi', 'Vendí',
    'Devolvio', 'Devolvió', 'Abono', 'Abonó', 'Hace', 'Que', 'Lo', 'Se', 'Su', 'A', 'Desde', 'Hasta', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre', 'Dinero', 'Plata', 'Cuenta', 'Quiero', 'Registra', 'Anota', 'Todo', 'Solo', 'Ya']);

  function findName(orig, extra) {
    const rx = /\b([A-ZÁÉÍÓÚÑ][a-záéíóúñü]+)(\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+)?/g; let m;
    const stop = w => STOP.has(w) || (extra && extra.has(norm(w)));
    while ((m = rx.exec(orig))) {
      const w1 = m[1], w2 = m[2] ? m[2].trim() : '';
      if (stop(w1)) { if (w2 && !stop(w2)) return w2; continue; }
      return w2 && !stop(w2) ? `${w1} ${w2}` : w1;
    }
    const low = /\b(?:a|de|le\s+preste\s+a)\s+(?:la\s+|el\s+|don\s+|dona\s+)?([a-zñ]{3,})\b/.exec(norm(orig).replace(/\b(banco|cuenta|capital|efectivo|interes|bs|mi|la|el|mercaderia)\b.*$/, ''));
    return low ? low[1][0].toUpperCase() + low[1].slice(1) : '';
  }

  /* números escritos con letras: "cincuenta y cinco" → 55, "dos mil quinientos" → 2500 */
  const NW = { cero: 0, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
    dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26,
    veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
    doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900, mil: 1000 };
  NW.doscientas = 200; NW.trescientas = 300; NW.cuatrocientas = 400; NW.quinientas = 500; NW.seiscientas = 600; NW.setecientas = 700; NW.ochocientas = 800; NW.novecientas = 900;
  const NWRX = new RegExp('\\b(?:(?:un|una)\\s+(?=mil\\b))?(?:' + Object.keys(NW).join('|') + ')(?:\\s+(?:y\\s+)?(?:' + Object.keys(NW).join('|') + '))*\\b', 'g');
  function wordsToNumbers(t) {
    return t.replace(NWRX, (run, at) => {
      if (/^mil\b/.test(run) && /\d\s*$/.test(t.slice(0, at))) return run; // "2 mil" lo entiende la parte de montos
      if (/^ciento\b/.test(run) && /\bpor\s+$/.test(t.slice(0, at))) return run; // "5 por ciento"
      const w = run.split(/\s+/).filter(x => x !== 'y' && x !== 'un' && x !== 'una');
      // "por dos meses", "en tres cuotas": se deja con letras (lo entiende la parte de plazos)
      if (w.length === 1 && NW[w[0]] < 13 && /^\s+(mes|meses|semana|semanas|dia|dias|cuota|cuotas|vez|veces|hijo|hijos|persona|personas|hora|horas|ano|anos)\b/.test(t.slice(at + run.length))) return run;
      let total = 0, cur = 0;
      w.forEach(x => { const n = NW[x]; if (n === 1000) { total += (cur || 1) * 1000; cur = 0; } else cur += n; });
      return String(total + cur);
    });
  }
  // la cuenta que la persona usa más para una categoría (en sus últimos gastos)
  function usualAccount(data, type, cat) {
    if (!cat) return '';
    const count = {}; let best = '', max = 0;
    data.movs.filter(m => !m.void && m.type === type && m.cat === cat && m.from).slice(-40).forEach(m => { count[m.from] = (count[m.from] || 0) + 1; });
    Object.keys(count).forEach(id => { const a = data.accounts.find(x => x.id === id); if (a && !a.hidden && count[id] > max) { max = count[id]; best = id; } });
    return max >= 2 ? best : '';
  }

  function parse(text, data, today) {
    const orig = text.trim(); let t = ' ' + wordsToNumbers(norm(orig)) + ' ';
    const r = { type: '', amount: null, from: '', to: '', act: '', cat: '', date: today, note: '', person: '', rate: null, due: '', loan: '', interest: 0, dir: '', guessed: [] };
    const guess = (k, v) => { if (!r[k]) { r[k] = v; r.guessed.push(k); } };
    // lo que cada persona personalizó: cuentas, partes y categorías visibles
    const accs = shown(data.accounts), has = id => accs.some(a => a.id === id);
    const acts = shown(data.acts), actHas = id => acts.some(a => a.id === id);
    const kindOf = id => (data.acts.find(a => a.id === id) || {}).kind;
    const lbl = a => norm(accLabel(a));
    // cuenta sugerida: la de siempre (b1, b2...) si existe; si no, la que tenga esa palabra en su nombre
    const accLike = (legacy, rx, kind) => has(legacy) ? legacy : (accs.find(a => (!kind || a.kind === kind) && rx.test(lbl(a))) || {}).id || '';
    const PERSONAL = actOfKind(data, 'personal'), CAPITAL = actOfKind(data, 'capital');
    const escRx = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordRx = x => new RegExp('\\b' + escRx(x) + '\\b');

    // tipo
    if (/\b(diezmo|diezme|ofrenda|ofrende)/.test(t)) r.type = 'diezmo';
    else if (/\b(transferi|transferencia|pase\b|pase\s|movi\b|deposite|retire|saque|lleve\s+al\s+banco)/.test(t)) r.type = 'transferencia';
    else if (/\b(vendi|venta|ventas)\b/.test(t) && !/\bprest/.test(t)) r.type = 'ingreso';
    else if (/\b(me\s+(pago|pagaron|devolvio|abono|cancelo|dio)|cobre\s+(el|del|un|una|la)?\s*(prestamo|cuota|interes)|cobre\s+a\b|abono\b|abonaron|cuota\s+de|devolvio)/.test(t)) r.type = 'cobro';
    else if (/\b(le\s+preste|les\s+preste|preste\b|prestamo\s+(a|para)\b|di\s+un\s+prestamo|le\s+di\s+prestado)/.test(t)) r.type = 'prestamo';
    else if (/\b(faltaban|sobraban|ajuste|corregir\s+saldo)/.test(t)) r.type = 'ajuste';
    else if (/\b(gaste|gasto|gastos|pague|pago\s+de|compre|compra|pagamos|invert)/.test(t)) r.type = 'gasto';
    else if (/\b(vendi|venta|ventas|ingreso|ingresaron|recibi|cobre|sueldo|salario|me\s+depositaron|me\s+pagaron|gane)/.test(t)) r.type = 'ingreso';

    // fecha
    let mm;
    if (/\banteayer|antier\b/.test(t)) r.date = addDays(today, -2);
    else if (/\bayer\b/.test(t)) r.date = addDays(today, -1);
    if ((mm = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(t))) {
      let y = mm[3] ? +mm[3] : +today.slice(0, 4); if (y < 100) y += 2000;
      const d = `${y}-${pad(+mm[2])}-${pad(+mm[1])}`; if (!mm[3] && d > today) r.date = `${y - 1}-${pad(+mm[2])}-${pad(+mm[1])}`; else r.date = d;
      t = t.replace(mm[0], ' ');
    } else if ((mm = new RegExp(`\\bel\\s+(\\d{1,2})(?:\\s+de\\s+(${MONTHS.join('|')}))?\\b`).exec(t)) && !/\bel\s+\d+\s*(bs|bolivianos|%)/.test(mm[0] + t.slice(mm.index + mm[0].length, mm.index + mm[0].length + 4))) {
      const day = +mm[1]; const y0 = +today.slice(0, 4); let mo = mm[2] ? MONTHS.indexOf(mm[2]) + 1 : +today.slice(5, 7);
      let d = `${y0}-${pad(mo)}-${pad(day)}`; if (d > today) d = mm[2] ? `${y0 - 1}-${pad(mo)}-${pad(day)}` : addMonths(d, -1);
      if (day >= 1 && day <= 31) { r.date = d; t = t.replace(mm[0], ' '); }
    }

    // porcentaje e interés
    if ((mm = /(\d+(?:[.,]\d+)?)\s*(%|por\s*ciento)/.exec(t))) { r.rate = toNumber(mm[1]); t = t.replace(mm[0], ' '); }
    if ((mm = /\b(?:por|a|en)\s+(\d{1,2}|un|una|dos|tres|cuatro|seis)\s+(mes|meses|semana|semanas)\b/.exec(t))) {
      const w = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, seis: 6 }; const n = w[mm[1]] || +mm[1];
      r.due = /seman/.test(mm[2]) ? addDays(r.date, n * 7) : addMonths(r.date, n); t = t.replace(mm[0], ' ');
    }
    if ((mm = /\b(?:hasta|vence|para)\s+el\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/.exec(norm(orig)))) {
      let y = mm[3] ? +mm[3] : +today.slice(0, 4); if (y < 100) y += 2000; let d = `${y}-${pad(+mm[2])}-${pad(+mm[1])}`; if (d < r.date) d = `${y + 1}-${pad(+mm[2])}-${pad(+mm[1])}`; r.due = d;
    }
    const NUM = '(\\d[\\d.,]*\\d|\\d)(\\s*mil\\b)?';
    const num = (s, k) => { let n = toNumber(s); if (k) n *= 1000; return n; };
    if (r.type === 'cobro') {
      let im = new RegExp(`(\\by\\b|\\bmas\\b|\\bademas\\b|\\bcon\\b)?\\s*(?:bs\\.?\\s*)?${NUM}\\s*(?:bs\\.?\\s*)?(?:de|en)\\s+interes(?:es)?`).exec(t);
      let plus = false;
      if (im) { plus = !!im[1]; r.interest = num(im[2], im[3]); t = t.replace(im[0], ' '); }
      else if ((im = new RegExp(`(\\by\\b|\\bmas\\b)?\\s*interes(?:es)?\\s*(?:de)?\\s*(?:bs\\.?\\s*)?${NUM}`).exec(t))) { plus = !!im[1]; r.interest = num(im[2], im[3]); t = t.replace(im[0], ' '); }
      else if (/\bsolo\s+(el\s+)?interes/.test(t)) r.interest = -1;
      r._plus = plus;
    }
    // monto
    const am = new RegExp(`(?:bs\\.?|bolivianos)\\s*${NUM}`).exec(t) || new RegExp(`${NUM}\\s*(?:bs\\b|bs\\.|bolivianos)`).exec(t) || new RegExp(`(?:^|[^\\w/])${NUM}(?![\\w/%])`).exec(t)
      || (/\bmil\b/.test(t) ? ['mil', '1', ' mil'] : null);
    if (am) r.amount = num(am[1], am[2]);
    if (r.type === 'cobro') {
      if (r.interest === -1) r.interest = r.amount || 0;
      if (r._plus && r.amount) r.amount = r2(r.amount + r.interest);
      if (!r.amount && r.interest > 0) r.amount = r.interest;
    }
    delete r._plus;

    // cuentas (con su posición y si van con "de" o "a")
    let hits = [];
    const roleOf = (i, word) => {
      const before = t.slice(Math.max(0, i - 14), i);
      let role = '';
      if (/(del|de\s+la|de|desde|salio\s+de(l)?|saque\s+de(l)?|retire\s+de(l)?)\s*(mi\s+|la\s+|el\s+)?(cuenta\s+)?$/.test(before)) role = 'from';
      else if (/(al|a\s+la|a|hacia|en|para|entro\s+a(l)?|deposite\s+en)\s*(mi\s+|la\s+|el\s+)?(cuenta\s+)?$/.test(before)) role = 'to';
      if (/^(del|al|a|desde|en\s+el|de\s+mi|a\s+mi|mi)\s/.test(word)) role = /^(del|desde|de\s+mi)/.test(word) ? 'from' : 'to';
      return role;
    };
    for (const [id, rx] of ACC_RX) {
      if (id !== 'ef' && !has(id)) continue;
      rx.lastIndex = 0; let h;
      while ((h = rx.exec(t))) hits.push({ id, i: h.index, role: roleOf(h.index, h[0]), word: h[0] });
    }
    // los nombres de las cuentas de cada persona ("Tigo Money", "Banco Unión Ahorro"...)
    const names = [];
    for (const a of accs) {
      names.push([a.id, lbl(a)]);
      const n = norm(a.name);
      if (a.sub && n.length >= 3 && accs.filter(b => norm(b.name) === n).length === 1) names.push([a.id, n]);
    }
    for (const [id, n] of names) {
      if (n.length < 3) continue; const rx = new RegExp('\\b' + escRx(n) + '\\b', 'g'); let h;
      while ((h = rx.exec(t))) hits.push({ id, i: h.index, role: roleOf(h.index, h[0]), word: h[0] });
    }
    // si dos se pisan (ej: "efectivo" y "efectivo personal"), queda la más larga
    hits.sort((a, b) => a.i - b.i || b.word.length - a.word.length);
    hits = hits.filter((h, k) => !hits.some((o, j) => j !== k && o.i <= h.i && o.i + o.word.length >= h.i + h.word.length && (o.word.length > h.word.length || (o.word.length === h.word.length && j < k))));

    // actividad
    if (actHas('bikinis') && /\bbikini|tienda\s+de\s+ropa\s+de\s+bano|trajes?\s+de\s+bano/.test(t)) r.act = 'bikinis';
    else if (actHas('dulces') && /\bdulce|golosina|caramelo|chocolate|tienda\s+de\s+dulces/.test(t)) r.act = 'dulces';
    else {
      // las partes que cada persona creó, por su nombre o su nombre corto
      const own = acts.filter(a => !['bikinis', 'dulces', 'personal', 'capital'].includes(a.id))
        .map(a => [a.id, [norm(a.name), norm(a.short || '')].filter(x => x.length >= 3)]).find(([, ws]) => ws.some(w => wordRx(w).test(t)));
      if (own) r.act = own[0];
      else if (PERSONAL && /\b(personal|para\s+mi|mio|de\s+la\s+casa)\b/.test(t) && !/\b(banco\s+personal|cuenta\s+personal)\b/.test(t)) r.act = PERSONAL;
    }

    // categoría
    // primero las categorías que la persona agregó; después las de siempre (solo si no las quitó)
    const ownCat = type => data.cats[type].filter(c => !CATS[type].includes(c)).find(c => norm(c).length >= 3 && wordRx(norm(c)).test(t));
    const stdCat = () => { for (const [c, rx] of CAT_RX) if (data.cats.gasto.includes(c) && rx.test(t)) return c; return ''; };
    if (!r.type && (ownCat('gasto') || stdCat())) r.type = 'gasto';
    if (r.type === 'gasto') r.cat = ownCat('gasto') || stdCat();
    if (r.type === 'ingreso' && ownCat('ingreso')) r.cat = ownCat('ingreso');
    else if (r.type === 'ingreso') {
      if (/\b(sueldo|salario|quincena|me\s+pagaron\s+el\s+mes)/.test(t)) { r.cat = 'Sueldo'; guess('act', PERSONAL); }
      else if (/\b(vend|venta)/.test(t)) r.cat = 'Ventas';
      else if (/\bregalo/.test(t)) r.cat = 'Regalo';
      if (r.act && kindOf(r.act) === 'negocio') guess('cat', 'Ventas');
    }
    if (r.type === 'diezmo') r.cat = /ofrenda|ofrende/.test(t) ? 'Ofrenda' : 'Diezmo';
    if (r.type === 'gasto' && ['Comida', 'Transporte', 'Salud', 'Educación', 'Ropa', 'Hogar'].includes(r.cat)) guess('act', PERSONAL);
    if (r.type === 'gasto' && r.cat === 'Comisiones') guess('act', CAPITAL);

    // efectivo: ¿de negocios o personal?
    const efs = accs.filter(a => a.kind === 'efectivo');
    const efBiz = () => accLike('en', /negoc|tienda|venta/, 'efectivo'), efMine = () => accLike('ep', /personal|casa|mio/, 'efectivo');
    const efId = () => {
      if (kindOf(r.act) === 'negocio' || /\b(negocio|tienda|ventas\s+en\s+efectivo|caja)\b/.test(t)) return efBiz() || (efs.length === 1 ? efs[0].id : '');
      if ((r.act && r.act === PERSONAL) || /\b(personal|billetera|cajero)\b/.test(t)) return efMine() || (efs.length === 1 ? efs[0].id : '');
      return efs.length === 1 ? efs[0].id : '';
    };
    const resolve = h => h.id === 'ef' ? efId() : h.id;

    const flowOut = ['gasto', 'prestamo', 'diezmo'].includes(r.type), flowIn = ['ingreso', 'cobro'].includes(r.type);
    if (flowOut && hits[0]) r.from = resolve(hits[0]);
    if (flowIn && hits[0]) r.to = resolve(hits[0]);
    if (r.type === 'ajuste') {
      if (hits[0]) { const id = resolve(hits[0]); if (/\b(faltaban|falto|menos)\b/.test(t)) { r.dir = '-'; r.from = id; } else if (/\b(sobraban|sobro|mas)\b/.test(t)) { r.dir = '+'; r.to = id; } }
    }
    if (r.type === 'transferencia') {
      const f = hits.find(h => h.role === 'from'), to = hits.find(h => h.role === 'to' && h !== f);
      if (f) r.from = resolve(f); if (to) r.to = resolve(to);
      const rest = hits.filter(h => h !== f && h !== to);
      if (!r.from && rest[0]) r.from = resolve(rest.shift());
      if (!r.to && rest[0]) r.to = resolve(rest.shift());
      const banks = hits.filter(h => h.id !== 'ef' && (data.accounts.find(a => a.id === h.id) || {}).kind !== 'efectivo');
      const anyEf = () => (efs[0] || {}).id || '';
      if (/\b(retire|saque)\b/.test(t)) { r.from = banks[0] ? banks[0].id : ''; r.to = efId() || efMine() || anyEf(); }
      if (/\bdeposite\b/.test(t)) { r.to = banks[0] ? banks[0].id : ''; r.from = efId() || efBiz() || anyEf(); }
      if (r.from && r.to && r.from === r.to) r.to = '';
    }

    // préstamos y cobros: persona
    if (r.type === 'prestamo' || r.type === 'cobro') {
      const own = new Set(); accs.concat(acts).forEach(a => [a.name, a.sub, a.short].forEach(x => x && norm(x).split(/\s+/).forEach(w => own.add(w))));
      r.person = findName(orig, own);
      const bob = accs.filter(a => a.cur !== 'USD'); const legacy = accLike('b2', /capital|ahorro|prest/, 'banco');
      const loanTo = (legacy && curOf(data, legacy) !== 'USD' ? legacy : '') || ((bob.find(a => a.kind === 'banco') || bob[0] || {}).id || '');
      if (r.type === 'prestamo') guess('from', loanTo);
      if (r.type === 'cobro') {
        guess('to', loanTo);
        const pending = loansInfo(data, today).filter(l => l.status !== 'pagado');
        const pn = norm(r.person || '');
        const matches = pn ? pending.filter(l => norm(l.person).split(/\s+/).some(w => pn.split(/\s+/).includes(w))) : [];
        if (matches.length >= 1) { matches.sort((a, b) => a.date < b.date ? -1 : 1); r.loan = matches[0].id; r.person = matches[0].person; }
      }
      if (r.type === 'prestamo') {
        const same = data.loans.find(l => r.person && norm(l.person) === norm(r.person));
        if (same) r.person = same.person;
      }
    }

    // sugerencias razonables, marcadas para que ella las confirme
    if (r.type === 'ingreso' && r.cat === 'Ventas' && !r.to) guess('to', kindOf(r.act) === 'negocio' ? accLike('b1', /venta/, 'banco') : '');
    if (r.type === 'ingreso' && r.cat === 'Sueldo' && !r.to) guess('to', accLike('b3', /personal|sueldo/, 'banco'));
    if (r.type === 'diezmo' && !r.from) guess('from', accLike('b3', /personal|sueldo/, 'banco'));
    if (r.type === 'gasto' && !r.from) guess('from', usualAccount(data, 'gasto', r.cat));
    // un gasto que sale de una cuenta "personal" o "capital" se anota en esa parte
    const fromLbl = r.from ? lbl(data.accounts.find(a => a.id === r.from) || {}) : '';
    if (r.type === 'gasto' && !r.act && /\bpersonal\b/.test(fromLbl)) guess('act', PERSONAL);
    if (r.type === 'gasto' && !r.act && /\bcapital\b/.test(fromLbl)) guess('act', CAPITAL);
    if (r.type === 'prestamo' && !r.due && r.date) { /* se pregunta */ }
    r.guessed = r.guessed.filter(k => r[k]);
    r.note = orig.length > 80 ? orig.slice(0, 80) : orig;
    if (r.amount !== null) r.amount = r2(r.amount);
    return r;
  }

  /* ---------- Datos de ejemplo ---------- */
  function sampleData(today) {
    const data = emptyData(); data.settings.sample = true;
    const inits = { b1: 3200, b2: 25000, b3: 1800, en: 600, ep: 300 };
    data.accounts.forEach(a => { a.init = inits[a.id]; });
    const [ty, tm, td] = today.split('-').map(Number);
    const at = (mo, day) => { const d = new Date(ty, tm - 1 + mo, 1); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); let dd = Math.min(day, last); if (mo === 0) dd = Math.min(dd, td); return ymd(new Date(d.getFullYear(), d.getMonth(), dd)); };
    const L = {};
    const loan = (key, person, rate, mo, day, dueMonths, dueDayShift) => { const id = 'L' + key; L[key] = id; data.loans.push({ id, person, rate, due: '', note: '' }); return { id, mo, day, dueMonths, dueDayShift }; };
    const loansDef = [loan('jv', 'Jorge Vargas', 3, -2, 2, 1), loan('rq', 'Rosa Quispe', 5, -2, 5, 3), loan('cm', 'Carlos Mamani', 4, -2, 12, 2), loan('lf', 'Lucía Flores', 5, -2, 20, 1)];
    const M = [
      [-2, 2, 'prestamo', 'b2', '', '', '', 800, '', 'jv'],
      [-2, 3, 'ingreso', '', 'b1', 'bikinis', 'Ventas', 1850, 'Ventas de la semana (QR)'],
      [-2, 4, 'ingreso', '', 'en', 'dulces', 'Ventas', 620, 'Ventas del fin de semana'],
      [-2, 5, 'prestamo', 'b2', '', '', '', 3000, '', 'rq'],
      [-2, 6, 'gasto', 'b1', '', 'bikinis', 'Mercadería', 450, 'Compra de telas'],
      [-2, 8, 'gasto', 'en', '', 'dulces', 'Mercadería', 380, 'Chocolates y caramelos'],
      [-2, 10, 'ingreso', '', 'b3', 'personal', 'Sueldo', 4200, 'Sueldo'],
      [-2, 11, 'diezmo', 'b3', '', '', 'Diezmo', 420, ''],
      [-2, 12, 'prestamo', 'b2', '', '', '', 1500, '', 'cm'],
      [-2, 14, 'gasto', 'b3', '', 'personal', 'Comida', 650, 'Mercado del mes'],
      [-2, 15, 'transferencia', 'b1', 'b2', '', '', 2000, 'Paso ganancias a capital'],
      [-2, 18, 'gasto', 'b1', '', 'bikinis', 'Publicidad', 150, 'Anuncio en Facebook'],
      [-2, 20, 'prestamo', 'b2', '', '', '', 2000, '', 'lf'],
      [-2, 22, 'ingreso', '', 'b1', 'dulces', 'Ventas', 980, 'Ventas por QR'],
      [-2, 25, 'gasto', 'b3', '', 'personal', 'Servicios', 280, 'Luz, agua e internet'],
      [-2, 28, 'transferencia', 'b3', 'ep', '', '', 300, 'Retiro del cajero'],
      [-2, 30, 'gasto', 'ep', '', 'personal', 'Transporte', 120, 'Taxis del mes'],
      [-1, 2, 'cobro', '', 'b2', '', '', 824, 'Pagó todo', 'jv', 24],
      [-1, 4, 'ingreso', '', 'b1', 'bikinis', 'Ventas', 2300, 'Ventas de la semana'],
      [-1, 5, 'cobro', '', 'b2', '', '', 150, 'Interés del mes', 'rq', 150],
      [-1, 7, 'gasto', 'b1', '', 'bikinis', 'Mercadería', 900, 'Bikinis de temporada'],
      [-1, 9, 'ingreso', '', 'en', 'dulces', 'Ventas', 740, ''],
      [-1, 10, 'ingreso', '', 'b3', 'personal', 'Sueldo', 4200, 'Sueldo'],
      [-1, 10, 'diezmo', 'b3', '', '', 'Diezmo', 420, ''],
      [-1, 12, 'cobro', '', 'b2', '', '', 60, 'Interés del mes', 'cm', 60],
      [-1, 15, 'gasto', 'en', '', 'dulces', 'Mercadería', 410, ''],
      [-1, 16, 'diezmo', 'ep', '', '', 'Ofrenda', 50, ''],
      [-1, 18, 'gasto', 'b1', '', 'bikinis', 'Envíos', 85, 'Envío a Santa Cruz'],
      [-1, 20, 'cobro', '', 'b2', '', '', 100, 'Interés del mes', 'lf', 100],
      [-1, 20, 'gasto', 'b3', '', 'personal', 'Comida', 700, 'Mercado del mes'],
      [-1, 25, 'transferencia', 'en', 'b1', '', '', 800, 'Depósito de ventas en efectivo'],
      [-1, 28, 'gasto', 'b2', '', 'capital', 'Comisiones', 15, 'Mantenimiento de cuenta'],
      [0, 1, 'ingreso', '', 'b1', 'bikinis', 'Ventas', 2650, 'Ventas de la semana'],
      [0, 2, 'cobro', '', 'b2', '', '', 1150, 'Abono más interés', 'rq', 150],
      [0, 3, 'ingreso', '', 'en', 'dulces', 'Ventas', 1120, ''],
      [0, 4, 'gasto', 'en', '', 'dulces', 'Mercadería', 520, 'Reposición de dulces'],
      [0, 5, 'gasto', 'b1', '', 'bikinis', 'Envíos', 120, ''],
      [0, 6, 'ingreso', '', 'b3', 'personal', 'Sueldo', 4200, 'Sueldo'],
      [0, 6, 'diezmo', 'b3', '', '', 'Diezmo', 300, ''],
      [0, 7, 'gasto', 'b3', '', 'personal', 'Educación', 350, 'Curso de marketing'],
      [0, 8, 'gasto', 'ep', '', 'personal', 'Comida', 95, 'Almuerzos'],
    ];
    let k = 0;
    for (const [mo, day, type, from, to, act, cat, amount, note, lk, interest] of M) {
      if (type === 'diezmo' && !data.settings.diezmoOn) continue; // el diezmo viene apagado para las personas nuevas
      data.movs.push({ id: 's' + (k++), date: at(mo, day), type, from, to, act, cat, amount, note: note || '', loan: lk ? L[lk] : '', interest: interest || 0, created: 0 });
    }
    // corrección de ejemplo: un gasto mal anotado y luego corregido
    const wrong = { id: 's' + (k++), date: at(-1, 18), type: 'gasto', from: 'b1', to: '', act: 'bikinis', cat: 'Mercadería', amount: 450, note: 'Hilos y etiquetas', loan: '', interest: 0, created: 0 };
    const right = { ...wrong, id: 's' + (k++), amount: 405, prev: wrong.id };
    wrong.void = { at: 0, why: 'corregido', by: right.id };
    data.movs.push(wrong, right);
    for (const d of loansDef) {
      const l = data.loans.find(x => x.id === d.id); const start = at(d.mo, d.day);
      l.due = addMonths(start, d.dueMonths);
    }
    // un vencimiento cerca para que se vea la alerta
    data.loans.find(l => l.id === 'Lcm').due = addDays(today, 3);
    data.loans.find(l => l.id === 'Llf').due = addDays(today, -6);
    data.settings.lastBackup = null;
    return data;
  }

  function csv(data) {
    const acc = id => accLabel(data.accounts.find(x => x.id === id));
    const q = v => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [['Fecha', 'Tipo', 'Sale de', 'Entra a', 'Actividad', 'Categoría', 'Monto', 'Moneda', 'Interés', 'Llega (otra moneda)', 'Tipo de cambio', 'Persona', 'Nota', 'Estado']];
    const sorted = [...data.movs].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created || 0) - (b.created || 0));
    for (const m of sorted) {
      const l = m.loan && data.loans.find(x => x.id === m.loan);
      rows.push([m.date, TYPES[m.type], acc(m.from), acc(m.to), (data.acts.find(a => a.id === m.act) || {}).name || '', m.cat || '',
        String(m.amount).replace('.', ','), movCur(data, m) === 'USD' ? 'USD' : 'Bs', m.interest ? String(m.interest).replace('.', ',') : '', m.amountTo != null ? String(m.amountTo).replace('.', ',') : '', m.fx ? String(m.fx).replace('.', ',') : '', l ? l.person : '', m.note || '', m.void ? (m.void.why === 'corregido' ? 'Corregido (no cuenta)' : 'Anulado (no cuenta)') : 'Activo']);
    }
    return '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n');
  }

  function validBackup(obj) {
    return obj && (obj.v === 1 || obj.v === 2) && Array.isArray(obj.accounts) && Array.isArray(obj.movs) && Array.isArray(obj.loans) && obj.settings && typeof obj.settings === 'object';
  }

  return { wordsToNumbers, usualAccount, ACCOUNTS, ACTS, CATS, COLORS, TYPES, migrate, backupDue, BACKUP_DAYS, curOf, movCur, crossCur, convert, budgetStatus, accLabel, shown, actOfKind, MONTHS, ymd, parseYmd, addDays, addMonths, daysBetween, r2, uid, money, fmtDate, fmtDateLong,
    emptyData, active, balances, loanInfo, loansInfo, summary, monthSeries, alerts, missing, save, annul, historyOf, describe,
    parse, sampleData, csv, validBackup, norm };
})();
if (typeof module !== 'undefined') module.exports = Core;

