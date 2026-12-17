const { chromium } = require('playwright');
const W = q => q.evaluate(() => { if (!document.querySelector('#wName')) return; const a = window.__app; a.D.settings.name = 'Prueba'; localStorage.setItem('mayda-finanzas-v1', JSON.stringify(a.D)); a.unlock(); a.render(); });
const OUT = process.argv[2]; const R = []; const ok = (n, c, x) => R.push(`${c ? 'OK  ' : 'FALLA'} ${n}${x !== undefined ? ' -> ' + JSON.stringify(x) : ''}`);
const URL = 'http://localhost:8766/index.html';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const page = async (scheme = 'light') => { const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, colorScheme: scheme }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
  const open = async p => (await p.isVisible('#tour.open'));
  // 1) persona nueva
  let p = await page(); await p.goto(URL); await p.waitForTimeout(400); await W(p);
  ok('persona nueva: aparece la guía', await open(p));
  const views = ['inicio','inicio','inicio','inicio','movimientos','prestamos','reportes','mas']; const bad = [];
  for (let i = 1; i <= 8; i++) { await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/paso${i}.png` });
    const info = await p.evaluate(i => { const h = document.querySelector('#tHole').getBoundingClientRect(), t = document.querySelector('#tTip').getBoundingClientRect(); const ax = parseFloat(getComputedStyle(document.querySelector('#tTip')).getPropertyValue('--ax')); const on = document.querySelector('#tabs .on').dataset.go; const visible = h.height > 10 && h.top >= 0 && h.bottom <= innerHeight; const overlap = !(t.bottom <= h.top + 1 || t.top >= h.bottom - 1); const arrowX = t.left + ax; const aims = arrowX >= h.left - 2 && arrowX <= h.right + 2; const inScreen = t.top >= 0 && t.bottom <= innerHeight && t.left >= 0 && t.right <= innerWidth; return { on, visible, overlap, aims, inScreen }; }, i);
    if (info.on !== views[i-1] || !info.visible || info.overlap || !info.aims || !info.inScreen) bad.push({ paso: i, ...info });
    if (i < 8) await p.click('[data-tour=next]'); }
  ok('cada paso: pestaña correcta, flecha apunta, cuadro no tapa y entra en pantalla', bad.length === 0, bad);
  ok('último paso no tiene "Saltar"', !(await p.isVisible('[data-tour=skip]')));
  await p.click('[data-tour=back]'); ok('botón Atrás funciona', /^7 de 8/.test(await p.textContent('.tip .step')));
  await p.click('[data-tour=next]'); await p.click('[data-tour=done]');
  ok('al terminar se cierra y vuelve a Inicio', !(await open(p)) && await p.evaluate(() => __app.UI.view) === 'inicio');
  await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(300); ok('no vuelve a salir al reabrir', !(await open(p)));
  await p.evaluate(() => __app.setView('mas')); await p.click('[data-act=tour]'); ok('Más → Ver la guía la abre otra vez', await open(p));
  await p.keyboard.press('Escape'); ok('Escape la cierra y vuelve a Más', !(await open(p)) && await p.evaluate(() => __app.UI.view) === 'mas');
  // 2) saltar
  p = await page(); await p.goto(URL); await p.waitForTimeout(300); await W(p); await p.click('[data-tour=skip]');
  ok('Saltar guía la cierra y avisa', !(await open(p)) && /ejemplos/.test(await p.textContent('#toast')));
  ok('al saltar se borran los ejemplos y pide los saldos de hoy', await p.evaluate(() => !__app.D.settings.sample && __app.D.movs.length === 0 && __app.D.settings.name === 'Prueba') && (await p.textContent('#sheet')).includes('¿Cuánto tienes hoy?'));
  await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(300); ok('después de saltar no vuelve a salir', !(await open(p)));
  // 3) quien ya tenía la app (datos guardados, versión vieja) con PIN
  p = await page(); await p.goto(URL); await p.waitForTimeout(300); await W(p);
  await p.evaluate(async () => { localStorage.clear(); const d = __app.D; d.settings.sample = false; d.settings.salt = 'x'; const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('x:1234')); d.settings.pinHash = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('mayda-finanzas-v1', JSON.stringify(d)); });
  await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(300);
  ok('usuaria antigua con PIN: primero el PIN, sin guía encima', await p.isVisible('#lock.open') && !(await open(p)));
  for (const k of '1234') await p.click(`#lock [data-key="${k}"]`); await p.waitForTimeout(300);
  ok('después del PIN aparece la guía', await open(p));
  ok('sus datos siguen intactos', await p.evaluate(() => __app.D.settings.sample === false && !!__app.D.settings.pinHash));
  await p.click('[data-tour=skip]');
  await p.screenshot({ path: `${OUT}/inicio-despues.png` });
  // oscuro y celular chico
  p = await page('dark'); await p.goto(URL); await p.waitForTimeout(300); await W(p); await p.click('[data-tour=next]'); await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/oscuro.png` });
  { const ctx = await b.newContext({ viewport: { width: 360, height: 640 } }); const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message)); await q.goto(URL); await q.waitForTimeout(300); await W(q);
    const bad2 = []; for (let i = 1; i <= 8; i++) { await q.waitForTimeout(350); if (i === 6) await q.screenshot({ path: `${OUT}/chico6.png` }); const f = await q.evaluate(() => { const h = document.querySelector('#tHole').getBoundingClientRect(), t = document.querySelector('#tTip').getBoundingClientRect(); return { ok: h.height > 10 && h.bottom <= innerHeight && t.top >= 0 && t.bottom <= innerHeight && (t.bottom <= h.top + 1 || t.top >= h.bottom - 1) }; }); if (!f.ok) bad2.push(i); if (i < 8) await q.click('[data-tour=next]'); }
    ok('celular chico (360x640): todos los pasos entran bien', bad2.length === 0, bad2); }
  ok('sin errores de JavaScript', errs.length === 0, errs);
  console.log(R.join('\n')); await b.close();
})();
