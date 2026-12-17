const { chromium } = require('playwright');
const W = q => q.evaluate(() => { if (!document.querySelector('#wName')) return; const a = window.__app; a.D.settings.name = 'Prueba'; localStorage.setItem('mayda-finanzas-v1', JSON.stringify(a.D)); a.unlock(); a.render(); });
(async () => {
  const b = await chromium.launch();
  const sizes = [[320, 568, 'iPhone SE chico'], [260, 520, 'letra grande (zoom 150%)'], [220, 470, 'letra muy grande (zoom 175%)'], [740, 360, 'horizontal'], [568, 320, 'horizontal chico'], [390, 780, 'normal'], [200, 400, 'letra enorme (zoom 200%)']];
  for (const [w, h, name] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300); await W(p);
    const bad = [];
    for (let i = 1; i <= 8; i++) {
      await p.waitForTimeout(320);
      const f = await p.evaluate(() => { const t = document.querySelector('#tTip').getBoundingClientRect(); const btn = document.querySelector('#tTip [data-tour=next],#tTip [data-tour=done]').getBoundingClientRect(); const sk = document.querySelector('#tTip [data-tour=skip]'); const sr = sk && sk.getBoundingClientRect(); const inside = r => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; return { tipH: Math.round(t.height), scrH: innerHeight, nextOk: inside(btn), skipOk: !sr || inside(sr) }; });
      if (!f.nextOk || !f.skipOk) bad.push({ paso: i, ...f });
      if (!f.nextOk) { await p.screenshot({ path: `${process.argv[2]}/trabado-${w}x${h}.png` }); break; }
      await p.click('[data-tour=next],[data-tour=done]');
    }
    console.log(`${bad.length ? 'FALLA' : 'OK   '} ${name} ${w}x${h}`, bad.length ? JSON.stringify(bad[0]) : '', errs.length ? errs : '');
    await ctx.close();
  }
  await b.close();
})();
