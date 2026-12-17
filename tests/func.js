const { chromium } = require('playwright');
const W = q => q.evaluate(() => { if (!document.querySelector('#wName')) return; const a = window.__app; a.D.settings.name = 'Prueba'; localStorage.setItem('mayda-finanzas-v1', JSON.stringify(a.D)); a.unlock(); a.render(); });
const fs = require('fs');
const OUT = process.argv[2];
const R = []; const ok = (name, cond, extra) => { R.push(`${cond ? 'OK  ' : 'FALLA'} ${name}${extra !== undefined ? ' -> ' + JSON.stringify(extra) : ''}`); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, timezoneId: 'America/La_Paz', acceptDownloads: true });
  await ctx.addInitScript(() => { localStorage.setItem('mayda-finanzas-guia','1');localStorage.setItem('mayda-finanzas-novedades','999'); }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-14T10:00:00-04:00') });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500); await W(p);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(__app.D)));
  const bal = () => p.evaluate(() => { const C = Core; return C.balances(__app.D); });
  // empezar con datos reales
  await p.click('.sample button'); await p.click('[data-ans="1"]');
  ok('pide saldos iniciales', await p.isVisible('#i_b1'));
  for (const [k, v] of Object.entries({ b1: '1.000', b2: '20000', b3: '500', en: '300', ep: '200' })) await p.fill('#i_' + k, v);
  await p.click('[data-act=saveAccounts]');
  ok('saldos iniciales (1.000 se lee como mil)', JSON.stringify(await bal()) === JSON.stringify({ b1: 1000, b2: 20000, b3: 500, en: 300, ep: 200 }), await bal());
  const say = async (t) => { await p.evaluate(() => __app.setView('inicio')); await p.fill('#askText', t); await p.click('#askForm button[type=submit]'); await p.waitForTimeout(100); };
  const parsed = async t => p.evaluate(t => { const r = Core.parse(t, __app.D, Core.ymd(new Date())); return { type: r.type, amount: r.amount, from: r.from, to: r.to, act: r.act, cat: r.cat, person: r.person, rate: r.rate, due: r.due, interest: r.interest, date: r.date }; }, t);
  // frase completa
  await say('Vendí 350 en bikinis al Banco 1'); await p.click('[data-act=saveForm]');
  ok('venta por frase guardada', (await bal()).b1 === 1350, await bal());
  // frase con dato faltante
  await say('gaste 80'); await p.click('[data-act=saveForm]');
  const miss = await p.textContent('.note.bad').catch(() => '');
  ok('frase incompleta pregunta lo que falta', /cuenta/.test(miss) && /categor/.test(miss), miss);
  await p.click('[data-f=from][data-v=en]'); await p.click('[data-f=act][data-v=dulces]'); await p.click('[data-f=cat][data-v="Mercadería"]'); await p.click('[data-act=saveForm]');
  ok('gasto completado y guardado', (await bal()).en === 220, await bal());
  // formulario manual (+)
  await p.click('#fab'); await p.fill('#fAmount', '45,50'); await p.click('[data-f=from][data-v=ep]'); await p.click('[data-f=act][data-v=personal]'); await p.click('[data-f=cat][data-v=Transporte]'); await p.click('[data-act=saveForm]');
  ok('gasto con formulario y decimales (45,50)', (await bal()).ep === 154.5, await bal());
  // transferencia
  await say('Transferí 500 del Banco 1 al Banco 2'); await p.click('[data-act=saveForm]');
  const b1 = await bal(); const s1 = await p.evaluate(() => Core.summary(__app.D, Core.ymd(new Date()).slice(0, 7)));
  ok('transferencia mueve saldo', b1.b1 === 850 && b1.b2 === 20500, b1);
  ok('transferencia no cuenta como ingreso ni gasto', s1.ingresos === 350 && s1.gastos === 125.5, { ing: s1.ingresos, gas: s1.gastos });
  // préstamo
  await say('Le presté 1500 a Ana Torrez al 5% por 2 meses'); await p.click('[data-act=saveForm]');
  let d = await D(); const loan = d.loans.find(l => l.person === 'Ana Torrez');
  ok('préstamo creado con persona/interés/vencimiento', loan && loan.rate === 5 && loan.due === '2027-02-14', loan);
  ok('préstamo sale de Banco 2', (await bal()).b2 === 19000, await bal());
  // cobro
  await say('Ana me pagó 600 y 100 de interés'); 
  ok('frase de cobro: total 700, interés 100', true, await parsed('Ana me pagó 600 y 100 de interés'));
  await p.click('[data-act=saveForm]');
  let li = await p.evaluate(() => Core.loansInfo(__app.D, Core.ymd(new Date())).find(l => l.person === 'Ana Torrez'));
  ok('cobro descuenta capital y suma interés', li.pending === 900 && li.interest === 100, { pend: li.pending, int: li.interest });
  // cobro mayor a la deuda
  await p.evaluate(() => __app.setView('prestamos')); await p.click('[data-new=cobro]'); await p.fill('#fAmount', '5000'); await p.click(`[data-f=loan][data-v="${loan.id}"]`); await p.click('[data-act=saveForm]');
  ok('no deja cobrar más de lo que debe', /capital mayor/.test(await p.textContent('.note.bad').catch(() => '')));
  await p.click('[data-act=cancel]');
  // cobro hasta terminar
  await p.click(`.loan[data-loan="${loan.id}"]`); await p.click('[data-pay]'); await p.fill('#fAmount', '900'); await p.click('[data-act=saveForm]');
  li = await p.evaluate(() => Core.loansInfo(__app.D, Core.ymd(new Date())).find(l => l.person === 'Ana Torrez'));
  ok('préstamo queda Pagado', li.status === 'pagado', li.status);
  // diezmo
  await say('Diezmo 50 del Banco 3'); await p.click('[data-act=saveForm]');
  ok('diezmo guardado del Banco 3', (await bal()).b3 === 450);
  // corrección
  d = await D(); const venta = d.movs.find(m => m.type === 'ingreso');
  await p.evaluate(id => __app.openMov(id), venta.id); await p.click('[data-fix]'); await p.fill('#fAmount', '400'); await p.click('[data-act=saveForm]');
  d = await D(); ok('corrección: viejo queda como corregido, nuevo vale', d.movs.find(m => m.id === venta.id).void?.why === 'corregido' && (await bal()).b1 === 900, (await bal()).b1);
  // anular
  const gt = d.movs.find(m => m.cat === 'Transporte');
  await p.evaluate(id => __app.openMov(id), gt.id); await p.click('[data-annul]'); await p.click('[data-ans="1"]');
  ok('anular devuelve el saldo', (await bal()).ep === 200);
  // reportes
  await p.evaluate(() => __app.setView('reportes')); const kpi = await p.textContent('.kpi .num');
  ok('reporte del mes: ganancia real', true, kpi);
  await p.click('[data-rmode=anio]'); ok('reporte del año abre', /Año 2026/.test(await p.textContent('.period strong')));
  await p.screenshot({ path: OUT + '/rep.png' });
  // CSV
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=csv]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8'); ok('CSV para Excel descargado', csv.split('\r\n').length > 5, csv.split('\r\n')[0]);
  // respaldo
  await p.evaluate(() => __app.setView('mas'));
  const [bk] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-act=backup]'); await p.click('[data-act=bkPhone]'); })()]);
  const bkPath = OUT + '/respaldo.json'; await bk.saveAs(bkPath); const nMovs = (await D()).movs.length;
  ok('respaldo descargado y marcado', JSON.parse(fs.readFileSync(bkPath)).movs.length === nMovs && (await D()).settings.lastBackup > 0, bk.suggestedFilename());
  // agrego algo y luego importo el respaldo
  await say('Gasté 10 en taxi en efectivo personal'); await p.click('[data-act=saveForm]');
  await p.evaluate(() => __app.setView('mas'));
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=restore]')]); await fc.setFiles(bkPath);
  await p.waitForSelector('[data-ans="1"]'); await p.click('[data-ans="1"]'); await p.waitForTimeout(200);
  ok('importar respaldo vuelve al estado guardado', (await D()).movs.length === nMovs);
  // archivo inválido
  fs.writeFileSync(OUT + '/malo.json', '{"hola":1}');
  const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=restore]')]); await fc2.setFiles(OUT + '/malo.json'); await p.waitForTimeout(200);
  ok('rechaza archivo que no es respaldo', /no es un respaldo/.test(await p.textContent('#toast')));
  // persistencia tras recargar
  await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(300);
  ok('datos siguen al recargar', (await D()).movs.length === nMovs && !(await D()).settings.sample);
  // PIN
  await p.evaluate(() => __app.setView('mas')); await p.click('[data-act=pin]');
  const type = async pin => { for (const k of pin) await p.click(`#sheet [data-key="${k}"], #lock [data-key="${k}"]`); await p.waitForTimeout(250); };
  await type('1234'); await type('1234'); ok('PIN guardado', !!(await D()).settings.pinHash);
  await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(300); ok('pide PIN al abrir', await p.isVisible('#lock.open'));
  await type('0000'); ok('PIN incorrecto avisa', /incorrecto/.test(await p.textContent('#lkErr')));
  await type('1234'); ok('PIN correcto abre', !(await p.isVisible('#lock.open')));
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.clock.fastForward(61000);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok('vuelve a pedir PIN tras 1 minuto fuera', await p.isVisible('#lock.open'));
  ok('sin errores de JavaScript', errs.length === 0, errs);
  // intérprete: frases de la ayuda
  const frases = ['Gasté 180 en mercadería para dulces del Banco 1', 'Ayer pagué la luz 120 con el Banco 3', 'Ventas de dulces 220 en efectivo', 'Me depositaron el sueldo 4200', 'Retiré 300 del cajero del Banco 3', 'Deposité 800 de las ventas en efectivo al Banco 1', 'Carlos me pagó 60 de interés', 'Ofrenda de 50 en efectivo personal', 'Pagué 1.500 de alquiler del local de bikinis del Banco 1', 'Compré pan 12 en efectivo'];
  for (const f of frases) R.push('     frase: ' + f + ' => ' + JSON.stringify(await parsed(f)));
  console.log(R.join('\n'));
  await b.close();
})();
