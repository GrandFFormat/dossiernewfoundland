// Les 40 député·e·s de la Chambre d'assemblée de Terre-Neuve-et-Labrador.
//
// Source : /js/members-index.js, le tableau que /Members/members.aspx affiche. La page elle-même
// arrive VIDE : son <table id="table"> est rempli par ce fichier. On lit le tableau JS SANS
// l'exécuter — une regex, jamais un eval : du code d'un site tiers ne tourne pas chez nous.
//
// Deux pièges de cette source, vérifiés le 16 déc. 2026 :
//   1. Les apostrophes sont échappées à la JavaScript : « O\'Driscoll », « L\'Anse aux Meadows ».
//      Sans les déséchapper, les noms en O' et les districts de la côte sont faux.
//   2. Les noms s'écrivent « Nom, Prénom ». La jonction passe par cleNom() : premier prénom +
//      dernier mot du nom, sans titres ni initiales.
//
// ⚠ Contrôle de l'étape 4 INCOMPLET : la Chambre ne publie nulle part sur son site le nombre de
// sièges. On compare donc le nombre de membres au nombre de districts DISTINCTS du même fichier,
// ce qui n'est pas une source indépendante. L'écart est écrit dans le fichier, pas caché.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { lire, texte, absolue, nomCourant, cleNom, PARTIS } from './nl-commun.js';

const SOURCE = '/js/members-index.js';
const SORTIE = 'data/deputes.json';
const CONTACTS = 'data/deputes-contacts.json';

/** Les apostrophes et antislashs que le fichier JS échappe. */
const desechapper = (s) => String(s ?? '').replace(/\\(['"\\])/g, '$1');

/** Le tableau `members` du fichier, lu à la regex. Jamais exécuté. */
function lireMembres(js) {
  const blocs = [...js.matchAll(
    /\{\s*name:\s*'((?:[^'\\]|\\.)*)',\s*district:\s*'((?:[^'\\]|\\.)*)',\s*party:\s*'((?:[^'\\]|\\.)*)',\s*phone:\s*'((?:[^'\\]|\\.)*)',\s*email:\s*'((?:[^'\\]|\\.)*)'\s*\}/g)];
  return blocs.map(([, nom, district, parti, tel, courriel]) => {
    const nomHtml = desechapper(nom);
    return {
      officiel: texte(nomHtml),
      fiche: absolue((nomHtml.match(/href="([^"]+)"/i) || [])[1] || null),
      district: desechapper(texte(district)),
      partiBrut: desechapper(texte(parti)),
      telephone: texte(desechapper(tel)) || null,
      courriel: texte(desechapper(courriel)) || null,   // casse gardée telle que la source l'écrit
    };
  });
}

async function main() {
  const js = await lire(SOURCE);
  if (/Error Page/i.test(js) || !/var\s+members\s*=\s*\[/.test(js)) {
    throw new Error(`${SOURCE} : ce n'est pas le fichier des membres — la page a changé de forme`);
  }
  const bruts = lireMembres(js);
  if (!bruts.length) throw new Error(`${SOURCE} : aucun membre lu — la forme du tableau a changé`);

  const deputes = [];
  const inconnus = new Set();
  for (const m of bruts) {
    const parti = PARTIS[m.partiBrut];
    if (!parti) { inconnus.add(m.partiBrut); continue; }
    deputes.push({
      name: nomCourant(m.officiel),
      officiel: m.officiel,
      cle: cleNom(m.officiel),
      riding: m.district,
      ridingEn: m.district,          // T.-N.-L. ne publie pas de nom de district en français
      region: null,
      party: parti.code,
      partyFull: parti.fr,           // traduction non officielle
      partyFullEn: parti.en,
      fiche: m.fiche,
      ficheFr: m.fiche,
      photo: null,                   // la Chambre ne publie pas de photo réutilisable
      courriel: m.courriel,
      telephone: m.telephone,
      postes: [],                    // les postes viennent du cabinet, pas d'ici
    });
  }
  if (inconnus.size) {
    throw new Error(`parti inconnu dans members-index.js : ${[...inconnus].join(', ')} — ` +
      `ajoute-le à PARTIS dans nl-commun.js plutôt que d'étiqueter au hasard`);
  }

  // --- Les contrôles -------------------------------------------------------------------------
  const districts = new Set(deputes.map((d) => d.riding));
  const cles = deputes.map((d) => d.cle);
  const clesDoubles = [...new Set(cles.filter((c, i) => cles.indexOf(c) !== i))];
  const parParti = {};
  for (const d of deputes) parParti[d.party] = (parParti[d.party] || 0) + 1;

  const ancien = existsSync(SORTIE) ? JSON.parse(readFileSync(SORTIE, 'utf-8')) : null;
  if (ancien?.deputes?.length && deputes.length < ancien.deputes.length) {
    throw new Error(`${deputes.length} député·e·s lu·e·s contre ${ancien.deputes.length} hier — on n'écrase pas`);
  }

  if (!existsSync('data')) mkdirSync('data');
  writeFileSync(SORTIE, JSON.stringify({
    source: 'https://www.assembly.nl.ca' + SOURCE,
    sourceFr: null,
    scrapedAt: new Date().toISOString(),
    sieges: districts.size,
    siegesVerifie: false,
    avis: 'Nombre de sièges DÉRIVÉ du nombre de districts distincts de la même source : la Chambre ' +
      'd’assemblée ne publie pas de total sur son site. Ce n’est donc pas un contrôle indépendant. ' +
      'Les noms de parti en français sont des traductions non officielles.',
    count: deputes.length,
    parParti,
    deputes,
    anciens: [],
  }, null, 1) + '\n');

  // Les coordonnées, pour build-depute-emails-data.js. Même source : pas de seconde lecture.
  writeFileSync(CONTACTS, JSON.stringify({
    source: 'https://www.assembly.nl.ca' + SOURCE,
    scrapedAt: new Date().toISOString(),
    note: 'Courriel et téléphone officiels publiés par assembly.nl.ca, jamais de réseaux sociaux.',
    count: deputes.length,
    contacts: deputes.map((d) => ({ name: d.name, email: d.courriel, telephone: d.telephone, fiche: d.fiche })),
  }, null, 1) + '\n');

  console.log(`${deputes.length} député·e·s écrit·e·s dans ${SORTIE}`);
  console.log(`  ${Object.entries(parParti).map(([p, n]) => `${p} ${n}`).join(' · ')}`);
  console.log(`  districts distincts : ${districts.size}${districts.size === deputes.length ? '' : ' ⚠ ne correspond pas au nombre de membres'}`);
  console.log(`  clés de jonction uniques : ${clesDoubles.length ? `NON — ${clesDoubles.join(', ')} ⚠` : 'oui'}`);
  console.log(`  avec courriel : ${deputes.filter((d) => d.courriel).length} · avec téléphone : ${deputes.filter((d) => d.telephone).length} · avec fiche : ${deputes.filter((d) => d.fiche).length}`);
  console.log('  ⚠ sièges non vérifiés par une source indépendante (la Chambre n’en publie pas)');
}

main().catch((e) => { console.error('deputes.js :', e.message); process.exit(1); });
