{
const C = Core;
const KEY = 'mayda-finanzas-v1';
const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const todayStr = () => C.ymd(new Date());

/* ---------- datos ---------- */
let canSave = true;
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw); if (C.validBackup(d)) return C.migrate(d); }
  } catch (e) { canSave = false; }
  return C.sampleData(todayStr());
}
let D = load();
function persist() {
  if (!canSave) return;
  try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { canSave = false; toast('No pude guardar en este celular.'); }
}
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }

const acc = id => D.accounts.find(a => a.id === id);
const accName = id => C.accLabel(acc(id));
const actOf = id => D.acts.find(a => a.id === id);
/* cuentas y partes que se muestran (las ocultas siguen en el historial); keep = una que ya está elegida */
const visAccs = keep => D.accounts.filter(a => !a.hidden || a.id === keep);
const visActs = keep => D.acts.filter(a => !a.hidden || a.id === keep);
/* cuenta que se propone para préstamos y cobros: la de capital si existe, si no el primer banco */
const loanAcc = () => { const v = visAccs(); const a = v.find(x => x.id === 'b2') || v.find(x => x.kind === 'banco') || v[0]; return a ? a.id : ''; };
/* texto oscuro sobre colores claros (amarillo, etc.) */
const isLight = hex => { const n = parseInt(String(hex).slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 165; };
const diezmoOn = () => !!D.settings.diezmoOn;
const M = (n, cur) => C.money(n, undefined, cur);
const curOf = id => C.curOf(D, id);
const usdOn = () => D.accounts.some(a => a.cur === 'USD' && !a.hidden);

/* ---------- estado de pantalla ---------- */
const UI = { view: 'inicio', month: todayStr().slice(0, 7), movAcc: '', movType: '', movQ: '', showVoid: false, repMode: 'mes', repPeriod: todayStr().slice(0, 7) };
const VIEWS = ['inicio', 'movimientos', 'prestamos', 'reportes', 'mas'];

const ICON = {
  inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  movimientos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.2"/><circle cx="3.5" cy="12" r="1.2"/><circle cx="3.5" cy="18" r="1.2"/></svg>',
  prestamos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="6"/><path d="M15.5 9.5a6 6 0 1 1-6 6"/><path d="M9 6.5v5M7 8h3"/></svg>',
  reportes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
};
const TYPE_LOOK = {
  gasto: ['#ff4a1c', '−'], ingreso: ['#0f9d6b', '+'], transferencia: ['#6b625c', '⇄'], prestamo: ['#4f46e5', '↗'],
  cobro: ['#0f9d6b', '↙'], diezmo: ['#b8860b', '♡'], ajuste: ['#6b625c', '±'],
};

function setView(v) {
  if (!VIEWS.includes(v)) v = 'inicio';
  UI.view = v;
  if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
  render(); window.scrollTo(0, 0);
}

/* ---------- pantalla: inicio ---------- */
function viewInicio() {
  const t = todayStr(); const bal = C.balances(D);
  const bob = D.accounts.filter(a => a.cur !== 'USD'), usd = D.accounts.filter(a => a.cur === 'USD');
  const total = C.r2(bob.reduce((x, a) => x + (bal[a.id] || 0), 0)), totalUsd = C.r2(usd.reduce((x, a) => x + (bal[a.id] || 0), 0));
  const loans = C.loansInfo(D, t); const owed = C.r2(loans.reduce((s, l) => s + l.pending, 0));
  const s = C.summary(D, t.slice(0, 7)); const al = C.alerts(D, t);
  const d = C.parseYmd(t); const mName = C.MONTHS[d.getMonth()];
  const recent = C.active(D).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.created || 0) - (a.created || 0)).slice(0, 5);
  const banks = C.r2(bob.filter(a => a.kind !== 'efectivo').reduce((x, a) => x + (bal[a.id] || 0), 0)), cash = C.r2(bob.filter(a => a.kind === 'efectivo').reduce((x, a) => x + (bal[a.id] || 0), 0));
  const tile = (id, title, big, a, b, pct) => `<button class="tile" data-go="reportes"><span class="tag"><i style="background:${actOf(id) ? actOf(id).color : '#0f9d6b'}"></i>${title}</span><span class="num ${big < 0 ? 'neg' : ''}">${M(big)}</span><div class="row"><span>${a[0]}</span><b>${a[1]}</b></div><div class="row"><span>${b[0]}</span><b>${b[1]}</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:${actOf(id) ? actOf(id).color : '#0f9d6b'}"></i></div></button>`;
  const pctOf = (x, y) => y > 0 ? x / y * 100 : 0;
  const diezPct = s.diezmoSugerido > 0 ? Math.min(100, s.diezmo / s.diezmoSugerido * 100) : 0;
  return `
  ${D.settings.sample ? `<div class="sample"><span>Estás viendo datos de ejemplo.</span><button data-act="start">Empezar con mis datos</button></div>` : ''}
  <section class="hero">
    <svg class="deco" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="8"/><circle cx="50" cy="50" r="24" fill="#fff"/></svg>
    <div class="hi"><span>Hola${D.settings.name ? ', ' + esc(D.settings.name) : ''}</span><span>${d.getDate()} de ${mName}</span></div>
    <div class="totrow"><h1 class="big num money">${M(total)}</h1><button class="eye" data-act="eye" aria-pressed="${hideMoney}" aria-label="${hideMoney ? 'Mostrar los montos' : 'Ocultar los montos'}">${hideMoney ? EYE_OFF : EYE_ON}</button></div>
    ${usdOn() ? `<div class="usdline money">y <b>${M(totalUsd, 'USD')}</b> en dólares</div>` : ''}
    <div class="lbl">Resumen de hoy</div>
    <div class="pills"><button class="pill" data-go="prestamos">Te deben ${M(owed)}</button><button class="pill" data-go="reportes">Ganancia de ${mName}: ${M(s.gananciaReal)}</button></div>
  </section>
  <form class="ask" id="askForm">
    <label for="askText">Registro rápido</label>
    <div class="askrow"><textarea id="askText" rows="1" placeholder="Ej: Gasté 50 en taxi" enterkeyhint="send"></textarea><button type="submit">Anotar</button></div>
    <div class="examples">${phrases().slice(0, 5).map(([, x]) => x).map(x => `<button type="button" data-ex="${esc(x)}">${esc(x)}</button>`).join('')}</div>
  </form>
  <div class="wrap">
    <h2>Tus cuentas</h2>
    <div class="accs">${visAccs().map(a => `<button class="acc ${isLight(a.color) ? 'dark' : ''}" style="background:${a.color}" data-accgo="${a.id}"><div><b>${esc(a.name)}</b><span>${esc(a.sub || (a.kind === 'efectivo' ? 'Efectivo' : 'Banco'))}</span></div><span class="num">${M(bal[a.id], a.cur)}</span></button>`).join('')}</div>
    <div class="split"><div><small>En bancos</small><span class="num">${M(banks)}</span></div><div><small>En efectivo</small><span class="num">${M(cash)}</span></div><div><small>Prestado</small><span class="num">${M(owed)}</span></div></div>
    ${al.length ? `<div class="alerts">${al.map(a => `<button class="alert ${a.kind}" ${a.loan ? `data-loan="${a.loan}"` : `data-go="${a.go === 'respaldo' ? 'mas' : a.go}"`}><i></i><span>${esc(a.text)}</span></button>`).join('')}</div>` : ''}
    <h2>Así va ${mName}</h2>
    <div class="biz">
      ${visActs().filter(a => a.kind === 'negocio').map(a => { const x = s.acts[a.id]; return tile(a.id, esc(a.short || a.name), C.r2(x.in - x.out), ['Vendió', M(x.in)], ['Gastó', M(x.out)], 100 - pctOf(x.out, x.in)); }).join('')}
      ${D.acts.some(a => a.kind === 'personal') ? tile(C.actOfKind(D, 'personal'), 'Personal', C.r2(s.personalIn - s.personalOut), ['Entró', M(s.personalIn)], ['Salió', M(s.personalOut)], 100 - pctOf(s.personalOut, s.personalIn)) : ''}
      <button class="tile" data-go="prestamos"><span class="tag"><i style="background:#0f9d6b"></i>Intereses</span><span class="num">${M(s.intereses)}</span><div class="row"><span>cobrados este mes</span></div><div class="row"><span>de ${M(C.r2(loans.reduce((x, l) => x + l.monthly, 0)))} al mes</span></div><div class="bar"><i style="width:${Math.min(100, s.intereses / Math.max(1, loans.reduce((x, l) => x + l.monthly, 0)) * 100)}%;background:#0f9d6b"></i></div></button>
    </div>
    ${diezmoOn() ? `<div class="panel" style="margin-top:12px"><div class="rowline"><span>Diezmo de ${mName}</span><b>${M(s.diezmo)} de ${M(s.diezmoSugerido)}</b></div><div class="bar"><i style="width:${diezPct}%;background:#b8860b"></i></div><div class="hint">${s.diezmoFalta > 0 ? `Faltan ${M(s.diezmoFalta)} para el ${D.settings.diezmoPct}% del ingreso real del mes.` : 'Diezmo del mes completo.'}</div></div>` : ''}
    <h2>Últimos movimientos</h2>
    <div class="list">${recent.map(mvRow).join('') || '<p class="muted">Todavía no hay movimientos.</p>'}</div>
    <button class="more" data-go="movimientos">Ver todos los movimientos</button>
  </div>`;
}

function mvRow(m) {
  const d = C.describe(m, D); const [col, sym] = TYPE_LOOK[m.type] || ['#999', '·'];
  const cls = d.sign < 0 ? 'neg' : d.sign > 0 ? 'pos' : '';
  return `<button class="mv ${m.void ? 'void' : ''}" data-mov="${m.id}"><span class="ic" style="background:${col}">${sym}</span><span class="tx"><b>${esc(d.title)}${m.void ? `<span class="vtag">${m.void.why === 'corregido' ? 'Corregido' : 'Anulado'}</span>` : ''}</b><span>${esc(C.fmtDate(m.date))} · ${esc(d.sub)}</span></span><span class="am ${cls}">${d.sign < 0 ? '−' : d.sign > 0 ? '+' : ''}${M(m.amount, C.movCur(D, m)).replace('-', '')}</span></button>`;
}

/* ---------- pantalla: movimientos ---------- */
function monthLabel(p) { const [y, m] = p.split('-').map(Number); return p.length === 4 ? `Año ${p}` : `${C.MONTHS[m - 1]} ${y}`; }
function shiftPeriod(p, n) { if (p.length === 4) return String(+p + n); const [y, m] = p.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }

function viewMovs() {
  const q = C.norm(UI.movQ.trim());
  let ms = D.movs.filter(m => (UI.month === 'todo' || m.date.startsWith(UI.month)) && (UI.showVoid || !m.void));
  if (UI.movAcc) ms = ms.filter(m => m.from === UI.movAcc || m.to === UI.movAcc);
  if (UI.movType) ms = ms.filter(m => m.type === UI.movType);
  if (q) ms = ms.filter(m => { const d = C.describe(m, D); return C.norm(`${d.title} ${d.sub} ${m.note} ${m.cat} ${m.amount}`).includes(q); });
  ms.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.created || 0) - (a.created || 0));
  const curF = UI.movAcc ? curOf(UI.movAcc) : 'BOB'; // los totales no mezclan Bs con dólares
  let inn = 0, out = 0; ms.filter(m => !m.void && C.movCur(D, m) === curF).forEach(m => { const d = C.describe(m, D); if (d.sign > 0) inn += m.amount; if (d.sign < 0) out += m.amount; });
  let html = '', last = '';
  for (const m of ms) { if (m.date !== last) { html += `<div class="day">${esc(C.fmtDateLong(m.date))}</div>`; last = m.date; } html += mvRow(m); }
  return `<header class="pagehead"><h1>Movimientos</h1><p>Todo lo que entró, salió o se movió.</p>
    <div class="period">${UI.month === 'todo' ? '<strong>Todos los meses</strong>' : `<button class="arr" data-mon="-1" aria-label="Mes anterior">‹</button><strong>${esc(monthLabel(UI.month))}</strong><button class="arr" data-mon="1" aria-label="Mes siguiente">›</button>`}</div>
    <div class="seg" style="margin-bottom:10px"><button class="${UI.month !== 'todo' ? 'on' : ''}" data-monmode="mes">Por mes</button><button class="${UI.month === 'todo' ? 'on' : ''}" data-monmode="todo">Todo</button></div>
    <div class="scrollchips"><button class="chip ${!UI.movAcc ? 'on' : ''}" data-macc="">Todas las cuentas</button>${visAccs(UI.movAcc).map(a => `<button class="chip ${UI.movAcc === a.id ? 'on' : ''}" data-macc="${a.id}"><i style="background:${a.color}"></i>${esc(C.accLabel(a))}</button>`).join('')}</div>
    <div class="scrollchips" style="margin-top:6px"><button class="chip ${!UI.movType ? 'on' : ''}" data-mtype="">Todo tipo</button>${Object.entries(C.TYPES).filter(([k]) => k !== 'diezmo' || diezmoOn() || UI.movType === k).map(([k, v]) => `<button class="chip ${UI.movType === k ? 'on' : ''}" data-mtype="${k}">${esc(v)}</button>`).join('')}</div>
    <input class="search" id="movQ" type="search" placeholder="Buscar: taxi, Rosa, telas…" value="${esc(UI.movQ)}">
    <div class="three"><div><small>Entró</small><span class="num pos">${M(C.r2(inn), curF)}</span></div><div><small>Salió</small><span class="num neg">${M(C.r2(out), curF)}</span></div><div><small>Movimientos</small><span class="num">${ms.filter(m => !m.void).length}</span></div></div>
    <label class="hint" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="showVoid" ${UI.showVoid ? 'checked' : ''} style="width:20px;height:20px"> Mostrar también los corregidos y anulados</label>
  </header>
  <div class="wrap"><div class="list">${html || '<p class="muted">No hay movimientos con estos filtros.</p>'}</div></div>`;
}

/* ---------- pantalla: préstamos ---------- */
function viewPrestamos() {
  const t = todayStr(); const ls = C.loansInfo(D, t);
  const owed = C.r2(ls.reduce((s, l) => s + l.pending, 0));
  const yr = C.summary(D, t.slice(0, 4)); const monthly = C.r2(ls.reduce((s, l) => s + l.monthly, 0));
  const bal = C.balances(D); const avail = C.r2(Object.values(bal).reduce((a, b) => a + b, 0));
  const order = { vencido: 0, pronto: 1, aldia: 2, pagado: 3 };
  ls.sort((a, b) => order[a.status] - order[b.status] || (a.due < b.due ? -1 : 1));
  const label = { vencido: 'Vencido', pronto: 'Vence pronto', aldia: 'Al día', pagado: 'Pagado' };
  return `<header class="pagehead"><h1>Préstamos</h1><p>El dinero que prestaste no está en tus cuentas: aquí ves cuánto te deben.</p>
  <div class="stats"><div class="stat hot"><small>Te deben</small><span class="num">${M(owed)}</span></div><div class="stat"><small>Intereses cobrados en ${t.slice(0, 4)}</small><span class="num">${M(yr.intereses)}</span></div>
  <div class="stat"><small>Interés que deberías cobrar al mes</small><span class="num">${M(monthly)}</span></div><div class="stat"><small>Disponible (no prestado)</small><span class="num">${M(avail)}</span></div></div>
  <div class="btns"><button class="btn main wide" data-new="prestamo">Nuevo préstamo</button><button class="btn wide" data-new="cobro">Registrar un pago</button></div></header>
  <div class="wrap">${ls.map(l => {
    const pct = l.lent ? Math.min(100, l.capitalBack / l.lent * 100) : 0;
    return `<button class="loan" data-loan="${l.id}"><div class="top"><b>${esc(l.person)}</b><span class="badge ${l.status}">${label[l.status]}</span></div>
    <div class="bar"><i style="width:${pct}%;background:#0f9d6b"></i></div>
    <div class="nums"><span>Prestado<strong>${M(l.lent)}</strong></span><span>Falta<strong>${M(l.pending)}</strong></span><span>Interés<strong>${l.rate}% al mes</strong></span><span>Vence<strong>${l.due ? esc(C.fmtDate(l.due)) : '—'}</strong></span></div></button>`;
  }).join('') || '<p class="muted">No hay préstamos registrados.</p>'}</div>`;
}

