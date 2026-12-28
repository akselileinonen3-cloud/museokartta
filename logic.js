// Säännöt ilman käyttöliittymää: haku, aukiolot, etäisyys, kuvat.
export const LUOKAT = {
  T: 'Taide', K: 'Historia', H: 'Kodit', U: 'Ulkomuseot', A: 'Linnat ja rakennukset',
  S: 'Sotahistoria', M: 'Merenkulku', L: 'Luonto ja tiede', E: 'Erikoismuseot',
};
export const PAIVAT = ['ma', 'ti', 'ke', 'to', 'pe', 'la', 'su'];
const VRK = 86400000;

export const normalisoi = s => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Jokaisen hakusanan pitää löytyä nimestä, kaupungista, maakunnasta tai osoitteesta. */
export function osuu(m, haku) {
  const sanat = normalisoi(haku).split(' ').filter(Boolean);
  if (!sanat.length) return true;
  const teksti = ' ' + normalisoi([m.nimi, m.kaupunki, m.maakunta, m.osoite, LUOKAT[m.luokka]].join(' '));
  return sanat.every(s => teksti.includes(' ' + s) || (s.length > 3 && teksti.includes(s)));
}

export function etaisyys([a, b], [c, d]) {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2);
  return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y));
}
export const matka = km => km < 1 ? `${Math.round(km * 100) * 10} m` : `${(km < 10 ? km.toFixed(1) : String(Math.round(km))).replace('.', ',')} km`;

const pv = (v, k, p) => new Date(v, k - 1, p);
const sama = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Pääsiäissunnuntai (gregoriaaninen kalenteri). */
export function paasiainen(v) {
  const a = v % 19, b = Math.floor(v / 100), c = v % 100, d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7, f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return pv(v, Math.floor(f / 31), f % 31 + 1);
}

/** Päivät, jolloin museoiden aukiolo yleensä poikkeaa tavallisesta. */
export function juhlapaiva(d) {
  const v = d.getFullYear(), p = paasiainen(v);
  const kiintea = { '1.1': 'uudenvuodenpäivä', '6.1': 'loppiainen', '30.4': 'vappuaatto', '1.5': 'vappu', '6.12': 'itsenäisyyspäivä', '24.12': 'jouluaatto', '25.12': 'joulupäivä', '26.12': 'tapaninpäivä', '31.12': 'uudenvuodenaatto' };
  const nimi = kiintea[`${d.getDate()}.${d.getMonth() + 1}`];
  if (nimi) return nimi;
  for (const [ero, n] of [[-2, 'pitkäperjantai'], [0, 'pääsiäispäivä'], [1, '2. pääsiäispäivä'], [39, 'helatorstai']]) if (sama(d, pv(v, p.getMonth() + 1, p.getDate() + ero))) return n;
  if (d.getMonth() === 5 && d.getDay() === 5 && d.getDate() >= 19 && d.getDate() <= 25) return 'juhannusaatto';
  if (d.getMonth() === 5 && d.getDay() === 6 && d.getDate() >= 20 && d.getDate() <= 26) return 'juhannuspäivä';
  return null;
}

const VALI = /(\d{1,2})\.(?:\s?(\d{1,2})\.?)?(\d{4})?\s*[-–—]\s*(\d{1,2})\.\s?(\d{1,2})(?:\.(\d{4})?|(?![\d:.]))/g;
const YKSI = /(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4})?/g;
const kelpaa = (p, k) => p >= 1 && p <= 31 && k >= 1 && k <= 12;

/** Tekstin päivämäärät väleinä. Ilman vuotta väli toistuu joka vuosi. */
export function valit(teksti) {
  const tulos = [];
  const jaljella = teksti.replace(VALI, (koko, p1, k1, v1, p2, k2, v2) => {
    [p1, k1, p2, k2] = [+p1, +(k1 ?? k2), +p2, +k2];
    if (!kelpaa(p1, k1) || !kelpaa(p2, k2)) return koko;
    const yli = k1 * 100 + p1 > k2 * 100 + p2;
    if (v2 || v1) { const loppu = +(v2 ?? +v1 + (yli ? 1 : 0)); tulos.push({ a: pv(+(v1 ?? loppu - (yli ? 1 : 0)), k1, p1), b: pv(loppu, k2, p2) }); }
    else tulos.push({ a: k1 * 100 + p1, b: k2 * 100 + p2 });
    return ' ';
  });
  for (const [, p, k, v] of jaljella.matchAll(YKSI)) if (kelpaa(+p, +k)) {
    if (v) tulos.push({ a: pv(+v, +k, +p), b: pv(+v, +k, +p) }); else tulos.push({ a: k * 100 + +p, b: k * 100 + +p });
  }
  return tulos;
}
export function sisaltyy({ a, b }, d) {
  if (typeof a === 'number') { const n = (d.getMonth() + 1) * 100 + d.getDate(); return a <= b ? n >= a && n <= b : n >= a || n <= b; }
  const t = pv(d.getFullYear(), d.getMonth() + 1, d.getDate()); return t >= a && t <= b;
}

