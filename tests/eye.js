const { chromium } = require('playwright');
const W = q => q.evaluate(() => { if (!document.querySelector('#wName')) return; const a = window.__app; a.D.settings.name = 'Prueba'; localStorage.setItem('mayda-finanzas-v1', JSON.stringify(a.D)); a.unlock(); a.render(); });
const R=[]; const ok=(n,c,x)=>R.push(`${c?'OK  ':'FALLA'} ${n}${x!==undefined?' -> '+JSON.stringify(x):''}`);
(async()=>{ const b=await chromium.launch(); const errs=[];
 for (const [n,vp,sc] of [['normal',{width:390,height:780},'light'],['chico',{width:320,height:640},'light'],['oscuro',{width:390,height:780},'dark']]) {
  const c=await b.newContext({viewport:vp,deviceScaleFactor:2,colorScheme:sc}); await c.addInitScript(()=> { localStorage.setItem('mayda-finanzas-guia','1');localStorage.setItem('mayda-finanzas-novedades','999'); });
  const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300); await W(p);
  const fits=await p.evaluate(()=>{const e=document.querySelector('.eye').getBoundingClientRect(),h=document.querySelector('.hero').getBoundingClientRect();return e.right<=h.right-8 && document.documentElement.scrollWidth<=innerWidth;});
  ok(`${n}: el ojo entra en pantalla`, fits);
  if (n==='normal') await p.screenshot({path:'wel/eye-1.png',clip:{x:0,y:0,width:390,height:560}});
  await p.click('.eye'); await p.waitForTimeout(200);
  const f=await p.evaluate(()=>getComputedStyle(document.querySelector('.hero .big')).filter);
  ok(`${n}: borroso al tocar`, f.includes('blur'), f);
  await p.screenshot({path:`wel/eye-2-${n}.png`,clip:{x:0,y:0,width:vp.width,height:560}});
  await p.reload(); await p.waitForTimeout(300);
  ok(`${n}: sigue borroso al reabrir`, await p.evaluate(()=>document.body.classList.contains('hide-money')));
  await p.click('.eye'); ok(`${n}: se ve otra vez`, !(await p.evaluate(()=>document.body.classList.contains('hide-money'))));
 }
 ok('sin errores', !errs.length, errs); console.log(R.join('\n')); await b.close(); })();
