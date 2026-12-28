import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LUOKAT, osuu, etaisyys, matka, paasiainen, juhlapaiva, valit, sisaltyy, poikkeus, tila, lueKuvat, siivoaMerkinnat } from '../logic.js';
const { haettu, museot } = JSON.parse(readFileSync('museot.json'));
const d = (v, k, p, h = 12, m = 0) => new Date(v, k - 1, p, h, m);
const viikko = [null, '11–17', '11–17', '11–20', '11–17', '10:30–16', '10:30–16'];

test('aineisto on ehjä', () => {
  assert.ok(museot.length >= 365);
  assert.equal(new Set(museot.map(m => m.id)).size, museot.length);
  for (const m of museot) {
    assert.ok(m.nimi && m.kaupunki && m.maakunta && LUOKAT[m.luokka], m.id);
    assert.ok(m.kuvaus.length > 25 && m.kuvaus.length < 220, m.id);
    assert.ok(m.sij[0] > 59.7 && m.sij[0] < 70.1 && m.sij[1] > 19.3 && m.sij[1] < 31.6, m.id);
    if (m.ajat) { assert.equal(m.ajat.length, 7); for (const a of m.ajat) if (a) assert.match(a, /^\d\d(:\d\d)?–\d\d(:\d\d)?$/); }
    if (m.www) assert.match(m.www, /^https?:\/\//);
  }
});
test('kaupungin museot ovat lähellä toisiaan', () => {
  const r = {}; for (const m of museot) (r[m.kaupunki] ??= []).push(m);
  for (const l of Object.values(r)) { const x = l.map(m => m.sij[0]).sort((a, b) => a - b)[l.length >> 1], y = l.map(m => m.sij[1]).sort((a, b) => a - b)[l.length >> 1]; for (const m of l) assert.ok(etaisyys(m.sij, [x, y]) < 120, `${m.nimi} ${etaisyys(m.sij, [x, y])}`); }
});
test('haku löytää kaupungin ja nimen', () => {
  assert.ok(museot.filter(m => osuu(m, 'tampere')).length >= 15);
  assert.equal(museot.filter(m => osuu(m, 'ateneum')).length, 1);
  assert.equal(museot.filter(m => osuu(m, 'xyzzy')).length, 0);
});
test('juhlapyhät', () => {
  assert.deepEqual([2026, 2027].map(v => paasiainen(v).toDateString()), [d(2026, 4, 5).toDateString(), d(2027, 3, 28).toDateString()]);
  assert.equal(juhlapaiva(d(2026, 6, 19)), 'juhannusaatto'); assert.equal(juhlapaiva(d(2027, 5, 6)), 'helatorstai'); assert.equal(juhlapaiva(d(2026, 12, 28)), null);
});
test('päivävälit', () => {
  assert.ok(sisaltyy(valit('21.12.2026-6.1.2027')[0], d(2026, 12, 28)));
  assert.ok(sisaltyy(valit('23.-26.12.')[0], d(2026, 12, 24)));
  assert.ok(sisaltyy(valit('1.9.–31.5.')[0], d(2027, 1, 10)));
  assert.ok(!sisaltyy(valit('20.12.–3.1.2027')[0], d(2027, 12, 28)));
  assert.equal(valit('klo 12.00 - 18.00').length, 0);
});
test('huomautusten tulkinta', () => {
  const nyt = d(2026, 12, 28);
  assert.equal(poikkeus('Olemme joululomalla 21.12.2026-6.1.2027. Olemme avoinna talvikaudella 16.8.-31.5. ti-la klo 11-16.', nyt), 'kiinni');
  assert.equal(poikkeus('Avoinna 2.5.-30.9. tiistaista sunnuntaihin klo 11-16.', nyt), 'kausi');
  assert.equal(poikkeus('Avoinna 2.5.-30.9. tiistaista sunnuntaihin klo 11-16.', d(2027, 7, 1)), null);
  assert.equal(poikkeus('AVOINNA 2.1.-31.5. ja 18.8.-30.12. ti-su 11-17 SULJETTU 1.1., 23.-26.12. ja 31.12.', nyt), null);
  assert.equal(poikkeus('Avoinna kesäkaudella 1.6.-15.8. ti-la klo 10-17. Muina aikoina ti-la klo 11-16.', d(2027, 2, 10)), null);
  assert.equal(poikkeus('1.6 . - 17.8. ma-la 10-18, su 12-18', nyt), null);
});
test('tila eri aikoina', () => {
  const m = { ajat: viikko, huom: '' };
  assert.equal(tila(m, d(2026, 12, 28), '2026-12-28').teksti, 'Kiinni tänään');
  assert.equal(tila(m, d(2026, 12, 29, 9), '2026-12-28').teksti, 'Avautuu tänään klo 11');
  assert.equal(tila(m, d(2026, 12, 29, 12), '2026-12-28').teksti, 'Auki, sulkeutuu klo 17');
  assert.equal(tila(m, d(2026, 12, 29, 17), '2026-12-28').tila, 'kiinni');
  assert.equal(tila(m, d(2027, 1, 1), '2026-12-28').tila, 'tarkista');
  assert.equal(tila({ suljettu: 1 }, d(2026, 12, 29), '2026-12-28').tila, 'kiinni');
  assert.equal(tila({ suljettu: 1 }, d(2027, 6, 29), '2026-12-28').tila, 'tarkista');
});
test('kuvat ja merkinnät siivotaan', () => {
  const k = lueKuvat({ query: { pages: { 1: { title: 'File:A.jpg', imageinfo: [{ mime: 'image/jpeg', url: 'https://x/a.jpg', descriptionurl: 'javascript:1', extmetadata: { Artist: { value: '<a href="x">Maija &amp; co</a>' } } }] }, 2: { title: 'File:B.svg', imageinfo: [{ mime: 'image/svg+xml', url: 'https://x/b' }] } } } });
  assert.equal(k.length, 1); assert.equal(k[0].tekija, 'Maija & co'); assert.equal(k[0].sivu, null);
  assert.deepEqual(siivoaMerkinnat({ kayty: { a: '2026-01-01', b: '<x>', c: '2026-01-01' }, haluan: { a: 1 } }, new Set(['a', 'b'])), { kayty: { a: '2026-01-01' }, haluan: { a: 1 } });
  assert.equal(matka(0.44), '440 m'); assert.equal(matka(3.24), '3,2 km');
});
