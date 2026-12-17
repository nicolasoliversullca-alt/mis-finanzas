const { chromium } = require('playwright');
const URL='http://localhost:8766/index.html', OUT='wel', R=[]; const ok=(n,c,x)=>R.push(`${c?'OK  ':'FALLA'} ${n}${x!==undefined?' -> '+JSON.stringify(x):''}`);
const pin = async (p,s) => { for (const k of s) { await p.click(`#lock [data-key="${k}"]`); } await p.waitForTimeout(400); };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const page=async(o={})=>{const c=await b.newContext(Object.assign({viewport:{width:390,height:780},deviceScaleFactor:2},o)); const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); return p;};
  let p=await page(); await p.goto(URL); await p.waitForTimeout(400);
  ok('persona nueva: sale la bienvenida', await p.isVisible('#wName')); ok('la guía espera', !(await p.isVisible('#tour.open')));
  await p.screenshot({path:`${OUT}/1-nombre.png`});
  await p.click('#wForm button'); ok('sin nombre avisa en rojo', (await p.textContent('#wErr')).includes('nombre'));
  await p.fill('#wName','  ana   maría '); await p.click('#wForm button'); await p.waitForTimeout(200);
  ok('pide PIN', (await p.textContent('#lock')).includes('Elige un PIN')); await p.screenshot({path:`${OUT}/2-pin.png`});
  await pin(p,'1234'); ok('pide repetir', (await p.textContent('#wpT')).includes('Repite'));
  await pin(p,'9999'); ok('si no coincide avisa', (await p.textContent('#wpErr')).includes('No coincidían'));
  await pin(p,'1234'); await pin(p,'1234');
  ok('pide pregunta secreta', await p.isVisible('#sqAns')); await p.screenshot({path:`${OUT}/2b-pregunta.png`}); await p.fill('#sqAns','Firulais'); await p.click('#sqForm button[type=submit]'); await p.waitForTimeout(300);
  ok('se cierra y sale la guía', !(await p.isVisible('#lock.open')) && await p.isVisible('#tour.open'));
  await p.click('[data-tour=skip]'); await p.waitForTimeout(300);
  const hi=await p.textContent('.hero .hi'); ok('saluda por el nombre (con mayúscula)', hi.includes('Hola, Ana María'), hi);
  ok('título Registro rápido', (await p.textContent('label[for=askText]'))==='Registro rápido');
  await p.screenshot({path:`${OUT}/3-inicio.png`});
  ok('no dice Mayda en ningún lado', !(await p.evaluate(()=>document.body.innerText)).includes('Mayda'));
  await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(400);
  ok('al reabrir pide PIN y saluda', (await p.textContent('#lock')).includes('Hola, Ana María'));
  await pin(p,'1234'); ok('con el PIN entra sin bienvenida ni guía', !(await p.isVisible('#lock.open')) && !(await p.isVisible('#tour.open')));
  // Ajustes: nombre vacío no se acepta
  await p.evaluate(()=>__app.setView('mas')); await p.click('[data-act=settings]'); await p.fill('#sName',''); await p.click('[data-act=saveSettings]');
  ok('Ajustes no deja nombre vacío', (await p.evaluate(()=>__app.D.settings.name))==='Ana María');
  await p.fill('#sName','Rosa'); await p.click('[data-act=saveSettings]'); await p.evaluate(()=>__app.setView('inicio'));
  ok('cambiar nombre en Ajustes', (await p.textContent('.hero .hi')).includes('Hola, Rosa'));
  // persona que ya usaba la app (datos v1 con PIN, sin nombre)
  const q=await page(); await q.goto(URL); await q.waitForTimeout(300);
  const salt='s1'; const h=await q.evaluate(async s=>{const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s+':4321'));return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');},salt);
  await q.evaluate(([h,salt])=>{ localStorage.setItem('mayda-finanzas-guia','1');localStorage.setItem('mayda-finanzas-novedades','999'); localStorage.setItem('mayda-finanzas-v1', JSON.stringify({v:1,accounts:[{id:'b1',name:'Banco 1',sub:'Ventas',color:'#ff4a1c',init:100}],movs:[],loans:[],settings:{diezmoPct:10,pinHash:h,salt,bioId:null,lastBackup:null,sample:false,created:1}})); },[h,salt]);
  await q.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await q.evaluate(()=>localStorage.setItem('test-cerrar','1')); await q.reload(); await q.waitForTimeout(400); ok('usuaria antigua: primero el PIN', await q.isVisible('#lkDots'));
  await pin(q,'4321'); ok('después pregunta el nombre', await q.isVisible('#wName'));
  await q.fill('#wName','Mayda'); await q.press('#wName','Enter'); await q.waitForTimeout(300);
  ok('no pide PIN otra vez y entra', !(await q.isVisible('#lock.open')) && (await q.textContent('.hero .hi')).includes('Hola, Mayda'));
  ok('sus datos siguen', (await q.evaluate(()=>__app.D.accounts[0].init))===100);
  // letra grande y horizontal
  for (const [n,vp,z] of [['horizontal',{width:568,height:320},1],['letra enorme',{width:200,height:400},1]]) {
    const r=await page({viewport:vp}); await r.goto(URL); await r.waitForTimeout(300);
    const vis=await r.evaluate(()=>{const L=document.getElementById('lock'); const bt=L.querySelector('button'); L.scrollTop=9999; const x=bt.getBoundingClientRect(); return x.bottom<=innerHeight+1 && x.top>=0;});
    ok(`${n}: el botón Continuar se alcanza`, vis); await r.screenshot({path:`${OUT}/4-${n.replace(' ','-')}.png`});
  }
  const d=await page({colorScheme:'dark'}); await d.goto(URL); await d.waitForTimeout(300); await d.screenshot({path:`${OUT}/5-oscuro.png`});
  ok('sin errores de JavaScript', !errs.length, errs);
  console.log(R.join('\n')); await b.close(); })();
