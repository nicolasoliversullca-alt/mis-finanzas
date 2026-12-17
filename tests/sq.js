const { chromium } = require('playwright');
const R=[]; const ok=(n,c,x)=>R.push(`${c?'OK  ':'FALLA'} ${n}${x!==undefined?' -> '+JSON.stringify(x):''}`);
const pin = async (p,s) => { for (const k of s) await p.click(`#lock [data-key="${k}"], #sheet [data-key="${k}"]`); await p.waitForTimeout(400); };
(async()=>{ const b=await chromium.launch(); const errs=[];
 const ctx=await b.newContext({viewport:{width:390,height:844}}); const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300);
 await p.fill('#wName','Ana'); await p.click('#wForm button'); await pin(p,'1234'); await pin(p,'1234');
 ok('pide pregunta secreta tras el PIN', await p.isVisible('#sqSel'));
 await p.click('#sqForm button[type=submit]'); ok('sin respuesta avisa', (await p.textContent('#sqErr')).length>0);
 await p.selectOption('#sqSel','otra'); ok('propia: aparece el campo', await p.isVisible('#sqOwn'));
 await p.fill('#sqOwn','¿Mi apodo?'); await p.fill('#sqAns','  José   Luis '); await p.click('#sqForm button[type=submit]'); await p.waitForTimeout(300);
 const st=await p.evaluate(()=>__app.D.settings); ok('guarda la pregunta y solo el hash', st.secretQ==='¿Mi apodo?' && /^[0-9a-f]{64}$/.test(st.secretHash) && !JSON.stringify(st).toLowerCase().includes('jose'));
 ok('sigue a la guía', await p.isVisible('#tour.open')); await p.click('[data-tour=skip]');
 // olvidó el PIN
 await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(400); ok('pantalla de PIN tiene "¿Olvidaste tu PIN?"', await p.isVisible('#forgot'));
 await p.click('#forgot'); ok('muestra la pregunta', (await p.textContent('#lock')).includes('¿Mi apodo?'));
 await p.screenshot({path:'gl/sq-olvido.png'});
 await p.fill('#fgAns','pedro'); await p.click('#fgForm button[type=submit]'); await p.waitForTimeout(200); ok('respuesta mala: avisa', (await p.textContent('#fgErr')).includes('no es la respuesta'));
 await p.fill('#fgAns','jose luis'); await p.click('#fgForm button[type=submit]'); await p.waitForTimeout(300);
 ok('respuesta sin acentos ni mayúsculas sirve', (await p.textContent('#lock')).includes('PIN nuevo'));
 await pin(p,'5678'); await pin(p,'5678'); ok('entra con PIN nuevo', !(await p.isVisible('#lock.open')));
 await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(400); await pin(p,'1234'); ok('el PIN viejo ya no sirve', (await p.textContent('#lkErr')).includes('incorrecto'));
 await pin(p,'5678'); ok('el PIN nuevo sí', !(await p.isVisible('#lock.open')));
 // 5 intentos malos -> esperar
 await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(400); await p.click('#forgot');
 for (let i=0;i<5;i++){ await p.fill('#fgAns','x'+i); await p.click('#fgForm button[type=submit]'); await p.waitForTimeout(120); }
 await p.fill('#fgAns','jose luis'); await p.click('#fgForm button[type=submit]'); await p.waitForTimeout(200);
 ok('tras 5 errores pide esperar', (await p.textContent('#fgErr')).includes('Espera'));
 await p.click('#wBack'); await pin(p,'5678');
 // Ajustes: cambiar PIN conserva la pregunta
 await p.evaluate(()=>__app.setView('mas')); ok('Ajustes: item Pregunta secreta', (await p.textContent('#view')).includes('Pregunta secreta'));
 await p.click('[data-act=pin]'); await p.click('[data-act=pinNew]'); await pin(p,'1111'); await pin(p,'1111'); await p.waitForTimeout(300);
 await p.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await p.evaluate(()=>localStorage.setItem('test-cerrar','1')); await p.reload(); await p.waitForTimeout(400); await p.click('#forgot'); await p.fill('#fgAns','José Luis'); await p.click('#fgForm button[type=submit]'); await p.waitForTimeout(300);
 ok('después de cambiar el PIN la pregunta sigue sirviendo', (await p.textContent('#lock')).includes('PIN nuevo'));
 await pin(p,'2222'); await pin(p,'2222');
 // quitar PIN borra pregunta
 await p.evaluate(()=>__app.setView('mas')); await p.click('[data-act=pin]'); await p.click('[data-act=pinOff]');
 ok('quitar PIN borra la pregunta', !(await p.evaluate(()=>__app.D.settings.secretHash)));
 // usuaria antigua con PIN sin pregunta: se le ofrece una vez
 const c2=await b.newContext({viewport:{width:390,height:844}}); const q=await c2.newPage(); q.on('pageerror',e=>errs.push(e.message)); await q.goto('http://localhost:8766/index.html'); await q.waitForTimeout(200);
 const h=await q.evaluate(async()=>{const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('s1:4321'));return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');});
 await q.evaluate(h=>{localStorage.setItem('mayda-finanzas-guia','1');localStorage.setItem('mayda-finanzas-novedades','999');localStorage.setItem('mayda-finanzas-v1',JSON.stringify({v:2,accounts:[{id:'b1',name:'Banco',sub:'',kind:'banco',color:'#ff4a1c',init:0}],movs:[],loans:[],settings:{name:'Mayda',pinHash:h,salt:'s1',diezmoPct:10,lastBackup:null,sample:false,created:1}}))},h);
 await q.context().addInitScript(()=>{ if (localStorage.getItem('test-cerrar')) { localStorage.removeItem('test-cerrar'); sessionStorage.clear(); } }); await q.evaluate(()=>localStorage.setItem('test-cerrar','1')); await q.reload(); await q.waitForTimeout(300); await q.click('#forgot'); ok('sin pregunta: lo explica', (await q.textContent('#lock')).includes('No elegiste una pregunta secreta'));
 await q.click('#wBack'); await pin(q,'4321'); await q.waitForTimeout(300);
 ok('al entrar se le ofrece la pregunta una vez', await q.isVisible('#sheet.open #sqSel'));
 await q.screenshot({path:'gl/sq-oferta.png'});
 await q.fill('#sqAns','Lima'); await q.click('[data-act=saveSecret]'); await q.waitForTimeout(300); ok('la guarda desde Ajustes', !!(await q.evaluate(()=>__app.D.settings.secretHash)));
 ok('sin errores', !errs.length, errs); console.log(R.join('\n')); await b.close(); })();
