// Presupuestos, cuentas en dólares, transferencia con tipo de cambio y "Resumen del mes".
const { chromium } = require('playwright');
const R=[]; const ok=(n,c,x)=>R.push(`${c?'OK  ':'FALLA'} ${n}${x!==undefined?' -> '+JSON.stringify(x):''}`);
(async()=>{ const b=await chromium.launch(); const errs=[];
 const c=await b.newContext({viewport:{width:390,height:844}});
 await c.addInitScript(()=>{ if(localStorage.getItem('seeded'))return; localStorage.setItem('seeded','1'); localStorage.setItem('mayda-finanzas-guia','1'); localStorage.setItem('mayda-finanzas-novedades','999');
  const t=new Date(), ym=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0'), pm=new Date(t.getFullYear(),t.getMonth()-1,5), pym=pm.getFullYear()+'-'+String(pm.getMonth()+1).padStart(2,'0');
  localStorage.setItem('mayda-finanzas-v1',JSON.stringify({v:2,accounts:[{id:'b1',name:'Banco',sub:'',kind:'banco',color:'#ff4a1c',init:1000},{id:'u1',name:'Ahorro dólares',sub:'',kind:'banco',color:'#0f9d6b',init:50,cur:'USD'}],
   movs:[{id:'m1',type:'gasto',amount:85,from:'b1',to:'',act:'personal',cat:'Comida',date:ym+'-02',note:'',created:1},{id:'m2',type:'gasto',amount:40,from:'b1',to:'',act:'personal',cat:'Comida',date:pym+'-05',note:'',created:2},{id:'m3',type:'gasto',amount:10,from:'u1',to:'',act:'personal',cat:'Comida',date:ym+'-02',note:'',created:3}],
   loans:[],budgets:{Comida:100},settings:{name:'Ana',diezmoPct:10,lastBackup:Date.now(),backupEvery:'semanal',sample:false,created:1}})); });
 const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
 const home=await p.textContent('#view');
 ok('Inicio: total en Bs sin mezclar dólares', home.includes('Bs 875'), home.slice(0,200));
 ok('Inicio: línea aparte en dólares', home.includes('US$ 40 en'));
 ok('aviso de presupuesto al 85%', home.includes('presupuesto'));
 await p.evaluate(()=>__app.setView('reportes')); await p.waitForTimeout(200);
 const rep=await p.textContent('#view');
 ok('Reportes: Resumen del mes', rep.includes('Resumen del mes') && rep.includes('Bs 45 más'), rep.slice(0,400));
 ok('Reportes: presupuestos', rep.includes('Bs 85 de Bs 100') && rep.includes('Quedan Bs 15'));
 ok('Reportes: dólares aparte', rep.includes('En dólares salió') && rep.includes('US$ 10'));
 await p.screenshot({path:'gl/reportes-resumen.png',fullPage:true});
 // transferencia entre monedas
 await p.evaluate(()=>__app.openForm(Object.assign(__app.newDraft('transferencia'),{from:'b1',to:'u1',amount:'696'})));
 await p.waitForTimeout(200);
 ok('pide tipo de cambio', await p.isVisible('#fFx'));
 await p.click('[data-act=saveForm]').catch(()=>{}); await p.waitForTimeout(200);
 ok('sin tipo de cambio no guarda', await p.isVisible('#fFx') && await p.evaluate(()=>__app.D.movs.length)===3);
 await p.fill('#fFx','6,96'); await p.waitForTimeout(100);
 ok('calcula lo que llega mientras escribe', (await p.textContent('#fxHint')).includes('US$ 100'));
 await p.click('[data-act=saveForm]'); await p.waitForTimeout(300);
 const last=await p.evaluate(()=>__app.D.movs[__app.D.movs.length-1]);
 ok('guarda monto que llega', last.amountTo===100 && last.fx===6.96, last);
 const home2=await p.textContent('#view').catch(()=>'');
 await p.evaluate(()=>__app.setView('inicio')); await p.waitForTimeout(200);
 ok('Reportes: saldo en dólares con US$', await (async()=>{await p.evaluate(()=>__app.setView('reportes'));return (await p.textContent('#view')).includes('Ahorro dólaresUS$ 140')})());
 await p.evaluate(()=>__app.setView('inicio')); ok('saldo en dólares sube', (await p.textContent('#view')).includes('US$ 140'));
 // editar presupuestos
 await p.evaluate(()=>__app.setView('mas')); await p.click('[data-act=budgets]'); await p.waitForTimeout(150);
 await p.fill('[data-cat="Comida"]',''); await p.fill('[data-cat="Transporte"]','200'); await p.click('[data-act=saveBudgets]'); await p.waitForTimeout(150);
 ok('presupuestos se guardan', await p.evaluate(()=>JSON.stringify(__app.D.budgets))==='{"Transporte":200}');
 await p.evaluate(()=>{__app.closeSheet();__app.openForm(Object.assign(__app.newDraft('prestamo'),{from:'u1',amount:'50'}))}); await p.waitForTimeout(150);
 ok('préstamo: no ofrece la cuenta en dólares', !(await p.textContent('#sheet')).includes('Ahorro dólares'));
 ok('sin errores', !errs.length, errs); console.log(R.join('\n')); await b.close(); })();
