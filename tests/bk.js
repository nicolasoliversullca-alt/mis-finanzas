const { chromium } = require('playwright');
const R=[]; const ok=(n,c,x)=>R.push(`${c?'OK  ':'FALLA'} ${n}${x!==undefined?' -> '+JSON.stringify(x):''}`);
const DAY=864e5, NOW=new Date('2026-12-16T10:00:00').getTime();
(async()=>{ const b=await chromium.launch(); const errs=[];
 // datos reales (no de ejemplo) con nombre
 const seed = (last, every, share) => async c => { await c.addInitScript(([last,every,share])=>{
   if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded','1'); localStorage.setItem('mayda-finanzas-guia','1');localStorage.setItem('mayda-finanzas-novedades','999');
     localStorage.setItem('mayda-finanzas-v1', JSON.stringify({v:2,accounts:[{id:'b1',name:'Banco',sub:'',kind:'banco',color:'#ff4a1c',init:100}],acts:[{id:'personal',name:'Personal',short:'Personal',kind:'personal',color:'#4f46e5'}],cats:{gasto:['Comida'],ingreso:['Sueldo']},movs:[{id:'m1',type:'gasto',amount:10,from:'b1',to:'',act:'personal',cat:'Comida',date:'2026-12-10',note:'',created:1}],loans:[],settings:{name:'Ana',diezmoOn:false,diezmoPct:10,pinHash:null,salt:null,bioId:null,lastBackup:last,backupEvery:every,sample:false,created:1}})); }
   window.__shared = null;
   if (share==='si') { navigator.canShare = o => true; navigator.share = async o => { window.__shared = o.files[0].name; }; }
   else if (share==='cancela') { navigator.canShare = o => true; navigator.share = async o => { const e=new Error('x'); e.name='AbortError'; throw e; }; }
   else { navigator.canShare = undefined; navigator.share = undefined; }
 },[last,every,share]); };
 const page=async(last,every,share='si')=>{ const c=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true}); await seed(last,every,share)(c); const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.clock.install({time:new Date(NOW)}); await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400); return p; };
 const sheet = p => p.evaluate(()=>document.querySelector('#sheet.open') ? document.querySelector('#sheet').innerText : '');
 let p=await page(null,'semanal');
 ok('nunca guardó: aparece el aviso al abrir', (await sheet(p)).includes('Hora de guardar tu respaldo'));
 await p.screenshot({path:'gl/bk-aviso.png'});
 await p.click('[data-act=bkDrive]'); await p.waitForTimeout(200);
 ok('Drive: abre el menú de compartir con el archivo', (await p.evaluate(()=>window.__shared))==='respaldo-mis-finanzas-2026-12-16.json');
 ok('anota la fecha del respaldo', !!(await p.evaluate(()=>__app.D.settings.lastBackup)));
 await p.reload(); await p.waitForTimeout(300); ok('al reabrir ya no avisa', !(await sheet(p)));
 ok('Inicio ya no muestra la alerta de respaldo', !(await p.textContent('#view')).includes('respaldo'));
 // semanal hace 3 días: no; hace 8 días: sí
 p=await page(NOW-3*DAY,'semanal'); ok('semanal, hace 3 días: no avisa', !(await sheet(p)));
 p=await page(NOW-8*DAY,'semanal'); ok('semanal, hace 8 días: avisa', (await sheet(p)).includes('Hora de guardar'));
 await p.click('[data-act=bkLater]'); await p.reload(); await p.waitForTimeout(300); ok('Más tarde: no vuelve a salir hoy', !(await sheet(p)));
 await p.clock.runFor(DAY); await p.reload(); await p.waitForTimeout(300); ok('Más tarde: vuelve al día siguiente', (await sheet(p)).includes('Hora de guardar'));
 // diario
 p=await page(NOW-26*36e5,'diario'); ok('diario, hace 26 h: avisa', (await sheet(p)).includes('Hora de guardar'));
 p=await page(null,'nunca'); ok('nunca: no avisa', !(await sheet(p)));
 // cancelar el menú de compartir
 p=await page(null,'semanal','cancela'); await p.click('[data-act=bkDrive]'); await p.waitForTimeout(200);
 ok('si cancela el menú, no anota respaldo', !(await p.evaluate(()=>__app.D.settings.lastBackup)));
 // celular sin menú de compartir: descarga y explica
 p=await page(null,'semanal','no'); const [dl]=await Promise.all([p.waitForEvent('download'), p.click('[data-act=bkDrive]')]);
 ok('sin menú: descarga el archivo', dl.suggestedFilename()==='respaldo-mis-finanzas-2026-12-16.json');
 await p.waitForTimeout(300); ok('y explica cómo subirlo a Drive', (await sheet(p)).includes('Súbelo a Drive'));
 const txt = JSON.parse(require('fs').readFileSync(await dl.path(),'utf8')); ok('el archivo tiene los datos', txt.movs.length===1 && txt.settings.name==='Ana');
 // Guardar en el teléfono desde Ajustes
 p=await page(NOW-1*DAY,'semanal'); await p.evaluate(()=>__app.setView('mas'));
 ok('Ajustes muestra Recordatorio: Cada semana', (await p.textContent('#view')).includes('Recordatorio de respaldo'));
 await p.click('[data-act=backup]'); await p.waitForTimeout(200); ok('hoja con las dos opciones', (await sheet(p)).includes('Guardar en el teléfono') && (await sheet(p)).includes('Guardar en Drive'));
 await p.screenshot({path:'gl/bk-hoja.png'});
 const [d2]=await Promise.all([p.waitForEvent('download'), p.click('[data-act=bkPhone]')]); ok('teléfono: descarga', d2.suggestedFilename().endsWith('.json'));
 // cambiar frecuencia
 await p.click('[data-act=every]'); await p.click('[data-every=diario]'); await p.click('[data-act=saveEvery]');
 ok('cambia a cada día', (await p.evaluate(()=>__app.D.settings.backupEvery))==='diario' && (await p.textContent('#view')).includes('Cada día'));
 // datos de ejemplo: no avisa
 const c=await b.newContext({viewport:{width:390,height:844}}); const q=await c.newPage(); await q.goto('http://localhost:8766/index.html'); await q.waitForTimeout(300);
 await q.evaluate(()=>{__app.D.settings.name='X';localStorage.setItem('mayda-finanzas-guia','1');localStorage.setItem('mayda-finanzas-novedades','999');__app.unlock()}); ok('datos de ejemplo: no avisa', !(await sheet(q)));
 ok('sin errores', !errs.length, errs); console.log(R.join('\n')); await b.close(); })();