/* ---------- pantalla: reportes ---------- */
function donut(cats) {
  const cols = ['#ff4a1c', '#e8457f', '#4f46e5', '#0f9d6b', '#f2a900', '#15a3c7', '#8a5cf6', '#6b625c'];
  const ent = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const top = ent.slice(0, 7); const rest = ent.slice(7).reduce((s, [, v]) => s + v, 0); if (rest) top.push(['Otros', rest]);
  const total = top.reduce((s, [, v]) => s + v, 0) || 1; let a0 = -Math.PI / 2; const R = 60, r = 38, cx = 70, cy = 70;
  const segs = top.map(([k, v], i) => {
    const a1 = a0 + v / total * Math.PI * 2; const big = a1 - a0 > Math.PI ? 1 : 0;
    const p = (a, rr) => `${cx + rr * Math.cos(a)} ${cy + rr * Math.sin(a)}`;
    const d = top.length === 1 ? `M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0M${cx - r} ${cy}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0` : `M${p(a0, R)}A${R} ${R} 0 ${big} 1 ${p(a1, R)}L${p(a1, r)}A${r} ${r} 0 ${big} 0 ${p(a0, r)}Z`;
    a0 = a1; return `<path d="${d}" fill="${cols[i % cols.length]}" fill-rule="evenodd"/>`;
  }).join('');
  return { svg: `<svg viewBox="0 0 140 140" role="img" aria-label="Gastos por categoría">${segs}</svg>`, rows: top.map(([k, v], i) => ({ k, v, c: cols[i % cols.length], pct: v / total * 100 })) };
}