/** Mitä museon huomautus kertoo tästä päivästä: 'kiinni', 'kausi' tai null. */
export function poikkeus(huom, d) {
  const osat = (huom || '').split(/(?<=[\p{L})\d]\.)\s+(?=\p{Lu})|\n|;|(?=\b(?:[Ss]ulj|SULJ)(?:ettu|emme|ETTU))/u).filter(Boolean);
  let kausia = 0, voimassa = false;
  for (const o of osat) {
    const v = valit(o);
    if (/sulj|kiinni|loma/i.test(o)) { if (v.some(x => sisaltyy(x, d))) return 'kiinni'; continue; }
    if (/poikke/i.test(o)) continue;
    if (/muulloin|muina (?:aikoina|vuodenaikoina)/i.test(o)) { if (/(?<!\p{L})(?:ma|ti|ke|to|pe|la|su)(?!\p{L})/iu.test(o)) voimassa = true; continue; }
    if (/avoinna|auki|kesäkau|kausi/i.test(o)) {
      const pitkat = v.filter(x => typeof x.a === 'number' ? x.a !== x.b : x.b - x.a > 6 * VRK);
      kausia += pitkat.length;
      if (pitkat.some(x => sisaltyy(x, d))) voimassa = true;
    }
  }
  return kausia && !voimassa ? 'kausi' : null;
}

const min = s => { const [h, m] = s.split(':'); return +h * 60 + +(m ?? 0); };

/**
 * Museon tila tänään. tila: auki | kiinni | tarkista | tuntematon.
 * haettu: päivä, jolloin tiedot haettiin (vvvv-kk-pp).
 */
export function tila(m, nyt, haettu) {
  const [v, k, p] = haettu.split('-').map(Number), ika = (nyt - pv(v, k, p)) / VRK, paiva = `${p}.${k}.${v}`;
  if (m.poistunut) return { tila: 'tarkista', teksti: 'Museokortin kelpaavuus epävarma, tarkista' };
  if (m.suljettu) return ika > 45 ? { tila: 'tarkista', teksti: `Oli suljettu ${paiva}, tarkista` } : { tila: 'kiinni', teksti: 'Suljettu toistaiseksi' };
  if (!m.ajat) return { tila: 'tuntematon', teksti: 'Aukiolo ei tiedossa' };
  const juhla = juhlapaiva(nyt), pk = poikkeus(m.huom, nyt);
  if (pk === 'kiinni') return { tila: 'tarkista', teksti: 'Mahdollisesti kiinni tänään' };
  if (pk === 'kausi') return { tila: 'tarkista', teksti: 'Aukiolokausi voi olla ohi' };
  if (juhla) return { tila: 'tarkista', teksti: `Tänään ${juhla}, tarkista aukiolo` };
  const t = m.ajat[(nyt.getDay() + 6) % 7];
  if (!t) return { tila: 'kiinni', teksti: 'Kiinni tänään' };
  const [a, l] = t.split('–'), n = nyt.getHours() * 60 + nyt.getMinutes();
  if (n < min(a)) return { tila: 'auki', teksti: `Avautuu tänään klo ${a.replace(':', '.')}` };
  if (n < min(l)) return { tila: 'auki', teksti: `Auki, sulkeutuu klo ${l.replace(':', '.')}` };
  return { tila: 'kiinni', teksti: `Sulkeutui klo ${l.replace(':', '.')}` };
}

/** Museot kaupungeittain aakkosjärjestyksessä. */
export function kaupungeittain(lista) {
  const r = new Map();
  for (const m of lista) r.set(m.kaupunki, [...(r.get(m.kaupunki) ?? []), m]);
  return [...r].sort((a, b) => a[0].localeCompare(b[0], 'fi')).map(([k, l]) => [k, l.sort((a, b) => a.nimi.localeCompare(b.nimi, 'fi'))]);
}

export const googleHaku = m => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${m.nimi}, ${m.kaupunki}`)}`;
export const reitti = m => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(m.osoite ? `${m.nimi}, ${m.osoite}` : m.sij.join(','))}`;
export const museotFi = m => `https://museot.fi/fi/museot/${m.id}`;

const API = 'https://commons.wikimedia.org/w/api.php?origin=*&format=json&action=query&prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata&iiurlwidth=960&iiextmetadatafilter=Artist%7CLicenseShortName%7CLicenseUrl';
export function kuvaOsoitteet(m) {
  const u = [];
  if (m.kuvat?.length) u.push(`${API}&titles=${encodeURIComponent(m.kuvat.map(k => 'File:' + k).join('|'))}`);
  if (m.commons) u.push(`${API}&generator=categorymembers&gcmtype=file&gcmlimit=20&gcmtitle=${encodeURIComponent('Category:' + m.commons)}`);
  return u;
}
const https = u => /^https:\/\//.test(u ?? '') ? u : null;
export function lueKuvat(vastaus) {
  return Object.values(vastaus?.query?.pages ?? {}).flatMap(s => {
    const i = s.imageinfo?.[0], e = i?.extmetadata ?? {};
    if (!i || !/^image\/(jpeg|png)$/.test(i.mime) || !https(i.thumburl ?? i.url)) return [];
    if (/\b(logo|map|kartta|plan|vaakuna|coat of arms|diagram)\b/i.test(s.title)) return [];
    const tekija = (e.Artist?.value ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70);
    return [{ nimi: s.title, osoite: https(i.thumburl ?? i.url), sivu: https(i.descriptionurl), tekija: tekija || 'Tekijä kuvasivulla', lisenssi: e.LicenseShortName?.value ?? '' }];
  });
}

/** Hyväksyy vain tunnettuun muotoon tallennetut merkinnät. */
export function siivoaMerkinnat(d, tunnetut) {
  const ulos = { kayty: {}, haluan: {} };
  for (const [id, pvm] of Object.entries(d?.kayty ?? {})) if (tunnetut.has(id) && /^\d{4}-\d\d-\d\d$/.test(pvm)) ulos.kayty[id] = pvm;
  for (const id of Object.keys(d?.haluan ?? {})) if (tunnetut.has(id)) ulos.haluan[id] = 1;
  return ulos;
}
