// Lukee museot.fi:n sivuista aukiolot ja vertaa niitä sovelluksen tietoihin. Ei verkkoa, jotta tämän voi testata.
const MERKIT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bull: '•', euro: '€', auml: 'ä', Auml: 'Ä', ouml: 'ö', Ouml: 'Ö', aring: 'å', Aring: 'Å', eacute: 'é', Eacute: 'É', uuml: 'ü', Uuml: 'Ü' };
const pura = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (koko, h, d, n) => h || d ? String.fromCodePoint(Math.min(h ? parseInt(h, 16) : +d, 0x10ffff)) : MERKIT[n] ?? koko);
const teksti = h => pura(h.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t\u00a0]+/g, ' ').trim();
const yhteen = s => s.replace(/[\u00ad\u200b]/g, '').replace(/\s+/g, ' ').trim();
const eka = (h, r) => { const o = h.match(r); return o ? teksti(o[1]) : ''; };
const KELLO = /^\d\d:\d\d-\d\d:\d\d$/;

/** Hakusivun maakuntien tunnukset. */
export function lueMaakunnat(html) {
  const v = html.match(/<select name="maakunta_id" id[\s\S]*?<\/select>/)?.[0] ?? '';
  return [...v.matchAll(/<option\s+value="(\d+)"/g)].map(o => o[1]);
}
/** Yhden maakunnan museot. */
export function lueLista(html) {
  return [...html.matchAll(/<li id="li\d+">([\s\S]*?)<\/li>/g)].map(([, h]) => ({
    id: eka(h, /href="([^"]+)"/).split('/').pop(), nimi: yhteen(eka(h, /<h2>([\s\S]*?)<\/h2>/)), kaupunki: eka(h, /class="paikka">([\s\S]*?)<\/p>/), suljettu: h.includes('cover suljettu'),
  })).filter(m => /^[\w%-]+$/.test(m.id));
}
/** Museon oma sivu. Palauttaa null, jos sivu ei ole odotetun muotoinen. */
export function lueSivu(html, suljettu) {
  const a = html.indexOf('id="museon_area"'), b = html.indexOf('/museon_tiedot', a);
  if (a < 0 || b < 0) return null;
  const p = html.slice(a, b), osa = p.match(/<h2 class="aukioloajat">[\s\S]*?<\/div>/)?.[0] ?? '';
  const rivit = [...osa.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(s => teksti(s[1])));
  if (rivit.length && (rivit.length !== 7 || rivit.some(r => r.length < 2 || !(KELLO.test(r[1]) || /^sulj/i.test(r[1]))))) return null;
  let huom = teksti(osa.replace(/<table[\s\S]*?<\/table>|<h2[\s\S]*?<\/h2>/g, ''));
  if (suljettu) huom = huom.split('\n')[0];
  return {
    nimi: yhteen(eka(p, /<h1>([\s\S]*?)<\/h1>/)), osoite: yhteen(eka(p, /class="paikka">([\s\S]*?)<\/p>/)).replace(/\s*,\s*/g, ', ').replace(/^[ ,]+|[ ,]+$/g, ''), kortti: p.includes('sisaanpaasy_museokortilla'),
    ajat: rivit.length ? rivit.map(([, t]) => /^sulj/i.test(t) ? null : t.replaceAll(':00', '').replace('-', '–')) : null,
    huom: yhteen(huom).replace(/^Suljettu väliaikaisesti/, '').trim().slice(0, 420),
  };
}

/**
 * Yhdistää haetut tiedot vanhoihin. lista: museot.fi:n luettelo, sivut: Map id → lueSivu-tulos.
 * Heittää virheen, jos tulos näyttää siltä, että haku tai sivujen rakenne on rikki.
 */
export function yhdista(vanha, lista, sivut, paiva) {
  const luettelo = new Map(lista.map(m => [m.id, m])), n = vanha.museot.length;
  const yhteiset = vanha.museot.filter(m => luettelo.has(m.id)).length, aktiivisia = vanha.museot.filter(m => !m.poistunut).length;
  if (yhteiset < aktiivisia * .93) throw new Error(`Luettelosta löytyi vain ${yhteiset} museota ${aktiivisia}:stä.`);
  const huomiot = [], muuttuneet = [], lukematta = [];
  let ajatPuuttuvat = 0, korttiPuuttuu = 0;
  const museot = vanha.museot.map(m => {
    const l = luettelo.get(m.id), s = sivut.get(m.id), uusi = { ...m };
    if (!l) { if (!m.poistunut) huomiot.push(`Ei enää museot.fi:n luettelossa: ${m.nimi} (${m.kaupunki})`); uusi.poistunut = 1; return uusi; }
    delete uusi.poistunut;
    if (!s) { lukematta.push(m.nimi); return uusi; }
    if (!s.kortti) { korttiPuuttuu++; huomiot.push(`Museokorttimerkintä puuttuu: ${m.nimi} (${m.kaupunki})`); uusi.poistunut = 1; }
    if (!s.ajat && !l.suljettu) ajatPuuttuvat++;
    if (s.osoite && s.osoite !== m.osoite) huomiot.push(`Osoite muuttunut: ${m.nimi}, ennen "${m.osoite}", nyt "${s.osoite}"`);
    uusi.ajat = s.ajat; uusi.huom = s.huom;
    if (l.suljettu) uusi.suljettu = 1; else delete uusi.suljettu;
    if (['ajat', 'huom', 'suljettu'].some(k => JSON.stringify(uusi[k]) !== JSON.stringify(m[k]))) muuttuneet.push(m.nimi);
    return uusi;
  });
  if (lukematta.length > n * .05) throw new Error(`${lukematta.length} museon sivua ei voitu lukea.`);
  if (ajatPuuttuvat > n * .05) throw new Error(`${ajatPuuttuvat} avoinna olevalta museolta puuttuvat aukioloajat.`);
  if (korttiPuuttuu > n * .05) throw new Error(`${korttiPuuttuu} museolta puuttuu Museokorttimerkintä.`);
  const tunnetut = new Set(vanha.museot.map(m => m.id));
  for (const l of luettelo.values()) if (!tunnetut.has(l.id)) huomiot.push(`Uusi museo: ${l.nimi} (${l.kaupunki}) https://museot.fi/fi/museot/${l.id}`);
  for (const nimi of lukematta) huomiot.push(`Sivua ei voitu lukea, vanhat ajat jäivät voimaan: ${nimi}`);
  return { data: { haettu: paiva, museot }, huomiot: huomiot.map(h => h.replace(/[@`<>\[\]]/g, '')), muuttuneet };
}