/* "Resumen del mes": en qué se gastó, comparado con el periodo anterior */
function monthSummary(p, s) {
  const pp = shiftPeriod(p, -1), prev = C.summary(D, pp), isYear = p.length === 4;
  const cats = Object.keys(Object.assign({}, prev.cats, s.cats)).map(c => ({ c, now: C.r2(s.cats[c] || 0), before: C.r2(prev.cats[c] || 0) }))
    .filter(x => x.now || x.before).sort((a, b) => b.now - a.now || b.before - a.before);
  if (!cats.length) return '';
  const diff = C.r2(s.gastos - prev.gastos), pct = prev.gastos > 0 ? Math.round(diff / prev.gastos * 100) : null;
  const prevName = isYear ? pp : C.MONTHS[+pp.slice(5) - 1];
  const head = !prev.gastos ? `Gastaste ${M(s.gastos)}. En ${esc(prevName)} no hubo gastos para comparar.`
    : diff > 0 ? `Gastaste <b class="neg">${M(diff)} más</b> que en ${esc(prevName)}${pct !== null ? ` (+${pct}%)` : ''}.`
    : diff < 0 ? `Gastaste <b class="pos">${M(-diff)} menos</b> que en ${esc(prevName)}${pct !== null ? ` (${pct}%)` : ''}. ¡Bien!`
    : `Gastaste lo mismo que en ${esc(prevName)}.`;
  const row = x => { const d = C.r2(x.now - x.before); return `<div class="cmprow"><span>${esc(x.c)}</span><b>${M(x.now)}</b><small class="${d > 0 ? 'neg' : d < 0 ? 'pos' : 'muted'}">${d > 0 ? '▲ ' + M(d) : d < 0 ? '▼ ' + M(-d) : 'igual'}</small></div>`; };
  return `<h2>${isYear ? 'Resumen del año' : 'Resumen del mes'}</h2><div class="panel"><p class="cmphead">${head}</p>${cats.slice(0, 8).map(row).join('')}<div class="hint">▲ gastaste más · ▼ gastaste menos que en ${esc(prevName)}.</div></div>`;
}
function budgetPanel(p) {
  if (p.length !== 7) return '';
  const bs = C.budgetStatus(D, p); if (!bs.length) return '';
  return `<h2>Presupuestos</h2><div class="panel">${bs.map(b => `<div class="budget"><div class="rowline"><span>${esc(b.cat)}</span><b class="${b.pct >= 100 ? 'neg' : ''}">${M(b.spent)} de ${M(b.limit)}</b></div><div class="bar"><i style="width:${Math.min(100, b.pct)}%;background:${b.pct >= 100 ? 'var(--neg)' : b.pct >= 80 ? '#f2a900' : '#0f9d6b'}"></i></div><small class="muted">${b.pct >= 100 ? `Te pasaste por ${M(-b.left)}` : `Quedan ${M(b.left)} (${b.pct}% usado)`}</small></div>`).join('')}<button class="linkbtn" data-act="budgets">Cambiar presupuestos</button></div>`;
}
function viewReportes() {
  const p = UI.repPeriod; const s = C.summary(D, p);
  const series = p.length === 4 ? Array.from({ length: 12 }, (_, i) => { const pp = `${p}-${String(i + 1).padStart(2, '0')}`; const x = C.summary(D, pp); return { label: C.MONTHS[i].slice(0, 1).toUpperCase(), in: C.r2(x.ingresos + x.intereses), out: x.gastos }; })
    : C.monthSeries(D, p, 6);
  const mx = Math.max(1, ...series.map(x => Math.max(x.in, x.out)));
  const dn = donut(s.cats);
  const endDate = p.length === 4 ? `${p}-12-31` : (() => { const [y, m] = p.split('-').map(Number); return C.ymd(new Date(y, m, 0)); })();
  const bal = C.balances(D, endDate);
  const negs = D.acts.filter(a => a.kind === 'negocio' && (!a.hidden || s.acts[a.id].in || s.acts[a.id].out));
  const bizMax = Math.max(1, ...negs.map(a => Math.max(s.acts[a.id].in, s.acts[a.id].out)));
  const bizRow = (id) => { const a = s.acts[id], col = actOf(id).color; return `<h3 style="margin-top:12px;font-size:18px">${esc(actOf(id).name)}: <span class="${a.in - a.out < 0 ? 'neg' : ''}">${M(C.r2(a.in - a.out))}</span></h3>
    <div class="hbar"><span>Ventas</span><div class="bar"><i style="width:${a.in / bizMax * 100}%;background:${col}"></i></div><b>${M(a.in)}</b></div>
    <div class="hbar"><span>Gastos</span><div class="bar"><i style="width:${a.out / bizMax * 100}%;background:var(--muted)"></i></div><b>${M(a.out)}</b></div>`; };
  return `<header class="pagehead"><h1>Reportes</h1><p>Lo que ganaste de verdad, separado por negocio.</p>
    <div class="seg" style="margin-top:14px"><button class="${p.length === 7 ? 'on' : ''}" data-rmode="mes">Mes</button><button class="${p.length === 4 ? 'on' : ''}" data-rmode="anio">Año</button></div>
    <div class="period"><button class="arr" data-rper="-1" aria-label="Anterior">‹</button><strong>${esc(monthLabel(p))}</strong><button class="arr" data-rper="1" aria-label="Siguiente">›</button></div>
    <div class="kpi"><p>Ganancia real</p><span class="num">${M(s.gananciaReal)}</span><p>Ganancia de los negocios ${M(s.ganTiendas)} + intereses ${M(s.intereses)}${s.gastoCapital ? ' − gastos de capital ' + M(s.gastoCapital) : ''}. Las transferencias y los préstamos no cuentan como ganancia.</p></div>
    <div class="three"><div><small>Entró</small><span class="num pos">${M(C.r2(s.ingresos + s.intereses))}</span></div><div><small>Gastos</small><span class="num neg">${M(s.gastos)}</span></div>${diezmoOn() ? `<div><small>Diezmo y ofrenda</small><span class="num">${M(C.r2(s.diezmo + s.ofrenda))}</span></div>` : `<div><small>Intereses</small><span class="num pos">${M(s.intereses)}</span></div>`}</div>
  </header>
  <div class="wrap">
    ${monthSummary(p, s)}
    ${budgetPanel(p)}
    ${s.usd.count ? `<div class="panel"><div class="rowline"><span>En dólares entró</span><b class="pos">${M(s.usd.in, 'USD')}</b></div><div class="rowline"><span>En dólares salió</span><b class="neg">${M(s.usd.out, 'USD')}</b></div><div class="hint">Lo de tus cuentas en dólares se muestra aparte: no se suma a los bolivianos.</div></div>` : ''}
    ${negs.length ? `<h2>Tus negocios</h2>
    <div class="panel">${negs.map(a => bizRow(a.id)).join('')}</div>` : ''}
    <h2>${p.length === 4 ? 'Mes a mes' : 'Últimos 6 meses'}</h2>
    <div class="panel"><div class="cols">${series.map(x => `<div class="c"><div class="pair"><i style="height:${x.in / mx * 100}%;background:#0f9d6b" title="Entró ${M(x.in)}"></i><i style="height:${x.out / mx * 100}%;background:#ff4a1c" title="Gastos ${M(x.out)}"></i></div></div>`).join('')}</div>
      <div class="colx">${series.map(x => `<span>${esc(x.label)}</span>`).join('')}</div>
      <div class="legend"><span><i style="background:#0f9d6b"></i>Entró (ventas, sueldo, intereses)</span><span><i style="background:#ff4a1c"></i>Gastos</span></div></div>
    <h2>¿En qué se fue el dinero?</h2>
    <div class="panel">${dn.rows.length ? `<div class="donut">${dn.svg}<div>${dn.rows.map(r => `<div class="rowline"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${r.c};margin-right:6px"></i>${esc(r.k)}</span><b>${M(C.r2(r.v))}</b></div>`).join('')}</div></div>` : '<p class="muted">No hubo gastos en este periodo.</p>'}</div>
    <h2>Personal</h2>
    <div class="panel"><div class="rowline"><span>Sueldo y otros ingresos</span><b class="pos">${M(s.personalIn)}</b></div><div class="rowline"><span>Gastos personales</span><b class="neg">${M(s.personalOut)}</b></div><div class="rowline"><span>Te quedó</span><b>${M(C.r2(s.personalIn - s.personalOut))}</b></div></div>
    ${diezmoOn() ? `<h2>Diezmo y ofrendas</h2>
    <div class="panel"><div class="rowline"><span>Ingreso real (sueldo + ganancia de negocios + intereses)</span><b>${M(s.ingresoReal)}</b></div><div class="rowline"><span>Diezmo sugerido (${D.settings.diezmoPct}%)</span><b>${M(s.diezmoSugerido)}</b></div><div class="rowline"><span>Diezmo dado</span><b>${M(s.diezmo)}</b></div><div class="rowline"><span>Ofrendas</span><b>${M(s.ofrenda)}</b></div><div class="rowline"><span>Falta</span><b class="${s.diezmoFalta ? 'neg' : 'pos'}">${M(s.diezmoFalta)}</b></div></div>` : ''}
    <h2>Préstamos en el periodo</h2>
    <div class="panel"><div class="rowline"><span>Prestaste</span><b>${M(s.prestado)}</b></div><div class="rowline"><span>Te devolvieron (capital)</span><b>${M(C.r2(s.cobradoCapital))}</b></div><div class="rowline"><span>Intereses cobrados</span><b class="pos">${M(s.intereses)}</b></div></div>
    <h2>Saldos al ${esc(C.fmtDateLong(endDate > todayStr() ? todayStr() : endDate))}</h2>
    <div class="panel">${D.accounts.filter(a => !a.hidden || bal[a.id]).map(a => `<div class="rowline"><span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${a.color};margin-right:6px"></i>${esc(C.accLabel(a))}</span><b>${M(bal[a.id], a.cur)}</b></div>`).join('')}</div>
    <div class="btns"><button class="btn main wide" data-act="pdf">Guardar como PDF</button><button class="btn wide" data-act="csv">Descargar para Excel</button></div>
  </div>`;
}

/* ---------- pantalla: más ---------- */
function viewMas() {
  const lb = D.settings.lastBackup;
  const item = (act, title, sub) => `<button class="item" data-act="${act}"><span><b>${title}</b><span>${sub}</span></span><em>›</em></button>`;
  return `<header class="pagehead"><h1>Ajustes</h1><p>Personaliza la app, tu respaldo y tu seguridad.</p></header>
  <div class="wrap">
    <h2>Tus datos</h2>
    <div class="note">Tus datos se guardan solo en este celular, dentro de la app. Nadie más los ve. Guarda un respaldo seguido (en tu teléfono o en Google Drive) por si cambias o pierdes el celular.${canSave ? '' : ' <b>Ahora mismo no se pueden guardar cambios en esta vista.</b>'}</div>
    <div class="menu">
      ${item('backup', 'Guardar respaldo', lb ? 'Último: ' + new Date(lb).toLocaleDateString('es-BO') : 'Nunca guardaste uno')}
      ${item('every', 'Recordatorio de respaldo', (EVERY.find(x => x[0] === D.settings.backupEvery) || EVERY[1])[1])}
      ${item('restore', 'Cargar un respaldo', 'Recupera tus datos desde un archivo de respaldo')}
      ${item('csv', 'Descargar movimientos para Excel', 'Archivo que se abre en Excel o Google Sheets')}
      ${item('pdf', 'Reporte en PDF', 'Desde Reportes eliges el mes o el año')}
    </div>
    <h2>Seguridad</h2>
    <div class="menu">
      ${item('pin', D.settings.pinHash ? 'Cambiar o quitar el PIN' : 'Poner un PIN', D.settings.pinHash ? 'La app pide el PIN al abrirse' : 'Pide 4 números para abrir la app')}
      ${D.settings.pinHash ? item('secret', 'Pregunta secreta', D.settings.secretHash ? 'Para elegir un PIN nuevo si lo olvidas' : 'Falta elegirla: sin ella no podrás recuperar el PIN') : ''}
      ${D.settings.pinHash ? item('bio', D.settings.bioId ? 'Quitar la huella' : 'Abrir con huella', D.settings.bioId ? 'Ahora puedes abrir con la huella o el PIN' : 'Usa la huella del celular además del PIN') : ''}
    </div>
    <h2>Personalizar</h2>
    <div class="menu">
      ${item('accounts', 'Cuentas', `${visAccs().length} cuentas · crea, renombra o elige colores`)}
      ${item('acts', 'Partes', `${visActs().map(a => esc(a.short || a.name)).join(', ')}`)}
      ${item('cats', 'Categorías', 'Tipos de gasto y de ingreso')}
      ${item('budgets', 'Presupuestos', Object.keys(D.budgets).filter(k => D.budgets[k] > 0).length ? `${Object.keys(D.budgets).filter(k => D.budgets[k] > 0).length} con límite al mes` : 'Pon un límite al mes por categoría')}
      ${item('look', 'Apariencia', esc(lookLabel()))}
      ${item('settings', 'Tu nombre y el diezmo', diezmoOn() ? `Diezmo activado: ${D.settings.diezmoPct}% del ingreso real` : 'Diezmo desactivado')}
    </div>
    <h2>Ayuda</h2>
    <div class="menu">
      ${item('start', D.settings.sample ? 'Borrar los ejemplos y empezar' : 'Borrar todo y empezar de cero', 'Deja la app vacía para tus datos reales')}
      ${item('tour', 'Ver la guía de la app', 'Cómo funciona, en 1 minuto')}
      ${item('help', 'Qué frases entiende el asistente', 'Ejemplos para anotar rápido')}
      ${item('news', 'Novedades', 'Lo nuevo de la versión ' + APP_VERSION)}
    </div>
    <h2>Instalar en el celular</h2>
    <div class="howto"><b>Android (Chrome)</b><ol><li>Abre el enlace de la app en Chrome.</li><li>Toca los tres puntos ⋮ arriba a la derecha.</li><li>Toca <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</li></ol>
    <b style="display:block;margin-top:10px">iPhone (Safari)</b><ol><li>Abre el enlace en Safari.</li><li>Toca el botón compartir (cuadro con flecha).</li><li>Toca <b>Agregar a inicio</b>.</li></ol>
    <p class="hint">Queda como una app con su ícono y funciona sin internet.</p></div>
    <p class="hint" style="text-align:center;margin:24px 0">Mis finanzas · versión ${APP_VERSION}</p>
  </div>`;
}

/* ---------- hoja inferior ---------- */
let sheetClose = null;
function openSheet(html, onClose) { $('#sheet').innerHTML = '<div class="grab"></div>' + html; $('#sheet').classList.add('open'); $('#scrim').classList.add('open'); $('#sheet').scrollTop = 0; sheetClose = onClose || null; document.body.style.overflow = 'hidden'; }
function closeSheet() { $('#sheet').classList.remove('open'); $('#scrim').classList.remove('open'); document.body.style.overflow = ''; const f = sheetClose; sheetClose = null; F = null; if (f) f(); }
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('open'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('open'), 2600); }
function ask(title, text, ok, danger) {
  return new Promise(res => {
    openSheet(`<h2>${esc(title)}</h2><p>${text}</p><div class="sheetbtns"><button class="btn wide" data-ans="0">Cancelar</button><button class="btn wide ${danger ? 'red' : 'main'}" data-ans="1">${esc(ok)}</button></div>`, () => res(false));
    $('#sheet').querySelectorAll('[data-ans]').forEach(b => b.onclick = () => { const v = b.dataset.ans === '1'; sheetClose = null; closeSheet(); res(v); });
  });
}

/* ---------- formulario de movimiento ---------- */
let F = null; // { m: borrador, tried, fromText, guessed, title }
const FIELD_KEYS = { 'tipo': 'type', 'monto': 'amount', 'fecha': 'date', 'cuenta': 'acct', 'cuenta de salida': 'from', 'cuenta de entrada': 'to', 'dos cuentas distintas': 'to', 'de qué parte': 'act', 'categoría': 'cat', 'diezmo u ofrenda': 'cat', 'persona': 'person', 'interés': 'rate', 'vencimiento': 'due', 'préstamo': 'loan', 'tipo de cambio': 'fx' };

function newDraft(type, extra) {
  const m = { type: type || 'gasto', amount: '', from: '', to: '', act: '', cat: '', date: todayStr(), note: '', person: '', rate: '', due: '', loan: '', interest: '', dir: '-' };
  if (m.type === 'prestamo') { m.from = loanAcc(); m.due = C.addMonths(m.date, 1); }
  if (m.type === 'cobro') m.to = loanAcc();
  if (m.type === 'diezmo') m.cat = 'Diezmo';
  return Object.assign(m, extra || {});
}
function openForm(draft, opts) {
  F = { m: draft, tried: !!(opts && opts.fromText), fromText: opts && opts.fromText, guessed: (opts && opts.guessed) || [], title: (opts && opts.title) || 'Nuevo movimiento' };
  openSheet('<div id="formBox"></div>'); drawForm();
}
function chipRow(name, items, val) {
  return `<div class="chips">${items.map(([v, label, color]) => `<button type="button" class="chip ${val === v ? 'on' : ''} ${F.guessed.includes(name) && val === v ? 'guess' : ''}" data-f="${name}" data-v="${esc(v)}">${color ? `<i style="background:${color}"></i>` : ''}${esc(label)}</button>`).join('')}</div>`;
}
function drawForm() {
  if (!F) return; const m = F.m; const box = $('#formBox'); if (!box) return;
  const miss = C.missing({ ...m, amount: +m.amount, rate: m.rate === '' ? null : +m.rate, interest: +m.interest || 0 }, D);
  const show = F.tried ? miss : [];
  const missK = new Set(show.map(x => FIELD_KEYS[x] || (x.startsWith('capital') ? 'amount' : x.startsWith('interés menor') ? 'interest' : x)));
  const cls = k => missK.has(k) || (k === 'from' && missK.has('acct') && ['gasto', 'prestamo', 'diezmo'].includes(m.type)) || (k === 'from' && missK.has('acct') && m.type === 'ajuste' && m.dir === '-') || (k === 'to' && missK.has('acct') && (['ingreso', 'cobro'].includes(m.type) || (m.type === 'ajuste' && m.dir === '+'))) ? 'field miss' : 'field';
  // préstamos y cobros solo con cuentas en Bs (los préstamos se cuentan en bolivianos)
  const loanType = m.type === 'prestamo' || m.type === 'cobro';
  if (loanType) ['from', 'to'].forEach(k => { if (m[k] && curOf(m[k]) === 'USD') m[k] = ''; });
  const accItems = D.accounts.filter(a => (!a.hidden || a.id === m.from || a.id === m.to) && !(loanType && a.cur === 'USD')).map(a => [a.id, C.accLabel(a) + (a.cur === 'USD' ? ' (US$)' : ''), a.color]);
  const fCur = (m.from || m.to) ? C.movCur(D, m) : 'BOB';
  const types = Object.entries(C.TYPES).filter(([k]) => k !== 'diezmo' || diezmoOn() || m.type === k).map(([k, v]) => [k, v]);
  const catList = t => { const l = D.cats[t].slice(); if (m.cat && m.type === t && !l.includes(m.cat)) l.push(m.cat); return l; };
  let h = '';
  if (F.fromText) h += `<div class="note">${esc(F.fromText)}</div>`;
  if (F.fromText && !show.length) h += `<div class="note ok">Esto entendí. Revisa y toca Guardar.${F.guessed.length ? ' Lo marcado con línea punteada lo supuse yo.' : ''}</div>`;
  if (show.length) h += `<div class="note bad">${F.fromText ? 'Me falta saber' : 'Falta'}: ${esc(show.join(', '))}. Elige abajo.</div>`;
  h += `<div class="${cls('type')}"><span class="lab">¿Qué pasó?</span>${chipRow('type', types, m.type)}</div>`;
  h += `<div class="${cls('amount')}"><label for="fAmount">${m.type === 'cobro' ? 'Monto total que te pagaron (Bs)' : `Monto (${fCur === 'USD' ? 'US$' : 'Bs'})`}</label><input id="fAmount" class="amount" inputmode="decimal" placeholder="0" value="${esc(m.amount)}" data-in="amount"></div>`;
  if (m.type === 'cobro') {
    const pend = C.loansInfo(D, todayStr()).filter(l => l.status !== 'pagado' || l.id === m.loan);
    h += `<div class="${cls('loan')}"><span class="lab">¿Quién te pagó?</span>${pend.length ? chipRow('loan', pend.map(l => [l.id, `${l.person} · debe ${M(l.pending)}`]), m.loan) : '<p class="muted">No hay préstamos pendientes.</p>'}</div>`;
    h += `<div class="${cls('interest')}"><label for="fInt">De ese total, ¿cuánto es interés? (Bs)</label><input id="fInt" inputmode="decimal" placeholder="0" value="${esc(m.interest)}" data-in="interest"><div class="hint">El resto se descuenta de lo que te debe.${m.loan ? (() => { const l = C.loansInfo(D, todayStr()).find(x => x.id === m.loan); return l && l.rate ? ` Su interés del mes sería ${M(l.monthly)}.` : ''; })() : ''}</div></div>`;
  }
  if (m.type === 'prestamo') {
    const people = [...new Set(D.loans.map(l => l.person))];
    h += `<div class="${cls('person')}"><label for="fPerson">¿A quién le prestaste?</label><input id="fPerson" list="people" placeholder="Nombre y apellido" value="${esc(m.person)}" data-in="person"><datalist id="people">${people.map(p => `<option value="${esc(p)}">`).join('')}</datalist></div>`;
    h += `<div class="${cls('rate')}"><label for="fRate">Interés por mes (%)</label><input id="fRate" inputmode="decimal" placeholder="Ej: 5 (pon 0 si no cobras interés)" value="${esc(m.rate)}" data-in="rate"></div>`;
    h += `<div class="${cls('due')}"><label for="fDue">¿Hasta cuándo tiene para devolver?</label><input id="fDue" type="date" value="${esc(m.due)}" data-in="due"><div class="chips" style="margin-top:8px">${[1, 2, 3, 6].map(n => `<button type="button" class="chip" data-due="${n}">${n} ${n === 1 ? 'mes' : 'meses'}</button>`).join('')}</div></div>`;
  }
  if (m.type === 'ajuste') h += `<div class="field"><span class="lab">¿Qué pasó con el saldo?</span>${chipRow('dir', [['-', 'Falta dinero'], ['+', 'Sobra dinero']], m.dir)}<div class="hint">Úsalo cuando cuentes tu efectivo o veas tu banco y el saldo no coincida.</div></div>`;
  const fromLbl = { gasto: '¿De dónde salió?', prestamo: '¿De qué cuenta salió?', diezmo: '¿De dónde salió?', transferencia: 'Sale de', ajuste: '¿En qué cuenta?' }[m.type];
  const toLbl = { ingreso: '¿A dónde entró?', cobro: '¿A dónde entró?', transferencia: 'Entra a', ajuste: '¿En qué cuenta?' }[m.type];
  if (fromLbl && !(m.type === 'ajuste' && m.dir === '+')) h += `<div class="${cls('from')}"><span class="lab">${fromLbl}</span>${chipRow('from', accItems, m.from)}</div>`;
  if (toLbl && !(m.type === 'ajuste' && m.dir === '-')) h += `<div class="${cls('to')}"><span class="lab">${toLbl}</span>${chipRow('to', accItems.filter(a => m.type !== 'transferencia' || a[0] !== m.from), m.to)}</div>`;
  if (C.crossCur(D, m)) {
    const got = C.convert(D, { from: m.from, to: m.to, amount: parseNum(m.amount) || 0, fx: parseNum(m.fx) });
    h += `<div class="${cls('fx')}"><label for="fFx">Tipo de cambio: ¿cuántos Bs vale 1 dólar?</label><input id="fFx" inputmode="decimal" placeholder="Ej: 6,96" value="${esc(m.fx || '')}" data-in="fx"><div class="hint" id="fxHint">${got ? `Llegan <b>${M(got, curOf(m.to))}</b> a ${esc(accName(m.to))}.` : 'La app calcula sola cuánto llega a la otra cuenta.'}</div></div>`;
  }
  if (m.type === 'gasto' || m.type === 'ingreso') {
    h += `<div class="${cls('act')}"><span class="lab">¿De qué parte?</span>${chipRow('act', visActs(m.act).map(a => [a.id, a.name, a.color]), m.act)}</div>`;
    h += `<div class="${cls('cat')}"><span class="lab">Categoría</span>${chipRow('cat', catList(m.type).map(c => [c, c]), m.cat)}</div>`;
  }
  if (m.type === 'diezmo') h += `<div class="${cls('cat')}"><span class="lab">¿Diezmo u ofrenda?</span>${chipRow('cat', C.CATS.diezmo.map(c => [c, c]), m.cat)}</div>`;
  h += `<div class="${cls('date')}"><label for="fDate">Fecha</label><input id="fDate" type="date" value="${esc(m.date)}" max="${todayStr()}" data-in="date"></div>`;
  h += `<div class="field"><label for="fNote">Nota (opcional)</label><input id="fNote" placeholder="Ej: telas para la temporada" value="${esc(m.note)}" data-in="note"></div>`;
  h += `<div class="sheetbtns"><button class="btn wide" data-act="cancel">Cancelar</button><button class="btn main wide" data-act="saveForm">${m.prev ? 'Guardar corrección' : 'Guardar'}</button></div>`;
  box.innerHTML = `<h2>${esc(F.title)}</h2>` + h;
}
function saveForm() {
  const m = F.m;
  const clean = { ...m, amount: parseNum(m.amount), rate: m.rate === '' ? null : parseNum(m.rate), interest: parseNum(m.interest) || 0, fx: parseNum(m.fx) };
  const miss = C.missing(clean, D);
  if (miss.length) { F.tried = true; drawForm(); $('#sheet').scrollTop = 0; return; }
  const saved = C.save(D, clean); persist();
  const was = !!m.prev; closeSheet(); render();
  const bud = saved.type === 'gasto' && C.movCur(D, saved) === 'BOB' && C.budgetStatus(D, saved.date.slice(0, 7)).find(b => b.cat === saved.cat);
  if (bud && bud.pct >= 100) toast(`Guardado. Ojo: te pasaste del presupuesto de ${bud.cat} (${M(bud.spent)} de ${M(bud.limit)}).`);
  else if (bud && bud.pct >= 80) toast(`Guardado. Ya usaste el ${bud.pct}% de tu presupuesto de ${bud.cat}.`);
  else toast(was ? 'Corrección guardada. La versión anterior queda en el historial.' : `Guardado: ${C.TYPES[saved.type].toLowerCase()} de ${M(saved.amount, C.movCur(D, saved))}`);
}
function parseNum(v) { if (v === '' || v === null || v === undefined) return NaN; const s = String(v).trim().replace(/\s/g, ''); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return +s.replace(/\./g, '').replace(',', '.'); return +s.replace(',', '.'); }

function fromText(text) {
  text = (text || '').trim(); if (!text) { toast('Escribe qué pasó, por ejemplo: Gasté 50 en taxi'); return; }
  const r = C.parse(text, D, todayStr());
  const draft = newDraft(r.type || 'gasto');
  for (const k of ['amount', 'from', 'to', 'act', 'cat', 'date', 'person', 'due', 'loan']) if (r[k]) draft[k] = r[k];
  if (r.rate !== null) draft.rate = r.rate;
  if (r.type === 'cobro') draft.interest = r.interest || '';
  if (r.type === 'prestamo' && !r.due) draft.due = '';
  if (r.type === 'prestamo' && !r.from) draft.from = loanAcc();
  if (r.type === 'ajuste') draft.dir = r.dir || '-';
  draft.amount = r.amount === null ? '' : r.amount;
  draft.note = r.note;
  if (!r.type) draft.type = '';
  openForm(draft, { fromText: '“' + text + '”', guessed: r.guessed, title: r.type ? 'Esto entendí' : '¿Qué tipo de movimiento es?' });
}

/* ---------- detalle de un movimiento ---------- */
function openMov(id) {
  const m = D.movs.find(x => x.id === id); if (!m) return;
  const d = C.describe(m, D); const loan = m.loan && D.loans.find(l => l.id === m.loan);
  const chain = C.historyOf(D, id);
  const kv = (k, v) => v ? `<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>` : '';
  openSheet(`<h2>${esc(d.title)}</h2>
    ${m.void ? `<div class="note bad">Este registro ${m.void.why === 'corregido' ? 'fue corregido' : 'fue anulado'} y ya no cuenta en tus saldos.</div>` : ''}
    ${kv('Tipo', C.TYPES[m.type])}${kv('Monto', M(m.amount, C.movCur(D, m)))}${m.amountTo != null ? kv('Llegó', M(m.amountTo, curOf(m.to))) + kv('Tipo de cambio', `1 US$ = ${String(m.fx).replace('.', ',')} Bs`) : ''}${m.type === 'cobro' ? kv('Interés incluido', M(m.interest || 0)) + kv('Capital devuelto', M(C.r2(m.amount - (m.interest || 0)))) : ''}
    ${kv('Fecha', C.fmtDateLong(m.date))}${kv('Sale de', accName(m.from))}${kv('Entra a', accName(m.to))}${kv('Parte', actOf(m.act) ? actOf(m.act).name : '')}${kv('Categoría', m.cat)}${kv('Persona', loan ? loan.person : '')}${kv('Nota', m.note)}
    ${chain.length > 1 ? `<h3 style="margin:18px 0 6px">Historial de cambios</h3><div class="list">${chain.map(x => `<div class="rowline"><span>${x.id === id ? '<b>Este</b> · ' : ''}${esc(C.fmtDate(x.date))} · ${esc(C.TYPES[x.type])}${x.void ? ' (' + (x.void.why === 'corregido' ? 'corregido' : 'anulado') + ')' : ' (vigente)'}</span><b>${M(x.amount)}</b></div>`).join('')}</div>` : ''}
    <div class="sheetbtns">${m.void ? '<button class="btn wide" data-act="cancel">Cerrar</button>' : `<button class="btn danger wide" data-annul="${m.id}">Anular</button><button class="btn main wide" data-fix="${m.id}">Corregir</button>`}</div>`);
}
function fixMov(id) {
  const m = D.movs.find(x => x.id === id); const loan = m.loan && D.loans.find(l => l.id === m.loan);
  const draft = newDraft(m.type, { amount: m.amount, from: m.from || '', to: m.to || '', act: m.act || '', cat: m.cat || '', date: m.date, note: m.note || '', loan: m.loan || '', interest: m.interest || '', prev: m.id, dir: m.from ? '-' : '+' });
  if (m.type === 'prestamo' && loan) Object.assign(draft, { person: loan.person, rate: loan.rate, due: loan.due });
  closeSheet(); openForm(draft, { title: 'Corregir movimiento' });
}

/* ---------- detalle de un préstamo ---------- */
function openLoan(id) {
  const l = C.loansInfo(D, todayStr()).find(x => x.id === id); if (!l) return;
  const label = { vencido: 'Vencido', pronto: 'Vence pronto', aldia: 'Al día', pagado: 'Pagado' };
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  openSheet(`<h2>${esc(l.person)}</h2><span class="badge ${l.status}">${label[l.status]}</span>
    ${kv('Le prestaste', M(l.lent) + ' el ' + esc(C.fmtDateLong(l.date)))}${kv('Desde', esc(accName(l.from)))}${kv('Interés', l.rate + '% por mes')}${kv('Vence', l.due ? esc(C.fmtDateLong(l.due)) + (l.status === 'vencido' ? ` (hace ${-l.daysLeft} días)` : l.daysLeft !== null && l.status !== 'pagado' ? ` (en ${l.daysLeft} días)` : '') : '—')}
    ${kv('Te devolvió', M(l.capitalBack))}${kv('Intereses cobrados', M(l.interest))}${kv('Todavía te debe', '<span class="' + (l.pending ? 'neg' : 'pos') + '">' + M(l.pending) + '</span>')}${l.pending ? kv('Interés de un mes sobre lo que debe', M(l.monthly)) : ''}
    <h3 style="margin:18px 0 6px">Pagos</h3>${l.pays.length ? l.pays.map(p => `<div class="rowline"><span>${esc(C.fmtDate(p.date))}${p.interest ? ' · interés ' + M(p.interest) : ''}</span><b>${M(p.amount)}</b></div>`).join('') : '<p class="muted">Todavía no hay pagos.</p>'}
    <div class="sheetbtns"><button class="btn wide" data-loanedit="${l.id}">Cambiar datos</button>${l.status !== 'pagado' ? `<button class="btn main wide" data-pay="${l.id}">Registrar pago</button>` : ''}</div>`);
}
function editLoan(id) {
  const mv = D.movs.find(m => m.loan === id && m.type === 'prestamo' && !m.void);
  if (mv) fixMov(mv.id);
}

/* ---------- respaldo, CSV y PDF ---------- */
function download(name, text, mime) {
  if (inFrame) {
    openSheet(`<h2>Archivo listo</h2><div class="note">En esta vista previa el celular no deja descargar archivos. Cuando la app esté instalada, este botón descarga <b>${esc(name)}</b>. Mientras tanto puedes copiar el contenido.</div><textarea class="code" readonly id="dlText">${esc(text)}</textarea><div class="sheetbtns"><button class="btn wide" data-act="cancel">Cerrar</button><button class="btn main wide" data-act="copyDl">Copiar</button></div>`);
    return false;
  }
  const blob = new Blob([text], { type: mime }); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); return true;
}
/* Respaldo: la persona elige guardarlo en el teléfono (descarga) o en Drive (menú de compartir del celular).
   El navegador no deja guardar archivos sin un toque, por eso el recordatorio siempre pide ese toque. */
const REMIND_KEY = 'mayda-finanzas-recordatorio'; // cuándo tocó "Más tarde" (aparte de los datos)
const backupName = () => `respaldo-mis-finanzas-${todayStr()}.json`;
const lastBackupText = () => D.settings.lastBackup ? 'Último respaldo: ' + C.fmtDateLong(C.ymd(new Date(D.settings.lastBackup))) + '.' : 'Todavía no guardaste ningún respaldo.';
function backupDone(msg) { D.settings.lastBackup = Date.now(); persist(); render(); toast(msg); }
function backupBtns() { return `<div class="bkbtns"><button class="btn main wide" data-act="bkPhone">📱 Guardar en el teléfono</button><button class="btn wide" data-act="bkDrive">☁️ Guardar en Drive</button></div>`; }
function backup() {
  openSheet(`<h2>Guardar respaldo</h2><p class="muted">${lastBackupText()} El respaldo es un archivo con todos tus datos. Si cambias o pierdes el celular, lo cargas y recuperas todo.</p>${backupBtns()}
  <div class="hint">En Drive queda guardado aunque pierdas el celular. Al tocar “Guardar en Drive” se abre el menú de compartir: elige <b>Drive</b>.</div>
  <div class="sheetbtns"><button class="btn wide" data-act="cancel">Cerrar</button></div>`);
}
function bkPhone() {
  sheetClose = null; closeSheet();
  if (download(backupName(), JSON.stringify(D, null, 1), 'application/json')) backupDone('Respaldo guardado en el teléfono (carpeta Descargas).');
}
async function bkDrive() {
  const text = JSON.stringify(D, null, 1);
  let file = null;
  try {
    const opts = [new File([text], backupName(), { type: 'application/json' }), new File([text], backupName().replace(/\.json$/, '.txt'), { type: 'text/plain' })];
    file = opts.find(f => navigator.canShare && navigator.canShare({ files: [f] })) || null;
  } catch (e) { file = null; }
  if (!file || inFrame) {
    sheetClose = null; closeSheet();
    if (download(backupName(), text, 'application/json')) {
      backupDone('Respaldo descargado.');
      openSheet(`<h2>Súbelo a Drive</h2><p>Este celular no deja mandar el archivo directo a Drive. Ya quedó descargado; para subirlo:</p><ol><li>Abre la app <b>Google Drive</b>.</li><li>Toca <b>+</b> y luego <b>Subir</b>.</li><li>Busca en <b>Descargas</b> el archivo <b>${esc(backupName())}</b>.</li></ol><div class="sheetbtns"><button class="btn main wide" data-act="cancel">Entendido</button></div>`);
    }
    return;
  }
  try {
    await navigator.share({ files: [file], title: 'Respaldo de Mis finanzas' });
    sheetClose = null; closeSheet(); backupDone('Respaldo enviado. Revisa que esté en tu Drive.');
  } catch (e) {
    if (e && e.name === 'AbortError') toast('No se guardó. Puedes intentar otra vez.');
    else toast('No se pudo abrir el menú. Usa “Guardar en el teléfono”.');
  }
}
/* aviso al abrir la app cuando ya toca guardar (según Ajustes: cada día, cada semana o nunca) */
function maybeRemind() {
  if (!C.backupDue(D, Date.now())) return;
  let later = 0; try { later = +localStorage.getItem(REMIND_KEY) || 0; } catch (e) { }
  if (Date.now() - later < 20 * 36e5) return; // "Más tarde": vuelve a preguntar al día siguiente
  if ($('#sheet').classList.contains('open') || $('#tour').classList.contains('open') || $('#lock').classList.contains('open')) return;
  openSheet(`<h2>Hora de guardar tu respaldo</h2><p>${lastBackupText()} Toma un momento y tus datos quedan a salvo aunque pierdas el celular.</p>${backupBtns()}
  <div class="sheetbtns"><button class="btn wide" data-act="bkLater">Más tarde</button></div>
  <button class="linkbtn" data-act="bkEvery">Cambiar cada cuánto me lo recuerda</button>`, remindLater);
}
function remindLater() { try { localStorage.setItem(REMIND_KEY, String(Date.now())); } catch (e) { } }
const EVERY = [['diario', 'Cada día', 'Para quien anota mucho todos los días'], ['semanal', 'Cada semana', 'Lo recomendado'], ['nunca', 'Nunca', 'No te lo recuerda (puedes guardar cuando quieras)']];
function openEvery() {
  const cur = D.settings.backupEvery;
  openSheet(`<h2>Recordatorio de respaldo</h2><p class="muted">Al abrir la app, te avisa cuando toca guardar tu respaldo.</p><div class="looks" role="radiogroup" aria-label="Cada cuánto">${EVERY.map(([k, l, d]) => `<button type="button" class="look ${cur === k ? 'on' : ''}" role="radio" aria-checked="${cur === k}" data-every="${k}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>
  <div class="sheetbtns"><button class="btn wide" data-act="cancel">Cancelar</button><button class="btn main wide" data-act="saveEvery">Guardar</button></div>`);
}
// el PIN, la pregunta secreta y la huella son de este celular: cargar un respaldo no los cambia
const SEC_KEYS = ['pinHash', 'salt', 'bioId', 'secretQ', 'secretHash'];
function restore() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json,.txt,text/plain';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return; const rd = new FileReader();
    rd.onload = async () => {
      let obj; try { obj = JSON.parse(rd.result); } catch (e) { obj = null; }
      if (!C.validBackup(obj)) { toast('Ese archivo no es un respaldo de esta app.'); return; }
      const ok = await ask('¿Cargar este respaldo?', `Tus datos actuales (${D.movs.length} movimientos) se reemplazan por los del respaldo (${obj.movs.length} movimientos). Esto no se puede deshacer.`, 'Cargar respaldo', true);
      if (ok) { const sec = {}; SEC_KEYS.forEach(k => { sec[k] = D.settings[k] === undefined ? null : D.settings[k]; }); D = C.migrate(obj); Object.assign(D.settings, sec); D.settings.lastBackup = Date.now(); persist(); render(); toast('Respaldo cargado.'); } // sus datos ya están en ese archivo
    };
    rd.readAsText(f);
  };
  inp.click();
}
function exportCsv() { download(`movimientos-${todayStr()}.csv`, C.csv(D), 'text/csv;charset=utf-8'); }
function printReport() {
  const p = UI.repPeriod; const s = C.summary(D, p);
  const endDate = p.length === 4 ? `${p}-12-31` : (() => { const [y, m] = p.split('-').map(Number); return C.ymd(new Date(y, m, 0)); })();
  const bal = C.balances(D, endDate); const ls = C.loansInfo(D, todayStr()).filter(l => l.pending > 0);
  const ms = C.active(D).filter(m => m.date.startsWith(p)).sort((a, b) => a.date < b.date ? -1 : 1);
  const row = (k, v) => `<tr><td>${esc(k)}</td><td class="r">${esc(v)}</td></tr>`;
  $('#print').innerHTML = `<h1>Reporte de ${esc(monthLabel(p))}</h1><div>${esc(D.settings.name || 'Mis finanzas')} · generado el ${esc(C.fmtDateLong(todayStr()))}</div>
  <h2>Resumen</h2><table>${row('Ganancia real', M(s.gananciaReal))}${D.acts.filter(a => a.kind === 'negocio' && (!a.hidden || s.acts[a.id].in || s.acts[a.id].out)).map(a => row('Ganancia ' + a.name, M(C.r2(s.acts[a.id].in - s.acts[a.id].out)))).join('')}${row('Intereses cobrados', M(s.intereses))}${row('Ingresos personales', M(s.personalIn))}${row('Gastos personales', M(s.personalOut))}${diezmoOn() ? row('Diezmo dado / sugerido', M(s.diezmo) + ' / ' + M(s.diezmoSugerido)) + row('Ofrendas', M(s.ofrenda)) : ''}</table>
  <h2>Saldos</h2><table>${D.accounts.filter(a => !a.hidden || bal[a.id]).map(a => row(C.accLabel(a), M(bal[a.id], a.cur))).join('')}</table>
  <h2>Préstamos pendientes</h2><table><tr><th>Persona</th><th class="r">Debe</th><th class="r">Interés</th><th class="r">Vence</th></tr>${ls.map(l => `<tr><td>${esc(l.person)}</td><td class="r">${M(l.pending)}</td><td class="r">${l.rate}%</td><td class="r">${l.due ? esc(C.fmtDate(l.due)) : ''}</td></tr>`).join('')}</table>
  <h2>Movimientos</h2><table><tr><th>Fecha</th><th>Detalle</th><th class="r">Monto</th></tr>${ms.map(m => { const d = C.describe(m, D); return `<tr><td>${esc(C.fmtDate(m.date))}</td><td>${esc(d.title)} · ${esc(d.sub)}</td><td class="r">${d.sign < 0 ? '−' : d.sign > 0 ? '+' : ''}${M(m.amount, C.movCur(D, m))}</td></tr>`; }).join('')}</table>`;
  if (inFrame) { toast('El PDF funciona cuando la app está instalada. Aquí no se puede imprimir.'); return; }
  try { window.print(); } catch (e) { toast('Este celular no dejó abrir la impresión.'); }
}

