// Lector de frases: números con letras y cuenta de siempre por categoría (sin navegador).
const C = require(require('path').join(__dirname, '..', 'src', 'core.js'));
const R = []; const ok = (n, c, x) => R.push(`${c ? 'OK  ' : 'FALLA'} ${n}${x !== undefined ? ' -> ' + JSON.stringify(x) : ''}`);
const t = '2026-12-17', D = C.emptyData();
const P = s => C.parse(s, D, t);
ok('cincuenta y cinco', P('Gasté cincuenta y cinco en taxi').amount === 55);
ok('dos mil quinientos', P('Pagué dos mil quinientos de alquiler').amount === 2500);
ok('cinco (número chico)', P('Gasté cinco en pan').amount === 5);
ok('2 mil sigue igual', P('Pagué 2 mil de telas').amount === 2000);
const L = P('Le presté mil quinientos a Ana Torrez al cinco por ciento por dos meses');
ok('préstamo con letras', L.amount === 1500 && L.rate === 5 && L.due === '2027-02-17' && L.person === 'Ana Torrez', L);
ok('sin cuenta de siempre no adivina', P('Gasté 20 en taxi').from === '');
D.movs.push({ id: 'a', type: 'gasto', amount: 5, from: 'ep', cat: 'Transporte', date: t }, { id: 'b', type: 'gasto', amount: 5, from: 'ep', cat: 'Transporte', date: t });
const r = P('Gasté veinte en taxi');
ok('sugiere la cuenta de siempre (y la marca para revisar)', r.from === 'ep' && r.guessed.includes('from'), r);
ok('si dice la cuenta, usa esa', P('Gasté 20 en taxi del Banco 3').from === 'b3');
console.log(R.join('\n'));
