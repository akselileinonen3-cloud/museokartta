// Hakee aukioloajat museot.fi:stä ja kirjoittaa ne tiedostoon museot.json. Epäilyttävä tulos keskeyttää, eikä mitään muuteta.
// Käyttö: node tools/paivita.mjs [huomiotiedosto]
import { readFileSync, writeFileSync } from 'node:fs';
import { lueMaakunnat, lueLista, lueSivu, yhdista } from './museotfi.mjs';

const JUURI = 'https://museot.fi', odota = ms => new Promise(r => setTimeout(r, ms));
async function hae(polku) {
  for (let yritys = 1; ; yritys++) {
    try {
      const r = await fetch(JUURI + polku, { headers: { 'user-agent': 'museokartta/1.0' }, signal: AbortSignal.timeout(40000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) { if (yritys === 3) throw new Error(`${polku}: ${e.message}`); await odota(3000 * yritys); }
  }
}
/** Enintään kolme hakua kerrallaan, jotta museot.fi ei kuormitu. */
async function kaikille(lista, teko) {
  const jono = [...lista.entries()], tulos = [];
  await Promise.all([1, 2, 3].map(async () => { for (let x; (x = jono.shift());) { tulos[x[0]] = await teko(x[1]); await odota(200); } }));
  return tulos;
}

const vanha = JSON.parse(readFileSync('museot.json'));
const maakunnat = lueMaakunnat(await hae('/museohaku/index.php'));
if (maakunnat.length < 15) throw new Error(`Hakusivulta löytyi vain ${maakunnat.length} maakuntaa.`);
const lista = (await kaikille(maakunnat, async i => lueLista(await hae(`/museohaku/index.php?maakunta_id=${i}&kaikki=1`)))).flat();
const luettelo = new Map(lista.map(m => [m.id, m]));
const sivut = new Map();
await kaikille(vanha.museot.filter(m => luettelo.has(m.id)), async m => {
  try { sivut.set(m.id, lueSivu(await hae(`/fi/museot/${m.id}`), luettelo.get(m.id).suljettu)); } catch (e) { console.warn(e.message); }
});
const paiva = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Helsinki' }).format(new Date());
const { data, huomiot, muuttuneet } = yhdista(vanha, [...luettelo.values()], sivut, paiva);
writeFileSync('museot.json', JSON.stringify(data));
if (process.argv[2]) writeFileSync(process.argv[2], huomiot.map(h => `- ${h}\n`).join(''));
console.log(`Museoita luettelossa ${luettelo.size}, muuttuneita ${muuttuneet.length}: ${muuttuneet.join(', ') || '-'}`);
for (const h of huomiot) console.log('Huomio:', h);