/* ---------- empezar, cuentas, ajustes ---------- */
/* Al terminar (o saltar) la guía se borran los datos de ejemplo y se piden los saldos de hoy.
   Se conserva todo lo de la persona: nombre, PIN, pregunta secreta, huella y ajustes. */
function clearSample() {
  const st = D.settings, keep = {};
  ['name', 'pinHash', 'salt', 'bioId', 'secretQ', 'secretHash', 'diezmoOn', 'diezmoPct', 'backupEvery'].forEach(k => { keep[k] = st[k]; });
  D = C.emptyData(); Object.assign(D.settings, keep); D.settings.sample = false; persist();
  setView('inicio'); toast('Listo: se borraron los ejemplos. Ahora pon cuánto tienes hoy.'); openAccounts(true);
}
async function startFresh() {
  const ok = await ask(D.settings.sample ? '¿Borrar los ejemplos?' : '¿Borrar todo?', D.settings.sample ? 'Se borran los movimientos y préstamos de ejemplo. Luego pones cuánto tienes hoy en cada cuenta.' : `Se borran tus ${D.movs.length} movimientos y tus préstamos. Guarda un respaldo antes si lo necesitas.`, 'Borrar y empezar', true);
  if (!ok) return;
  const keep = { name: D.settings.name, pinHash: D.settings.pinHash, salt: D.settings.salt, bioId: D.settings.bioId, secretQ: D.settings.secretQ, secretHash: D.settings.secretHash, diezmoOn: D.settings.diezmoOn, diezmoPct: D.settings.diezmoPct, backupEvery: D.settings.backupEvery };
  const wasSample = D.settings.sample, mine = { accounts: D.accounts, acts: D.acts, cats: D.cats };
  D = C.emptyData(); Object.assign(D.settings, keep); D.settings.sample = false;
  // quien ya tenía sus cuentas, partes y categorías las conserva (con saldo inicial en cero)
  if (!wasSample) { D.accounts = mine.accounts.map(a => Object.assign({}, a, { init: 0 })); D.acts = mine.acts; D.cats = mine.cats; } persist(); setView('inicio'); openAccounts(true);
}
function openAccounts(first) {
  openSheet(`<h2>¿Cuánto tienes hoy?</h2><p class="muted small">Pon el saldo de cada cuenta al día de hoy. Desde aquí la app suma y resta sola. Luego puedes crear, renombrar o quitar cuentas en Ajustes → Cuentas.</p>
  ${visAccs().map(a => `<div class="field"><label for="i_${a.id}"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${a.color};margin-right:6px"></i>${esc(C.accLabel(a))}</label><input id="i_${a.id}" inputmode="decimal" value="${a.init || ''}" placeholder="Saldo ${a.cur === 'USD' ? 'US$' : 'Bs'}"></div>`).join('')}
  <div class="sheetbtns"><button class="btn wide" data-act="cancel">Cancelar</button><button class="btn main wide" data-act="saveAccounts">Guardar</button></div>`);
}
function saveAccounts() {
  for (const a of visAccs()) { const v = parseNum($('#i_' + a.id).value); a.init = isNaN(v) ? 0 : C.r2(v); }
  persist(); closeSheet(); render(); toast('Cuentas guardadas.');
}
function openSettings() {
  openSheet(`<h2>Tu nombre y el diezmo</h2><div class="field"><label for="sName">Tu nombre</label><input id="sName" value="${esc(D.settings.name || '')}" placeholder="¿Cómo te llamas?"></div>
  <label class="switch"><input type="checkbox" id="sDiezmo" ${diezmoOn() ? 'checked' : ''}><span><b>Llevar la cuenta del diezmo y las ofrendas</b><small>Suma lo que das y te muestra cuánto falta cada mes.</small></span></label>
  <div class="field" id="sPctBox" ${diezmoOn() ? '' : 'hidden'}><label for="sPct">Porcentaje del diezmo</label><input id="sPct" inputmode="decimal" value="${D.settings.diezmoPct}"><div class="hint">Se calcula sobre el ingreso real: sueldo + ganancia de los negocios + intereses de préstamos. Las transferencias y los pagos de capital no cuentan.</div></div>
  <div class="sheetbtns"><button class="btn wide" data-act="cancel">Cancelar</button><button class="btn main wide" data-act="saveSettings">Guardar</button></div>`);
}
/* frases de ejemplo armadas con las cuentas y partes de cada persona */
function phrases() {
  const banks = visAccs().filter(a => a.kind === 'banco'), cash = visAccs().filter(a => a.kind === 'efectivo');
  const nm = a => a ? C.accLabel(a) : '', b1 = banks[0], b2 = banks[1], ef = cash[0];
  const biz = visActs().filter(a => a.kind === 'negocio'), n1 = biz[0];
  const where = a => a ? (a.kind === 'efectivo' ? ' en efectivo' : ` del ${nm(a)}`) : '';
  const to = a => a ? (a.kind === 'efectivo' ? ' en efectivo' : ` al ${nm(a)}`) : '';
  const out = [['Gasto', `Gasté 25 en taxi${where(ef || b1)}`]];
  if (n1) out.push(['Venta', `Vendí 350 en ${(n1.short || n1.name).toLowerCase()}${to(b1 || ef)}`]);
  out.push(['Gasto de la casa', `Pagué la luz 120${where(b1 || ef)}`]);
  if (b1 && b2) out.push(['Transferencia', `Transferí 500 del ${nm(b1)} al ${nm(b2)}`]);
  out.push(['Sueldo', `Me depositaron el sueldo 4200${to(b1)}`]);
  if (b1 && ef) out.push(['Retiro', `Retiré 300 del ${nm(b1)}`]);
  out.push(['Préstamo', 'Le presté 1500 a Ana Torrez al 5% por 2 meses'], ['Pago de préstamo', 'Rosa me pagó 500 y 100 de interés'], ['Solo interés', 'Carlos me pagó 60 de interés']);
  if (diezmoOn()) out.push(['Diezmo', `Diezmo 420${where(b1 || ef)}`], ['Ofrenda', `Ofrenda de 50${where(ef || b1)}`]);
  return out;
}
function openBudgets() {
  openSheet(`<h2>Presupuestos</h2><p class="muted small">Pon cuánto quieres gastar como máximo al mes en cada categoría (en Bs). Déjalo vacío si no quieres límite. La app te avisa al llegar al 80% y si te pasas.</p>
  ${D.cats.gasto.map((c, i) => `<div class="field budrow"><label for="bu_${i}">${esc(c)}</label><input id="bu_${i}" data-cat="${esc(c)}" inputmode="decimal" placeholder="Sin límite" value="${D.budgets[c] ? String(D.budgets[c]).replace('.', ',') : ''}"></div>`).join('')}
  <div class="sheetbtns"><button class="btn wide" data-act="cancel">Cancelar</button><button class="btn main wide" data-act="saveBudgets">Guardar</button></div>`);
}
function saveBudgets() {
  const b = {}; document.querySelectorAll('[id^=bu_]').forEach(i => { const v = parseNum(i.value); if (v > 0) b[i.dataset.cat] = C.r2(v); });
  D.budgets = b; persist(); closeSheet(); render(); toast(Object.keys(b).length ? 'Presupuestos guardados.' : 'Sin presupuestos.');
}
function openHelp() {
  const ex = phrases();
  openSheet(`<h2>Frases que entiendo</h2><p class="muted small">Escribe como hablas. Si falta algo (la cuenta, la tienda o el monto) te pregunto antes de guardar. Nada se guarda hasta que tocas Guardar. Puedes dictar con el micrófono del teclado del celular.</p>${ex.map(([k, v]) => `<button class="rowline" style="width:100%;text-align:left" data-ex="${esc(v)}"><span><b style="display:block;font-size:13px;color:var(--muted)">${k}</b>${esc(v)}</span><b>›</b></button>`).join('')}`);
}

/* ---------- personalizar: cuentas, partes y categorías ---------- */
const KIND_ACC = [['banco', 'Banco'], ['efectivo', 'Efectivo']];
const KIND_ACT = [['negocio', 'Negocio'], ['personal', 'Personal'], ['capital', 'Capital']];
const KIND_HELP = { negocio: 'Sus ventas y gastos se suman como ganancia en Reportes.', personal: 'Tu sueldo y los gastos de tu casa.', capital: 'Gastos del dinero que guardas o prestas (comisiones, etc.).' };
const usedAcc = id => D.movs.some(m => m.from === id || m.to === id);
const usedAct = id => D.movs.some(m => m.act === id);
const listRow = (kind, x, right, sub) => `<button class="rowline" style="width:100%;text-align:left;align-items:center" data-edit="${kind}" data-id="${x.id}"><span style="display:flex;gap:10px;align-items:center"><i style="flex:none;width:14px;height:14px;border-radius:50%;background:${x.color}"></i><span><b style="display:block">${esc(kind === 'acc' ? C.accLabel(x) : x.name)}${x.hidden ? ' <span class="vtag">Oculta</span>' : ''}</b><small class="muted">${esc(sub)}</small></span></span><b>${right}</b></button>`;
function openAccList() {
  const bal = C.balances(D);
  openSheet(`<h2>Cuentas</h2><p class="muted small">Crea todas las que quieras: bancos, billeteras o el efectivo que tienes guardado. Toca una para cambiarla.</p>
    ${D.accounts.map(a => listRow('acc', a, M(bal[a.id], a.cur), (a.kind === 'efectivo' ? 'Efectivo' : 'Banco') + (a.cur === 'USD' ? ' · en dólares' : ''))).join('')}
    <div class="sheetbtns"><button class="btn wide" data-act="cancel">Cerrar</button><button class="btn main wide" data-act="newAcc">+ Nueva cuenta</button></div>`);
}
function openActList() {
  openSheet(`<h2>Partes</h2><p class="muted small">Separan tu dinero por negocio o actividad. Cada gasto o ingreso se anota en una parte.</p>
    ${D.acts.map(a => listRow('act', a, '›', (KIND_ACT.find(k => k[0] === a.kind) || ['', ''])[1])).join('')}
    <div class="sheetbtns"><button class="btn wide" data-act="cancel">Cerrar</button><button class="btn main wide" data-act="newAct">+ Nueva parte</button></div>`);
}
let E = null; // editor abierto: { k: 'acc' | 'act', o: copia de lo que se edita, isNew }
function openEditor(k, id) {
  const list = k === 'acc' ? D.accounts : D.acts; const old = list.find(x => x.id === id);
  const used = list.map(x => x.color); const color = C.COLORS.find(c => !used.includes(c)) || C.COLORS[list.length % C.COLORS.length];
  E = { k, isNew: !old, o: old ? Object.assign({}, old) : (k === 'acc' ? { id: '', name: '', sub: '', kind: 'banco', color, init: 0, cur: 'BOB' } : { id: '', name: '', short: '', kind: 'negocio', color }) };
  openSheet('<div id="edBox"></div>'); drawEditor();
}
function drawEditor() {
  const box = $('#edBox'); if (!box || !E) return; const o = E.o, acc = E.k === 'acc';
  // guarda lo escrito antes de volver a dibujar
  ['edName', 'edSub', 'edInit'].forEach(i => { const el = $('#' + i); if (el) o[{ edName: 'name', edSub: acc ? 'sub' : 'short', edInit: 'init' }[i]] = el.value; });
  const bal = acc && !E.isNew ? C.balances(D)[o.id] : 0;
  const used = !E.isNew && (acc ? usedAcc(o.id) : usedAct(o.id) || D.acts.filter(a => a.kind === o.kind).length === 1 && o.kind !== 'negocio');
  const chips = (f, items) => `<div class="chips">${items.map(([v, l]) => `<button type="button" class="chip ${o[f] === v ? 'on' : ''}" data-e="${f}" data-v="${v}">${l}</button>`).join('')}</div>`;
  box.innerHTML = `<h2>${E.isNew ? (acc ? 'Nueva cuenta' : 'Nueva parte') : (acc ? 'Cambiar cuenta' : 'Cambiar parte')}</h2>
    <div class="field"><label for="edName">Nombre</label><input id="edName" value="${esc(o.name)}" placeholder="${acc ? 'Ej: Banco Unión' : 'Ej: Tienda de ropa'}" maxlength="30"></div>
    <div class="field"><label for="edSub">${acc ? 'Para qué la usas (opcional)' : 'Nombre corto (opcional)'}</label><input id="edSub" value="${esc(acc ? o.sub : o.short)}" placeholder="${acc ? 'Ej: Ventas, Ahorro, Personal' : 'Ej: Ropa'}" maxlength="20"></div>
    <div class="field"><span class="lab">Tipo</span>${chips('kind', acc ? KIND_ACC : KIND_ACT)}${acc ? '' : `<div class="hint">${KIND_HELP[o.kind]}</div>`}</div>
    <div class="field"><span class="lab">Color</span><div class="chips">${C.COLORS.map(c => `<button type="button" class="chip" data-e="color" data-v="${c}" aria-label="Color" style="width:40px;padding:0;justify-content:center;background:${c};border-color:${o.color === c ? 'var(--ink)' : c};box-shadow:${o.color === c ? '0 0 0 3px var(--bg) inset' : 'none'}"></button>`).join('')}</div></div>
    ${acc ? `<div class="field"><span class="lab">Moneda</span>${used ? `<p class="muted small" style="margin:4px 0">${o.cur === 'USD' ? 'Dólares (US$)' : 'Bolivianos (Bs)'}: ya tiene movimientos, por eso no se puede cambiar.</p>` : chips('cur', [['BOB', 'Bolivianos (Bs)'], ['USD', 'Dólares (US$)']])}</div>` : ''}
    ${acc ? `<div class="field"><label for="edInit">Saldo con el que empezaste (${o.cur === 'USD' ? 'US$' : 'Bs'})</label><input id="edInit" inputmode="decimal" value="${esc(o.init || '')}" placeholder="0"><div class="hint">El saldo de hoy se calcula solo: este saldo + lo que entró − lo que salió.</div></div>` : ''}
    ${E.isNew ? '' : `<div class="btns">${!acc || !bal || o.hidden ? `<button class="btn wide" data-act="hideEd">${o.hidden ? 'Mostrar otra vez' : 'Ocultar'}</button>` : ''}${used ? '' : '<button class="btn danger wide" data-act="delEd">Eliminar</button>'}</div>
      <div class="hint">${acc && bal && !o.hidden ? 'Para ocultarla, primero deja su saldo en cero (pasa el dinero a otra cuenta). ' : ''}${used ? 'Tiene movimientos guardados, por eso no se puede eliminar; puedes ocultarla y deja de aparecer al anotar.' : ''}</div>`}
    <div class="sheetbtns"><button class="btn wide" data-act="${acc ? 'accounts' : 'acts'}">Volver</button><button class="btn main wide" data-act="saveEd">Guardar</button></div>`;
}
function saveEditor() {
  drawEditor(); const o = E.o, acc = E.k === 'acc', list = acc ? D.accounts : D.acts;
  const name = String(o.name || '').trim();
  if (!name) { toast('Escribe un nombre.'); $('#edName').focus(); return; }
  const same = list.find(x => x.id !== o.id && C.norm(acc ? C.accLabel(Object.assign({}, x)) : x.name) === C.norm(acc ? C.accLabel({ name, sub: String(o.sub || '').trim() }) : name));
  if (same) { toast('Ya tienes una con ese nombre.'); return; }
  const clean = acc ? { name, sub: String(o.sub || '').trim(), kind: o.kind, color: o.color, cur: o.cur === 'USD' ? 'USD' : 'BOB', init: isNaN(parseNum(o.init)) ? 0 : C.r2(parseNum(o.init)) }
    : { name, short: String(o.short || '').trim() || name, kind: o.kind, color: o.color };
  if (E.isNew) list.push(Object.assign({ id: C.uid() }, clean)); else Object.assign(list.find(x => x.id === o.id), clean);
  persist(); const back = acc ? openAccList : openActList; E = null; render(); back(); toast('Guardado.');
}
function hideEditor() {
  const list = E.k === 'acc' ? D.accounts : D.acts; const x = list.find(y => y.id === E.o.id);
  if (!x.hidden && E.k === 'acc' && C.balances(D)[x.id]) return;
  if (!x.hidden && list.filter(y => !y.hidden).length === 1) { toast('Necesitas al menos una visible.'); return; }
  x.hidden = !x.hidden; persist(); render(); const back = E.k === 'acc' ? openAccList : openActList; E = null; back(); toast(x.hidden ? 'Oculta. La ves otra vez desde aquí.' : 'Visible otra vez.');
}
async function deleteEditor() {
  const k = E.k, id = E.o.id, list = k === 'acc' ? D.accounts : D.acts;
  if (list.length === 1) { toast('Necesitas al menos una.'); return; }
  sheetClose = null; closeSheet();
  const ok = await ask('¿Eliminar?', `Se elimina “${esc(E ? E.o.name : '')}”. No tiene movimientos guardados.`, 'Eliminar', true);
  if (ok) { const i = list.findIndex(x => x.id === id); if (i >= 0) list.splice(i, 1); persist(); render(); toast('Eliminada.'); }
  E = null; (k === 'acc' ? openAccList : openActList)();
}
function openCats() {
  const sec = (t, title) => `<h3 style="margin:16px 0 8px">${title}</h3><div class="chips">${D.cats[t].map(c => `<span class="chip">${esc(c)}<button type="button" data-catdel="${esc(c)}" data-t="${t}" aria-label="Quitar ${esc(c)}" style="margin-left:4px;font-size:18px;line-height:1;color:var(--muted)">×</button></span>`).join('')}</div>
    <div style="display:flex;gap:8px;margin-top:10px"><input id="cat_${t}" data-catnew="${t}" placeholder="Nueva categoría" maxlength="24" style="flex:1;border:1.5px solid var(--line);border-radius:14px;padding:11px 14px;font-size:16px;background:var(--bg)"><button class="btn" data-act="addCat" data-t="${t}">Agregar</button></div>`;
  openSheet(`<h2>Categorías</h2><p class="muted small">Quitar una categoría no cambia los movimientos que ya anotaste con ella.</p>${sec('gasto', 'De gastos')}${sec('ingreso', 'De ingresos')}
    <div class="sheetbtns"><button class="btn main wide" data-act="cancel">Listo</button></div>`);
}
function addCat(t) {
  const inp = $('#cat_' + t); const v = (inp.value || '').trim().replace(/\s+/g, ' ');
  if (!v) { inp.focus(); return; }
  const name = v[0].toUpperCase() + v.slice(1);
  if (D.cats[t].some(c => C.norm(c) === C.norm(name))) { toast('Esa categoría ya existe.'); return; }
  D.cats[t].push(name); persist(); openCats(); toast(`Agregada: ${name}`); const again = $('#cat_' + t); if (again) again.focus();
}
function delCat(t, c) {
  if (D.cats[t].length === 1) { toast('Necesitas al menos una categoría.'); return; }
  D.cats[t] = D.cats[t].filter(x => x !== c); persist(); openCats(); toast(`Quitada: ${c}`);
}

/* ---------- PIN y huella ---------- */
async function hash(pin, salt) {
  try { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)); return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); }
  catch (e) { let h = 5381; for (const ch of salt + pin) h = (h * 33) ^ ch.charCodeAt(0); return 'x' + (h >>> 0).toString(16); }
}
function padHtml(id) { return `<div class="dots" id="${id}Dots">${'<i></i>'.repeat(4)}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button type="button" data-key="${k}" aria-label="${k === '⌫' ? 'Borrar' : k}">${k}</button>`).join('')}</div>`; }
function bindPad(root, id, onDone) {
  let v = ''; const dots = () => root.querySelectorAll(`#${id}Dots i`).forEach((d, i) => d.classList.toggle('f', i < v.length));
  root.querySelectorAll('[data-key]').forEach(b => b.onclick = () => { const k = b.dataset.key; if (k === '⌫') v = v.slice(0, -1); else if (v.length < 4) v += k; dots(); if (v.length === 4) { const x = v; setTimeout(() => { v = ''; dots(); onDone(x); }, 120); } });
}
function showLock() {
  const L = $('#lock');
  L.innerHTML = `<div class="lockin"><h1>Mis finanzas</h1><p>${D.settings.name ? `Hola, ${esc(D.settings.name)}. ` : ''}Escribe tu PIN</p>${padHtml('lk')}<div class="err" id="lkErr"></div>${D.settings.bioId ? '<button class="bio" id="bioBtn">Abrir con huella</button>' : ''}<button class="linkbtn light" id="forgot" type="button">¿Olvidaste tu PIN?</button></div>`;
  $('#forgot').onclick = forgotPin;
  L.classList.add('open');
  bindPad(L, 'lk', async pin => { if (await hash(pin, D.settings.salt) === D.settings.pinHash) unlock(); else $('#lkErr').textContent = 'PIN incorrecto'; });
  const bb = $('#bioBtn'); if (bb) { bb.onclick = bioUnlock; setTimeout(bioUnlock, 300); }
}
function unlock() { $('#lock').classList.remove('open'); $('#lock').innerHTML = ''; lastTouch = 0; touched(); afterOpen(); }
/* ---------- bienvenida ----------
   La primera vez (o si todavía no hay nombre guardado) pregunta el nombre y pide elegir un PIN.
   Quien ya tenía PIN solo escribe su nombre. Después sale la guía. */
function afterOpen() { if (!D.settings.name) showWelcome(); else if (!tourSeen()) maybeTour(); else if (!maybeAskSecret() && !maybeNews()) maybeRemind(); }
/* ---------- novedades ----------
   Al publicar: subir APP_VERSION (y el caché en sw.js) y escribir lo nuevo en NEWS. Quien ya usaba la app lo ve una
   vez al abrirla; a las personas nuevas no se les muestra. Se guarda aparte de los datos. */
const APP_VERSION = 9;
const NEWS_KEY = 'mayda-finanzas-novedades';
const NEWS = [
  ['🎨', 'Nuevo diseño', 'Estilo de vidrio, más claro y moderno. En Ajustes → Apariencia eliges claro, oscuro o automático por hora.'],
  ['✏️', 'Todo a tu manera', 'Crea y nombra tus cuentas, tus negocios y tus categorías en Ajustes → Personalizar. El diezmo es opcional.'],
  ['👁️', 'Ojo de privacidad', 'Toca el ojo al lado de tu total para poner borrosos los montos.'],
  ['☁️', 'Respaldo más fácil', 'Guárdalo en el teléfono o en Drive. La app te recuerda cada día o cada semana (tú eliges).'],
  ['🔑', 'Pregunta secreta', 'Si olvidas tu PIN, respóndela y eliges uno nuevo. Recargar la app ya no pide el PIN otra vez.'],
  ['🎯', 'Presupuestos', 'Pon un límite al mes por categoría y la app te avisa cuando te acercas.'],
  ['💵', 'Cuentas en dólares', 'Cada cuenta puede ser en Bs o en USD. Al pasar dinero entre monedas pones el tipo de cambio.'],
  ['📊', 'Resumen del mes', 'En Reportes ves en qué gastaste más y cómo va comparado con el mes anterior.'],
  ['💬', 'Registro rápido más listo', 'Entiende números con letras ("cincuenta y cinco") y recuerda la cuenta que sueles usar en cada categoría.']
];
function newsSeen() { try { return +localStorage.getItem(NEWS_KEY) || 0; } catch (e) { return APP_VERSION; } }
function markNews() { try { localStorage.setItem(NEWS_KEY, String(APP_VERSION)); } catch (e) { } }
function openNews() {
  markNews();
  openSheet(`<h2>Novedades</h2><p class="muted">Lo nuevo de la versión ${APP_VERSION}:</p><div class="news">${NEWS.map(([i, t, d]) => `<div class="newsrow"><span class="ni" aria-hidden="true">${i}</span><span><b>${t}</b><small>${d}</small></span></div>`).join('')}</div>
  <div class="sheetbtns"><button class="btn main wide" data-act="cancel">¡Entendido!</button></div>`);
}
function maybeNews() {
  if (newsSeen() >= APP_VERSION) return false;
  if (D.settings.sample || !D.movs.length) { markNews(); return false; } // persona nueva: no hay nada "nuevo" para ella
  openNews(); return true;
}
const SQ_KEY = 'mayda-finanzas-pregunta'; // ya se le ofreció elegir la pregunta secreta (aparte de los datos)
function maybeAskSecret() {
  if (!D.settings.pinHash || D.settings.secretHash) return false;
  try { if (localStorage.getItem(SQ_KEY)) return false; localStorage.setItem(SQ_KEY, '1'); } catch (e) { return false; }
  openSecret(true); return true;
}
const cap = x => x.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
function showWelcome() {
  if ($('#sheet').classList.contains('open')) { sheetClose = null; closeSheet(); }
  const L = $('#lock');
  L.innerHTML = `<form class="lockin welcome" id="wForm" novalidate><h1>¡Hola!</h1><p>Te damos la bienvenida a <b>Mis finanzas</b>.<br>Aquí sabrás dónde está tu dinero.</p>
    <label for="wName">¿Cómo te llamas?</label><input id="wName" maxlength="30" autocomplete="given-name" autocapitalize="words" placeholder="Tu nombre">
    <div class="err" id="wErr" role="alert"></div><button class="bio" type="submit">Continuar</button></form>`;
  L.classList.add('open');
  $('#wForm').onsubmit = e => {
    e.preventDefault();
    const name = cap($('#wName').value.trim().replace(/\s+/g, ' '));
    if (!name) { $('#wErr').textContent = 'Escribe tu nombre para seguir.'; $('#wName').focus(); return; }
    if (D.settings.pinHash) { D.settings.name = name; persist(); welcomeDone(); return; }
    welcomePin(name);
  };
  setTimeout(() => { const i = $('#wName'); if (i) i.focus(); }, 100);
}
function welcomePin(name) {
  const L = $('#lock'); let first = null;
  L.innerHTML = `<div class="lockin"><h1>Hola, ${esc(name)}</h1><p id="wpT"><b>Elige un PIN de 4 números</b></p><p class="small">La app lo pedirá cada vez que la abras, para cuidar tus datos.</p>${padHtml('wp')}<div class="err" id="wpErr" role="alert"></div><button class="bio" type="button" id="wBack">Volver</button></div>`;
  $('#wBack').onclick = showWelcome;
  bindPad(L, 'wp', async pin => {
    if (!first) { first = pin; $('#wpT').innerHTML = '<b>Repite el PIN</b>'; $('#wpErr').textContent = ''; return; }
    if (pin !== first) { first = null; $('#wpT').innerHTML = '<b>Elige un PIN de 4 números</b>'; $('#wpErr').textContent = 'No coincidían. Prueba otra vez.'; return; }
    D.settings.salt = C.uid(); D.settings.pinHash = await hash(pin, D.settings.salt); D.settings.name = name; persist();
    secretStep(welcomeDone);
  });
}
/* ---------- pregunta secreta (para el PIN olvidado) ----------
   La respuesta se guarda solo como hash: no se puede leer. Sin importar mayúsculas, acentos ni espacios. */
const SQ = ['¿Cómo se llamaba tu primera mascota?', '¿Cómo se llamaba tu escuela?', '¿En qué ciudad nació tu mamá?', '¿Cuál es el segundo nombre de tu papá?', '¿Cuál era tu comida favorita de niño o niña?'];
const normAns = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function secretFields() {
  const cur = D.settings.secretQ, own = cur && !SQ.includes(cur);
  return `<label for="sqSel">Elige una pregunta</label><select id="sqSel">${SQ.map(q => `<option ${q === cur ? 'selected' : ''}>${esc(q)}</option>`).join('')}<option value="otra" ${own ? 'selected' : ''}>Escribir mi propia pregunta</option></select>
  <input id="sqOwn" maxlength="80" placeholder="Tu pregunta" value="${own ? esc(cur) : ''}" ${own ? '' : 'hidden'}>
  <label for="sqAns">Tu respuesta</label><input id="sqAns" maxlength="60" autocomplete="off" autocapitalize="off" placeholder="Respuesta">
  <div class="err" id="sqErr" role="alert"></div>`;
}
async function saveSecret() {
  const sel = $('#sqSel').value, q = sel === 'otra' ? $('#sqOwn').value.trim() : sel, a = normAns($('#sqAns').value);
  if (!q) { $('#sqErr').textContent = 'Escribe tu pregunta.'; $('#sqOwn').focus(); return false; }
  if (a.length < 2) { $('#sqErr').textContent = 'Escribe una respuesta que recuerdes.'; $('#sqAns').focus(); return false; }
  D.settings.secretQ = q; D.settings.secretHash = await hash(a, D.settings.salt + ':pregunta'); persist(); return true;
}
function secretStep(done) {
  const L = $('#lock');
  L.innerHTML = `<form class="lockin welcome" id="sqForm" novalidate><h1>Pregunta secreta</h1><p>Si algún día olvidas tu PIN, la respondes y eliges uno nuevo.</p>${secretFields()}<button class="bio" type="submit">Continuar</button></form>`;
  $('#sqForm').onsubmit = async e => { e.preventDefault(); if (await saveSecret()) done(); };
}
function openSecret(after) {
  openSheet(`<h2>Pregunta secreta</h2><p class="muted">Si olvidas tu PIN, la respondes y eliges uno nuevo. La respuesta se guarda en secreto: ni la app puede leerla.</p><form class="sqsheet" id="sqForm" novalidate>${secretFields()}</form>
  <div class="sheetbtns"><button class="btn wide" data-act="cancel">${after ? 'Ahora no' : 'Cancelar'}</button><button class="btn main wide" data-act="saveSecret">Guardar</button></div>`);
}
function forgotPin() {
  const L = $('#lock');
  if (!D.settings.secretQ || !D.settings.secretHash) {
    L.innerHTML = `<div class="lockin"><h1>¿Olvidaste tu PIN?</h1><p>No elegiste una pregunta secreta, así que la app no puede darte un PIN nuevo.</p><p class="small">Prueba con calma los números que sueles usar. Tus datos siguen guardados en este celular.</p><button class="bio" type="button" id="wBack">Volver a intentar</button><button class="dangerbtn" type="button" id="wErase">Borrar todo y empezar de nuevo</button></div>`;
    $('#wBack').onclick = showLock; $('#wErase').onclick = eraseConfirm; return;
  }
  L.innerHTML = `<form class="lockin welcome" id="fgForm" novalidate><h1>¿Olvidaste tu PIN?</h1><p>Responde tu pregunta secreta:</p><p><b>${esc(D.settings.secretQ)}</b></p>
    <label for="fgAns" class="sr">Tu respuesta</label><input id="fgAns" maxlength="60" autocomplete="off" autocapitalize="off" placeholder="Tu respuesta">
    <div class="err" id="fgErr" role="alert"></div><button class="bio" type="submit">Continuar</button><button class="linkbtn light" type="button" id="wBack">Volver</button></form>`;
  $('#wBack').onclick = showLock;
  setTimeout(() => { const i = $('#fgAns'); if (i) i.focus(); }, 100);
  $('#fgForm').onsubmit = async e => {
    e.preventDefault();
    if (Date.now() < fgWait) { $('#fgErr').textContent = `Demasiados intentos. Espera ${Math.ceil((fgWait - Date.now()) / 1000)} segundos.`; return; }
    if (await hash(normAns($('#fgAns').value), D.settings.salt + ':pregunta') === D.settings.secretHash) { fgTries = 0; newPinFromLock(); return; }
    fgTries++; if (fgTries >= 5) { fgTries = 0; fgWait = Date.now() + 60000; }
    $('#fgErr').textContent = 'Esa no es la respuesta. Revisa y prueba otra vez.';
  };
}
let fgTries = 0, fgWait = 0;
/* Sin pregunta secreta, la única salida es borrar los datos de este celular y cargar un respaldo.
   Hay que escribir BORRAR para que no pase por accidente. */
function eraseConfirm() {
  const L = $('#lock');
  L.innerHTML = `<form class="lockin welcome" id="erForm" novalidate><h1>¿Borrar todo?</h1><p>Se borran <b>todos tus datos de este celular</b>: cuentas, movimientos, préstamos y ajustes. <b>No se puede deshacer.</b></p>
    <p class="small">Si guardaste un respaldo (en el teléfono o en Drive), después podrás cargarlo y recuperar todo con un PIN nuevo.</p>
    <label for="erTxt">Para confirmar, escribe BORRAR</label><input id="erTxt" maxlength="10" autocomplete="off" autocapitalize="characters" placeholder="BORRAR">
    <div class="err" id="erErr" role="alert"></div><button class="dangerbtn solid" type="submit">Borrar todo</button><button class="bio" type="button" id="wBack">Cancelar</button></form>`;
  $('#wBack').onclick = showLock;
  $('#erForm').onsubmit = e => {
    e.preventDefault();
    if (normAns($('#erTxt').value) !== 'borrar') { $('#erErr').textContent = 'Escribe BORRAR para confirmar.'; $('#erTxt').focus(); return; }
    D = C.emptyData(); persist(); pendingRestoreOffer = true;
    L.classList.remove('open'); L.innerHTML = ''; render(); showWelcome(); toast('Se borraron los datos de este celular.');
  };
  setTimeout(() => { const i = $('#erTxt'); if (i) i.focus(); }, 100);
}
let pendingRestoreOffer = false;
function offerRestore() {
  pendingRestoreOffer = false;
  openSheet(`<h2>¿Tienes un respaldo?</h2><p>Si guardaste un respaldo en el teléfono o en Drive, cárgalo ahora para recuperar tus datos. Tu PIN nuevo se mantiene.</p>
  <div class="bkbtns"><button class="btn main wide" data-act="restoreNow">Cargar respaldo</button></div><div class="sheetbtns"><button class="btn wide" data-act="cancel">Empezar sin respaldo</button></div>`);
}
function newPinFromLock() {
  const L = $('#lock'); let first = null;
  L.innerHTML = `<div class="lockin"><h1>¡Correcto!</h1><p id="wpT"><b>Elige un PIN nuevo de 4 números</b></p>${padHtml('np')}<div class="err" id="wpErr" role="alert"></div></div>`;
  bindPad(L, 'np', async pin => {
    if (!first) { first = pin; $('#wpT').innerHTML = '<b>Repite el PIN nuevo</b>'; $('#wpErr').textContent = ''; return; }
    if (pin !== first) { first = null; $('#wpT').innerHTML = '<b>Elige un PIN nuevo de 4 números</b>'; $('#wpErr').textContent = 'No coincidían. Prueba otra vez.'; return; }
    D.settings.pinHash = await hash(pin, D.settings.salt); persist(); unlock(); // la sal no cambia: la pregunta sigue sirviendo toast('Listo: ya tienes un PIN nuevo.');
  });
}
function welcomeDone() { $('#lock').classList.remove('open'); $('#lock').innerHTML = ''; render(); toast(`¡Listo, ${D.settings.name}!`); if (pendingRestoreOffer) offerRestore(); else maybeTour(); }
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function bioUnlock() {
  try {
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64(D.settings.bioId) }], userVerification: 'required', timeout: 60000 } });
    unlock();
  } catch (e) { const er = $('#lkErr'); if (er) er.textContent = 'No se pudo usar la huella. Usa tu PIN.'; }
}
async function setupBio() {
  if (D.settings.bioId) { D.settings.bioId = null; persist(); render(); toast('Huella quitada. Se abre con el PIN.'); return; }
  try {
    if (!window.PublicKeyCredential || inFrame) throw new Error('no');
    const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Mis finanzas' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'mis-finanzas', displayName: D.settings.name || 'Mis finanzas' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
    D.settings.bioId = b64(cred.rawId); persist(); render(); toast('Listo: ya puedes abrir con la huella.');
  } catch (e) { toast(inFrame ? 'La huella funciona cuando la app está instalada.' : 'Este celular no dejó usar la huella. El PIN sigue activo.'); }
}
function setupPin() {
  if (D.settings.pinHash) {
    openSheet(`<h2>PIN</h2><div class="sheetbtns"><button class="btn danger wide" data-act="pinOff">Quitar PIN</button><button class="btn main wide" data-act="pinNew">Cambiar PIN</button></div>`); return;
  }
  pinNew();
}
function pinNew() {
  let first = null;
  openSheet(`<h2 id="pinT">Elige 4 números</h2><div style="display:grid;place-items:center">${padHtml('st')}<p class="err neg" id="stErr"></p></div>`);
  bindPad($('#sheet'), 'st', async pin => {
    if (!first) { first = pin; $('#pinT').textContent = 'Repítelos'; return; }
    if (pin !== first) { first = null; $('#pinT').textContent = 'Elige 4 números'; $('#stErr').textContent = 'No coincidían. Prueba otra vez.'; return; }
    if (!D.settings.salt || !D.settings.secretHash) D.settings.salt = C.uid(); // con pregunta secreta se conserva la sal
    D.settings.pinHash = await hash(pin, D.settings.salt); persist(); closeSheet(); render();
    if (!D.settings.secretHash) { openSecret(true); toast('PIN guardado. Ahora elige tu pregunta secreta.'); } else toast('PIN guardado. La app lo pedirá al abrirse.');
  });
}

