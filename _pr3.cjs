const fs = require('fs');
const src = fs.readFileSync('commun/dq.js', 'utf8');
let L = src.split('\n');
const videsAvant = L.filter(l => l === '').length;

// 1. Le bloc complet des promesses, du commentaire d'en-tête à la section RENDER.
const d = L.findIndex(l => l.startsWith('/* Promesses électorales'));
const f = L.findIndex((l, i) => i > d && l.startsWith('/* ---------------- RENDER'));
if (d < 0 || f < 0) { console.error('bloc introuvable'); process.exit(1); }
L.splice(d, f - d);
console.log(`bloc promesses : ${f - d} lignes`);

// 2. Les étiquettes, une par ligne. Plusieurs sont QUÉBÉCOISES (la CAQ, le PEQ,
//    Québec solidaire, Christine Fréchette), passées par l'Alberta sans relecture.
//    Aucune n'est portée par le gabarit : 0 élément les réclame.
const CLE = /^ *'(prom\.[a-z0-9.]+|arch\.prom\.[hp]|rm\.11\.[a-z0-9]+|h\.promesses|sujet\.promesses|fil\.promesses|regles\.5\.[hp])':/;
const n1 = L.length;
L = L.filter(l => !CLE.test(l));
console.log(`etiquettes seules : ${n1 - L.length} lignes`);

// 3. Les étiquettes groupées sur une ligne partagée (sans toucher à la ligne elle-même).
L = L.map(l => l.replace(/'(prom\.[a-z0-9.]+|rm\.11\.[a-z0-9]+)':"(?:[^"\\]|\\.)*", ?/g, ''));

let j = L.join('\n');
// 4. L'état, le chargeur, les appels, le routage, PAGE_META.
j = j.replace(/, promises = \[\]/, '')
     .replace(/\n *promises: \(v\) => \{ promises = v; \},/, '')
     .replace(/\n *renderPromises\(\);/g, '')
     .replace(/ promesses:'\/promesses',/, '')
     .replace(/ 'promesses':'promesses',/, '')
     .replace(/\n *promesses: \{ en:"[^"]*" \},/, '');

const videsApres = j.split('\n').filter(l => l === '').length;
const controles = [
  ['renderPromises parti', !/renderPromises/.test(j)],
  ['themeColor parti',     !/themeColor/.test(j)],
  ['etiquettes parties',   !/'(prom\.|rm\.11\.|arch\.prom|h\.promesses|fil\.promesses|sujet\.promesses)/.test(j)],
  ['routage parti',        !/promesses':'promesses'|promesses:'\/promesses'/.test(j)],
  ['CAQ / PEQ partis',     !/Fréchette|PEQ\b|Coalition avenir|Québec solidaire/.test(j)],
  ['lignes vides gardees', videsApres === videsAvant],
];
let ok = true;
for (const [q, r] of controles) { console.log(`  ${r ? '✓' : '✗'} ${q}`); if (!r) ok = false; }
console.log(`  lignes vides : ${videsAvant} -> ${videsApres}`);
if (!ok) { console.error('ECHEC — rien ecrit'); process.exit(1); }
fs.writeFileSync('commun/dq.js', j);
console.log(`dq.js : ${src.length - j.length} caracteres retires`);
