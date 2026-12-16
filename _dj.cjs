const fs = require('fs');
let j = fs.readFileSync('commun/dq.js', 'utf8');
const n0 = j.length;
const verif = [];

// --- Les deux tables de routage ---
j = j.replace(" archives:'/archives', ancien:'/archives',", '');
j = j.replace(" 'archives':'archives', 'archives/':'ancien',", '');
verif.push(['VIEW_SLUGS archives', !/ archives:'\/archives'/.test(j)]);
verif.push(['SLUG_VIEWS archives', !/'archives':'archives'/.test(j)]);

// --- PAGE_META ---
j = j.replace(/\n *\/\/ Anciens ministres[^\n]*\n *ancien: *\{[^\n]*\n/, '\n');
j = j.replace(/\n *archives: *\{ en:"Legislative Assembly archives[^\n]*\n/, '\n');
verif.push(['PAGE_META ancien', !/^ *ancien: /m.test(j)]);
verif.push(['PAGE_META archives', !/Legislative Assembly archives/.test(j)]);

// --- L'aiguillage /archives/<n>/… (il n'y a plus de vue « ancien » à atteindre) ---
j = j.replace(/\n *if\(seg\.startsWith\('archives\/'\)\) return SLUG_VIEWS\['archives\/'\];/, '');
verif.push(["aiguillage archives/", !/startsWith\('archives\//.test(j)]);

// --- renderArchives() : la LISTE des législatures terminées. renderArchivesNote(), la bande
//     « vous êtes dans les archives » au-dessus des projets et des votes, RESTE : c'est le
//     mécanisme ?archives=<n>, qui servira à l'ouverture de la 52e. ---
const d = j.indexOf('function renderArchives(){');
if (d < 0) { console.error('renderArchives introuvable'); process.exit(1); }
let p = 0, f = -1;
for (let i = d; i < j.length; i++) {
  if (j[i] === '{') p++;
  else if (j[i] === '}') { p--; if (p === 0) { f = i; break; } }
}
// Le commentaire d'en-tête de la fonction part avec elle.
let deb = j.lastIndexOf('\n//', d);
const entre = j.slice(deb, d);
if (!/^[\n\/ ].*$/s.test(entre) || entre.length > 400) deb = d - 1;
j = j.slice(0, deb) + j.slice(f + 1);
j = j.replace(/\n *renderArchives\(\);/, '');
verif.push(['renderArchives', !/renderArchives\(/.test(j)]);

// --- L'étiquette du menu, dans les deux langues ---
j = j.replace(/'nav\.archives':"[^"]*",/g, '');
verif.push(['nav.archives', !/nav\.archives/.test(j)]);

let ok = true;
for (const [q, r] of verif) { console.log(`  ${r ? '✓' : '✗'} ${q}`); if (!r) ok = false; }
if (!ok) { console.error('AU MOINS UN RETRAIT A ECHOUE — rien ecrit'); process.exit(1); }
fs.writeFileSync('commun/dq.js', j);
console.log(`dq.js : ${n0 - j.length} caracteres retires`);