/* ---------- guía de bienvenida ----------
   Cuadro flotante con una flecha que apunta a cada parte de la app; la app cambia sola de pestaña
   según lo que se explica. Sale una vez a quien todavía no vio esta versión de la guía (personas nuevas
   y las que ya tenían la app instalada). Se guarda aparte de los datos, así no cambia el formato de los
   datos ni se pierde al cargar un respaldo. Para mostrarla otra vez a todos: subir TOUR_VERSION. */
const TOUR_KEY = 'mayda-finanzas-guia';
const TOUR_VERSION = 1;
const TOUR = [
  { view: 'inicio', target: '.hero .big', title: 'Tu dinero de hoy', text: 'Aquí ves cuánto tienes ahora entre tus bancos y el efectivo. Abajo, cuánto te deben y cuánto ganaste en el mes.', sample: true },
  { view: 'inicio', target: '#askForm', title: 'Anota escribiendo', text: 'Escribe lo que pasó como lo dirías: “Gasté 50 en taxi” y toca Anotar. Si falta un dato, la app te lo pregunta en rojo. Nada se guarda hasta que tocas Guardar.' },
  { view: 'inicio', target: '#fab', title: 'O usa el botón +', text: 'Abre un formulario para elegir qué pasó, el monto y la cuenta. Pasar dinero de una cuenta a otra es una Transferencia: no cuenta como ganancia ni como gasto.' },
  { view: 'inicio', target: '.accs', title: 'Tus cuentas', text: 'El saldo de cada banco y del efectivo. Toca una cuenta para ver sus movimientos.' },
  { view: 'movimientos', target: '#tabs [data-go=movimientos]', title: 'Movimientos', text: 'Todo lo que entró, salió o se movió, por mes. Si anotaste algo mal, tócalo y elige Corregir: el historial no se pierde.' },
  { view: 'prestamos', target: '.pagehead .btns', title: 'Préstamos', text: 'Con Nuevo préstamo anotas a quién le prestas, el interés y hasta cuándo. Cuando te pagan, toca Registrar un pago: la app separa el interés de lo que todavía te deben y te avisa si un préstamo vence.' },
  { view: 'reportes', target: '.kpi', title: 'Reportes', text: 'La ganancia real del mes o del año, separada por negocio, y en qué se fue el dinero. Se puede guardar en PDF o para Excel.' },
  { view: 'mas', target: '[data-act=backup]', title: 'Guarda un respaldo', text: 'Tus datos están solo en este celular. Toca aquí para guardar un respaldo en el teléfono o en Drive; la app te avisa cuando toca. Aquí en Ajustes también pones tu PIN y vuelves a ver esta guía.' },
];
let tourStep = 0, tourFrom = 'inicio';
function tourSeen() { try { return +localStorage.getItem(TOUR_KEY) >= TOUR_VERSION; } catch (e) { return true; } }
function maybeTour() { if (!tourSeen()) showTour(); }
function showTour() {
  if ($('#sheet').classList.contains('open')) { sheetClose = null; closeSheet(); }
  tourFrom = UI.view; tourStep = 0;
  $('#tour').innerHTML = '<div class="thole" id="tHole"></div><div class="tip" id="tTip" role="dialog" aria-modal="true" aria-labelledby="tourT" aria-live="polite"></div>';
  $('#tour').classList.add('open'); document.body.style.overflow = 'hidden'; drawTour();
}
function drawTour() {
  const s = TOUR[tourStep], last = tourStep === TOUR.length - 1;
  if (UI.view !== s.view) setView(s.view);
  const tip = $('#tTip');
  tip.innerHTML = `<div class="thead"><span class="step">${tourStep + 1} de ${TOUR.length}</span>${last ? '' : '<button class="skip" data-tour="skip">Saltar guía</button>'}</div>
    <div class="tscroll"><h3 id="tourT">${esc(s.title)}</h3><p>${esc(s.text)}</p>
    ${s.sample && D.settings.sample ? '<div class="note">Ahora ves datos de ejemplo para que pruebes. <b>Se borran solos</b> al terminar la guía y luego pones cuánto tienes hoy.</div>' : ''}</div>
    <div class="tbtns">${tourStep ? '<button class="btn wide" data-tour="back">Atrás</button>' : ''}<button class="btn main wide" data-tour="${last ? 'done' : 'next'}">${last ? '¡Listo, empezar!' : 'Siguiente'}</button></div>`;
  tip.classList.remove('fade'); void tip.offsetWidth; tip.classList.add('fade');
  // lleva la parte explicada a la vista (las que están fijas en pantalla no necesitan moverse)
  const el = document.querySelector(s.target);
  if (el && getComputedStyle(el.closest('.fab,.tabs') || el).position !== 'fixed') {
    const r = el.getBoundingClientRect(); const room = innerHeight - tip.offsetHeight - 40;
    window.scrollTo(0, Math.max(0, scrollY + r.top - Math.max(70, Math.min(150, room - r.height))));
  }
  placeTour();
}
function placeTour() {
  const hole = $('#tHole'), tip = $('#tTip'); if (!hole || !tip) return;
  const el = document.querySelector(TOUR[tourStep].target);
  const W = innerWidth, H = innerHeight, pad = 6, gap = 14;
  if (!el) { hole.style.cssText = 'width:0;height:0;top:50%;left:50%'; tip.className = 'tip over'; tip.style.maxHeight = (H - 16) + 'px'; tip.style.left = (W - tip.offsetWidth) / 2 + 'px'; tip.style.top = (H - tip.offsetHeight) / 2 + 'px'; return; }
  const r = el.getBoundingClientRect();
  const top = Math.max(4, r.top - pad), bottom = Math.min(H - 4, r.bottom + pad), left = Math.max(4, r.left - pad), right = Math.min(W - 4, r.right + pad);
  Object.assign(hole.style, { top: top + 'px', left: left + 'px', width: right - left + 'px', height: bottom - top + 'px', borderRadius: el.matches('.fab') ? '24px' : '18px' });
  // el cuadro nunca sale de la pantalla: con letra grande o el celular en horizontal se achica
  // y su texto se desliza por dentro, pero "Siguiente" y "Saltar guía" siempre se ven
  tip.style.maxHeight = (H - 16) + 'px';
  const th = tip.offsetHeight, tw = tip.offsetWidth;
  const roomBelow = H - bottom - gap - 8, roomAbove = top - gap - 8;
  let y, side;
  if (th <= roomBelow) { y = bottom + gap; side = 'below'; }
  else if (th <= roomAbove) { y = top - gap - th; side = 'above'; }
  else { y = roomBelow >= roomAbove ? H - th - 8 : 8; side = 'over'; }
  const cx = (left + right) / 2; const tl = Math.max(12, Math.min(W - tw - 12, cx - tw / 2));
  tip.classList.remove('below', 'above', 'over'); tip.classList.add(side);
  tip.style.left = tl + 'px'; tip.style.top = Math.max(8, Math.min(H - th - 8, y)) + 'px';
  tip.style.setProperty('--ax', Math.max(22, Math.min(tw - 22, cx - tl)) + 'px');
}
function endTour(skipped) {
  try { localStorage.setItem(TOUR_KEY, String(TOUR_VERSION)); } catch (e) { }
  $('#tour').classList.remove('open'); $('#tour').innerHTML = ''; document.body.style.overflow = '';
  setView(tourFrom);
  if (D.settings.sample) { clearSample(); return; }
  if (skipped) toast('Puedes ver la guía cuando quieras en Ajustes.');
}
window.addEventListener('resize', () => { if ($('#tour').classList.contains('open')) placeTour(); });

