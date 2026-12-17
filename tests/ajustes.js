const { chromium } = require('playwright');
const W = q => q.evaluate(() => { if (!document.querySelector('#wName')) return; const a = window.__app; a.D.settings.name = 'Prueba'; localStorage.setItem('mayda-finanzas-v1', JSON.stringify(a.D)); a.unlock(); a.render(); });
const OUT = process.argv[2]; const R = []; const ok = (n, c, x) => R.push(`${c ? 'OK  ' : 'FALLA'} ${n}${x !== undefined ? ' -> ' + JSON.stringify(x) : ''}`);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/La_Paz' });
  await ctx.addInitScript(() => { localStorage.setItem('mayda-finanzas-guia','1');localStorage.setItem('mayda-finanzas-novedades','999'); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300); await W(p);
  const D = () => p.evaluate(() => JSON.parse(JSON.stringify(__app.D)));
  const go = v => p.evaluate(v => __app.setView(v), v);
  // empezar con mis datos
  await p.click('.sample button'); await p.click('[data-ans="1"]'); await p.click('[data-act=saveAccounts]');
  await go('mas'); await p.screenshot({ path: OUT + '/1-ajustes.png', fullPage: false });
  // nueva cuenta
  await p.click('[data-act=accounts]'); await p.screenshot({ path: OUT + '/2-cuentas.png' });
  await p.click('[data-act=newAcc]'); await p.fill('#edName', 'Tigo Money'); await p.fill('#edSub', 'Billetera'); await p.click('[data-e=kind][data-v=efectivo]');
  await p.click('[data-e=color][data-v="#15a3c7"]'); await p.fill('#edInit', '150'); await p.screenshot({ path: OUT + '/3-nueva.png' }); await p.click('[data-act=saveEd]');
  let d = await D(); const tigo = d.accounts.find(a => a.name === 'Tigo Money');
  ok('crear cuenta con nombre, tipo, color y saldo', tigo && tigo.kind === 'efectivo' && tigo.color === '#15a3c7' && tigo.init === 150 && tigo.sub === 'Billetera', tigo);
  ok('nombre escrito se conserva al tocar tipo/color (antes de guardar)', !!tigo);
  await p.click('[data-act=newAcc]'); await p.fill('#edName', 'tigo money'); await p.fill('#edSub', 'billetera'); await p.click('[data-act=saveEd]');
  ok('no deja repetir el nombre', (await D()).accounts.filter(a => /tigo/i.test(a.name)).length === 1 && /ese nombre/.test(await p.textContent('#toast')));
  await p.click('[data-act=cancel]').catch(() => {}); await p.evaluate(() => __app.closeSheet());
  await go('inicio'); ok('la cuenta nueva aparece en Inicio', (await p.textContent('.accs')).includes('Tigo Money'));
  ok('efectivo suma la cuenta nueva', (await p.textContent('.split')).includes('150'));
  // renombrar
  await go('mas'); await p.click('[data-act=accounts]'); await p.click(`[data-edit=acc][data-id="${tigo.id}"]`); await p.fill('#edName', 'Tigo'); await p.click('[data-act=saveEd]');
  ok('renombrar cuenta', (await D()).accounts.find(a => a.id === tigo.id).name === 'Tigo');
  // ocultar con saldo -> no deja
  await p.click(`[data-edit=acc][data-id="${tigo.id}"]`); ok('con saldo no muestra Ocultar', !(await p.isVisible('[data-act=hideEd]')));
  ok('sin movimientos muestra Eliminar', await p.isVisible('[data-act=delEd]'));
  await p.click('[data-act=delEd]'); await p.click('[data-ans="1"]');
  ok('eliminar cuenta sin movimientos', !(await D()).accounts.some(a => a.id === tigo.id));
  await p.evaluate(() => __app.closeSheet());
  // cuenta usada: ocultar con saldo 0
  await p.evaluate(() => __app.fromText('Gasté 0,01 en taxi en efectivo personal'));
  // categoría
  await p.click('[data-act=cancel]');
  await go('mas'); await p.click('[data-act=cats]'); await p.fill('#cat_gasto', 'mascotas'); await p.click('[data-act=addCat][data-t=gasto]');
  ok('agregar categoría (con mayúscula)', (await D()).cats.gasto.includes('Mascotas'));
  await p.fill('#cat_gasto', 'Mascotas'); await p.press('#cat_gasto', 'Enter'); ok('no repite categoría', (await D()).cats.gasto.filter(c => c === 'Mascotas').length === 1);
  await p.screenshot({ path: OUT + '/4-categorias.png' });
  await p.click('[data-catdel="Publicidad"]'); ok('quitar categoría', !(await D()).cats.gasto.includes('Publicidad'));
  await p.evaluate(() => __app.closeSheet());
  await p.click('#fab'); ok('categoría nueva aparece al anotar', await p.isVisible('[data-f=cat][data-v=Mascotas]')); ok('categoría quitada no aparece', !(await p.isVisible('[data-f=cat][data-v=Publicidad]')));
  await p.fill('#fAmount', '40'); await p.click('[data-f=from][data-v=ep]'); await p.click('[data-f=act][data-v=personal]'); await p.click('[data-f=cat][data-v=Mascotas]'); await p.click('[data-act=saveForm]');
  ok('gasto con categoría nueva guardado', (await D()).movs.some(m => m.cat === 'Mascotas' && m.amount === 40));
  // parte nueva
  await go('mas'); await p.click('[data-act=acts]'); await p.click('[data-act=newAct]'); await p.fill('#edName', 'Tienda de ropa'); await p.fill('#edSub', 'Ropa'); await p.click('[data-e=kind][data-v=negocio]'); await p.click('[data-act=saveEd]');
  d = await D(); const ropa = d.acts.find(a => a.name === 'Tienda de ropa'); ok('crear parte negocio', ropa && ropa.kind === 'negocio' && ropa.short === 'Ropa');
  await p.evaluate(() => __app.closeSheet());
  await p.evaluate(() => __app.fromText('Vendí 500 al Banco 1')); await p.click(`[data-f=act][data-v="${ropa.id}"]`); await p.click('[data-act=saveForm]');
  await go('inicio'); ok('parte nueva tiene su tarjeta en Inicio', (await p.textContent('.biz')).includes('Ropa'));
  await go('reportes'); ok('parte nueva aparece en Reportes', (await p.textContent('.wrap')).includes('Tienda de ropa: Bs 500'));
  ok('ganancia real incluye la parte nueva', (await p.textContent('.kpi .num')).includes('500'));
  // ocultar parte usada
  await go('mas'); await p.click('[data-act=acts]'); await p.click(`[data-edit=act][data-id="${ropa.id}"]`);
  ok('parte usada no se puede eliminar', !(await p.isVisible('[data-act=delEd]'))); await p.click('[data-act=hideEd]');
  await p.evaluate(() => __app.closeSheet()); await p.click('#fab'); ok('parte oculta no aparece al anotar', !(await p.isVisible(`[data-f=act][data-v="${ropa.id}"]`)));
  await p.evaluate(() => __app.closeSheet()); await go('reportes'); ok('parte oculta sigue en Reportes del mes (tiene movimientos)', (await p.textContent('.wrap')).includes('Tienda de ropa'));
  // diezmo
  await go('inicio'); ok('diezmo apagado: sin panel en Inicio', !(await p.textContent('#view')).includes('Diezmo de'));
  await go('mas'); await p.click('[data-act=settings]'); ok('% oculto si diezmo apagado', !(await p.isVisible('#sPct')));
  await p.check('#sDiezmo'); ok('al activar aparece el %', await p.isVisible('#sPct')); await p.fill('#sName', 'Ana'); await p.click('[data-act=saveSettings]');
  await go('inicio'); ok('diezmo activado: panel en Inicio', (await p.textContent('#view')).includes('Diezmo de')); ok('saluda por el nombre', (await p.textContent('.hero .hi')).includes('Hola, Ana'));
  await p.click('#fab'); ok('diezmo activado: aparece el tipo al anotar', await p.isVisible('[data-f=type][data-v=diezmo]')); await p.evaluate(() => __app.closeSheet());
  // empezar de cero conserva lo personalizado
  await go('mas'); await p.click('[data-act=start]'); await p.click('[data-ans="1"]'); await p.click('[data-act=saveAccounts]');
  d = await D(); ok('borrar todo conserva partes, categorías, diezmo y nombre', d.acts.some(a => a.name === 'Tienda de ropa') && d.cats.gasto.includes('Mascotas') && d.settings.diezmoOn && d.settings.name === 'Ana' && d.movs.length === 0);
  ok('sin errores de JavaScript', errs.length === 0, errs);
  console.log(R.join('\n')); await b.close();
})();