/* ---------- pintar ---------- */
/* apariencia: claro (día), oscuro (noche) o automático por hora (oscuro desde "from" hasta "to").
   Se guarda aparte de los datos. shell.html hace la misma cuenta antes de dibujar, para que no parpadee. */
const THEME_KEY = 'mayda-finanzas-tema';
function themeCfg() { let t = {}; try { t = JSON.parse(localStorage.getItem(THEME_KEY) || '{}') || {}; } catch (e) { } return { mode: ['light', 'dark', 'auto'].includes(t.mode) ? t.mode : 'auto', from: /^\d\d:\d\d$/.test(t.from) ? t.from : '19:00', to: /^\d\d:\d\d$/.test(t.to) ? t.to : '07:00' }; }
function themeNow(t, d) {
  if (t.mode !== 'auto') return t.mode;
  const hm = x => +x.slice(0, 2) * 60 + +x.slice(3, 5), n = d.getHours() * 60 + d.getMinutes(), a = hm(t.from), b = hm(t.to);
  if (a === b) return 'light';
  return (a < b ? (n >= a && n < b) : (n >= a || n < b)) ? 'dark' : 'light';
}
function applyTheme() {
  const th = themeNow(themeCfg(), new Date());
  if (document.documentElement.getAttribute('data-theme') !== th) document.documentElement.setAttribute('data-theme', th);
  const mc = document.querySelector('meta[name=theme-color]'); if (mc) mc.setAttribute('content', th === 'dark' ? '#140b10' : '#ff4a1c');
}
const LOOKS = [['light', 'Claro (día)', 'Siempre con fondo claro'], ['dark', 'Oscuro (noche)', 'Siempre con fondo oscuro, descansa la vista'], ['auto', 'Automático por hora', 'Cambia solo según la hora del teléfono']];
function lookLabel() { const t = themeCfg(); return t.mode === 'auto' ? `Automático: oscuro de ${t.from} a ${t.to}` : LOOKS.find(x => x[0] === t.mode)[1]; }
function openLook(sel) {
  const t = themeCfg(); const m = sel || t.mode;
  openSheet(`<h2>Apariencia</h2><div class="looks" role="radiogroup" aria-label="Apariencia">${LOOKS.map(([k, l, d]) => `<button type="button" class="look ${m === k ? 'on' : ''}" role="radio" aria-checked="${m === k}" data-look="${k}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>
  <div id="lookHours" ${m === 'auto' ? '' : 'hidden'}><div class="two"><div class="field"><label for="lkFrom">Oscuro desde</label><input type="time" id="lkFrom" value="${t.from}"></div><div class="field"><label for="lkTo">Hasta</label><input type="time" id="lkTo" value="${t.to}"></div></div><div class="hint">Usa la hora del teléfono. Fuera de ese horario se ve claro.</div></div>
  <div class="sheetbtns"><button class="btn wide" data-act="cancel">Cancelar</button><button class="btn main wide" data-act="saveLook">Guardar</button></div>`);
}
function saveLook() {
  const on = $('.look.on'); const mode = on ? on.dataset.look : 'auto';
  const f = ($('#lkFrom') || {}).value, u = ($('#lkTo') || {}).value, ok = x => /^\d\d:\d\d/.test(x || '');
  const t = { mode, from: ok(f) ? f.slice(0, 5) : themeCfg().from, to: ok(u) ? u.slice(0, 5) : themeCfg().to };
  if (mode === 'auto' && t.from === t.to) { toast('Elige dos horas distintas.'); return; }
  try { localStorage.setItem(THEME_KEY, JSON.stringify(t)); } catch (e) { }
  applyTheme(); closeSheet(); render(); toast('Apariencia guardada.');
}
applyTheme(); setInterval(applyTheme, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) applyTheme(); });

/* ojo de privacidad: pone borrosos los montos de Inicio (como en las apps de los bancos).
   Se guarda aparte de los datos, así no cambia el formato ni viaja en el respaldo. */
const EYE_KEY = 'mayda-finanzas-ojo';
let hideMoney = false; try { hideMoney = localStorage.getItem(EYE_KEY) === '1'; } catch (e) { }
const EYE_ON = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.9 3.9M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.9 9.9 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>';
function toggleEye() { hideMoney = !hideMoney; try { localStorage.setItem(EYE_KEY, hideMoney ? '1' : '0'); } catch (e) { } render(); const b = $('.eye'); if (b) b.focus(); toast(hideMoney ? 'Montos ocultos. Toca el ojo para verlos.' : 'Montos a la vista.'); }
function render() {
  const v = UI.view;
  document.body.classList.toggle('hide-money', hideMoney);
  $('#fab').hidden = v === 'mas'; // en Ajustes el botón + tapaba las opciones
  $('#view').innerHTML = v === 'inicio' ? viewInicio() : v === 'movimientos' ? viewMovs() : v === 'prestamos' ? viewPrestamos() : v === 'reportes' ? viewReportes() : viewMas();
  $('#tabs').innerHTML = [['inicio', 'Inicio'], ['movimientos', 'Movimientos'], ['prestamos', 'Préstamos'], ['reportes', 'Reportes'], ['mas', 'Ajustes']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-go="${k}" aria-label="${l}">${ICON[k]}<span>${l}</span></button>`).join('');
}

/* ---------- eventos ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('button,[data-go],[data-ex]'); if (!t) return;
  const ds = t.dataset;
  if (ds.tour) { if (ds.tour === 'next') { tourStep++; drawTour(); } else if (ds.tour === 'back') { tourStep--; drawTour(); } else endTour(ds.tour === 'skip'); return; }
  if (e.target.closest('#scrim')) return;
  if (ds.go) { if ($('#sheet').classList.contains('open')) closeSheet(); setView(ds.go); return; }
  if (ds.ex) { if ($('#sheet').classList.contains('open')) { sheetClose = null; closeSheet(); } fromText(ds.ex); return; }
  if (ds.accgo) { UI.movAcc = ds.accgo; UI.month = todayStr().slice(0, 7); setView('movimientos'); return; }
  if (ds.mon) { UI.month = shiftPeriod(UI.month, +ds.mon); render(); return; }
  if (ds.monmode) { UI.month = ds.monmode === 'todo' ? 'todo' : todayStr().slice(0, 7); render(); return; }
  if (ds.macc !== undefined) { UI.movAcc = ds.macc; render(); return; }
  if (ds.mtype !== undefined) { UI.movType = ds.mtype; render(); return; }
  if (ds.rmode) { UI.repPeriod = ds.rmode === 'anio' ? todayStr().slice(0, 4) : todayStr().slice(0, 7); render(); return; }
  if (ds.rper) { UI.repPeriod = shiftPeriod(UI.repPeriod, +ds.rper); render(); return; }
  if (ds.mov) { openMov(ds.mov); return; }
  if (ds.loan) { openLoan(ds.loan); return; }
  if (ds.pay) { closeSheet(); openForm(newDraft('cobro', { loan: ds.pay }), { title: 'Registrar pago' }); return; }
  if (ds.loanedit) { closeSheet(); editLoan(ds.loanedit); return; }
  if (ds.new) { openForm(newDraft(ds.new), { title: ds.new === 'prestamo' ? 'Nuevo préstamo' : 'Registrar pago' }); return; }
  if (ds.fix) { fixMov(ds.fix); return; }
  if (ds.annul) { const id = ds.annul; sheetClose = null; closeSheet(); const ok = await ask('¿Anular este movimiento?', 'Deja de contar en tus saldos y reportes, pero queda guardado en el historial (lo ves con “Mostrar también los corregidos y anulados”).', 'Anular', true); if (ok) { C.annul(D, id); persist(); render(); toast('Movimiento anulado.'); } return; }
  if (ds.due && F) { F.m.due = C.addMonths(F.m.date || todayStr(), +ds.due); drawForm(); return; }
  if (ds.f && F) {
    const k = ds.f, v = ds.v; F.m[k] = v; F.guessed = F.guessed.filter(x => x !== k);
    if (k === 'type') { const keep = { amount: F.m.amount, date: F.m.date, note: F.m.note, prev: F.m.prev }; F.m = newDraft(v, keep); F.title = F.title === '¿Qué tipo de movimiento es?' ? 'Esto entendí' : F.title; }
    if (k === 'from' && F.m.type === 'transferencia' && F.m.to === v) F.m.to = '';
    if (k === 'act' && F.m.type === 'ingreso' && (actOf(v) || {}).kind === 'negocio' && !F.m.cat) F.m.cat = 'Ventas';
    drawForm(); return;
  }
  if (ds.edit) { openEditor(ds.edit, ds.id); return; }
  if (ds.e && E) { E.o[ds.e] = ds.v; drawEditor(); return; }
  if (ds.catdel) { delCat(ds.t, ds.catdel); return; }
  if (ds.every) { document.querySelectorAll('.look').forEach(b => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); return; }
  if (ds.look) { document.querySelectorAll('.look').forEach(b => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); $('#lookHours').hidden = ds.look !== 'auto'; return; }
  switch (ds.act) {
    case 'cancel': closeSheet(); break;
    case 'saveForm': saveForm(); break;
    case 'start': startFresh(); break;
    case 'backup': backup(); break;
    case 'restore': restore(); break;
    case 'csv': exportCsv(); break;
    case 'pdf': if (UI.view !== 'reportes') { setView('reportes'); toast('Elige el mes o el año y toca Guardar como PDF.'); } else printReport(); break;
    case 'pin': setupPin(); break;
    case 'pinNew': closeSheet(); pinNew(); break;
    case 'secret': openSecret(); break;
    case 'news': openNews(); break;
    case 'budgets': openBudgets(); break;
    case 'saveBudgets': saveBudgets(); break;
    case 'restoreNow': closeSheet(); restore(); break;
    case 'saveSecret': if (await saveSecret()) { closeSheet(); render(); toast('Pregunta secreta guardada.'); } break;
    case 'pinOff': D.settings.pinHash = null; D.settings.bioId = null; D.settings.secretQ = null; D.settings.secretHash = null; persist(); closeSheet(); render(); toast('PIN quitado.'); break;
    case 'bio': setupBio(); break;
    case 'accounts': openAccList(); break;
    case 'acts': openActList(); break;
    case 'cats': openCats(); break;
    case 'newAcc': openEditor('acc', ''); break;
    case 'newAct': openEditor('act', ''); break;
    case 'saveEd': saveEditor(); break;
    case 'hideEd': hideEditor(); break;
    case 'delEd': deleteEditor(); break;
    case 'addCat': addCat(ds.t); break;
    case 'saveAccounts': saveAccounts(); break;
    case 'settings': openSettings(); break;
    case 'saveSettings': { const p = parseNum($('#sPct').value), nm = cap($('#sName').value.trim().replace(/\s+/g, ' ')); if (!nm) { toast('Escribe tu nombre.'); $('#sName').focus(); break; } D.settings.name = nm; D.settings.diezmoOn = $('#sDiezmo').checked; if (!isNaN(p) && p >= 0 && p <= 100) D.settings.diezmoPct = p; persist(); closeSheet(); render(); toast('Ajustes guardados.'); break; }
    case 'help': openHelp(); break;
    case 'tour': showTour(); break;
    case 'eye': toggleEye(); break;
    case 'look': openLook(); break;
    case 'bkPhone': bkPhone(); break;
    case 'bkDrive': bkDrive(); break;
    case 'bkLater': sheetClose = null; closeSheet(); remindLater(); toast('Te lo recuerdo mañana.'); break;
    case 'bkEvery': sheetClose = null; closeSheet(); remindLater(); openEvery(); break;
    case 'every': openEvery(); break;
    case 'saveEvery': { const on = $('.look.on'); D.settings.backupEvery = on ? on.dataset.every : 'semanal'; persist(); closeSheet(); render(); toast(D.settings.backupEvery === 'nunca' ? 'Listo: no te lo recuerdo.' : `Listo: te lo recuerdo ${D.settings.backupEvery === 'diario' ? 'cada día' : 'cada semana'}.`); break; }
    case 'saveLook': saveLook(); break;
    case 'copyDl': { const ta = $('#dlText'); try { await navigator.clipboard.writeText(ta.value); toast('Copiado.'); } catch (er) { ta.select(); toast('Selecciona el texto y cópialo.'); } break; }
  }
});
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.in;
  if (k && F && (k === 'fx' || k === 'amount') && $('#fxHint')) { F.m[k] = e.target.value; const got = C.convert(D, { from: F.m.from, to: F.m.to, amount: parseNum(F.m.amount) || 0, fx: parseNum(F.m.fx) }); $('#fxHint').innerHTML = got ? `Llegan <b>${M(got, curOf(F.m.to))}</b> a ${esc(accName(F.m.to))}.` : 'La app calcula sola cuánto llega a la otra cuenta.'; }
  if (k && F) { F.m[k] = e.target.value; F.guessed = F.guessed.filter(x => x !== k); if (k === 'date' && F.m.type === 'prestamo' && !F.m.due) { } }
  if (e.target.id === 'movQ') { UI.movQ = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#movQ'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) { } }
});
document.addEventListener('change', e => {
  if (e.target.id === 'showVoid') { UI.showVoid = e.target.checked; render(); }
  if (e.target.id === 'sDiezmo') $('#sPctBox').hidden = !e.target.checked;
  if (e.target.id === 'sqSel') { const own = e.target.value === 'otra'; $('#sqOwn').hidden = !own; if (own) $('#sqOwn').focus(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.catnew) { e.preventDefault(); addCat(e.target.dataset.catnew); } });
document.addEventListener('submit', e => { if (e.target.id === 'askForm') { e.preventDefault(); fromText($('#askText').value); } });
document.addEventListener('keydown', e => {
  if (e.target.id === 'askText' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fromText(e.target.value); }
  if (e.key === 'Escape' && $('#tour').classList.contains('open')) { endTour(true); return; }
  if (e.key === 'Escape' && $('#sheet').classList.contains('open')) closeSheet();
});
$('#scrim').addEventListener('click', () => closeSheet());
$('#fab').addEventListener('click', () => openForm(newDraft('gasto'), { title: 'Nuevo movimiento' }));
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS.includes(h) && h !== UI.view) { UI.view = h; render(); } });
/* Bloqueo con PIN: al salir de la app más de 30 s, tras 3 min sin tocarla o al abrirla de nuevo.
   Recargar (deslizar hacia abajo) no bloquea si se usó hace menos de 3 min: el último toque se guarda en
   sessionStorage, que se borra cuando la app se cierra del todo. */
const IDLE_MS = 3 * 60000, AWAY_MS = 30000, ACT_KEY = 'mayda-finanzas-activo';
let hiddenAt = 0, lastTouch = Date.now();
const isLocked = () => $('#lock').classList.contains('open');
function touched() { if (isLocked()) return; const n = Date.now(); if (n - lastTouch < 3000) return; lastTouch = n; try { sessionStorage.setItem(ACT_KEY, String(n)); } catch (e) { } }
['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(ev => window.addEventListener(ev, touched, { passive: true, capture: true }));
function lockNow() { try { sessionStorage.removeItem(ACT_KEY); } catch (e) { } if (D.settings.pinHash && !isLocked()) showLock(); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (!isLocked()) { try { sessionStorage.setItem(ACT_KEY, String(Date.now())); } catch (e) { } } }
  else if (D.settings.pinHash && hiddenAt && Date.now() - hiddenAt > AWAY_MS) lockNow();
});
setInterval(() => { if (D.settings.pinHash && !isLocked() && !document.hidden && Date.now() - lastTouch > IDLE_MS) lockNow(); }, 15000);
function recentlyUsed() { try { const t = +sessionStorage.getItem(ACT_KEY); return t > 0 && Date.now() - t < IDLE_MS; } catch (e) { return false; } }

/* ---------- arranque ---------- */
const h0 = location.hash.slice(1); if (VIEWS.includes(h0)) UI.view = h0;
render();
if (D.settings.pinHash && !recentlyUsed()) showLock(); else afterOpen();
if (!canSave) toast('En esta vista previa los cambios no se guardan.');
if ('serviceWorker' in navigator && location.protocol === 'https:' && !inFrame) { try { navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { } }
window.__app = { get D() { return D; }, UI, render, setView, fromText, openForm, newDraft, closeSheet, openLoan, openMov, openHelp, openAccounts, setupPin, showLock, unlock, showTour, showWelcome };
}

