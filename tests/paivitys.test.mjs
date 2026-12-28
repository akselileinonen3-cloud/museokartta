import test from 'node:test';
import assert from 'node:assert/strict';
import { lueMaakunnat, lueLista, lueSivu, yhdista } from '../tools/museotfi.mjs';
const rivi = (p, t) => `<tr><td>${p}</td><td>${t}</td></tr>`;
const sivu = (ajat, huom = '') => `<div id="museon_area"><h1>Koe&shy;museo</h1><p class="paikka">Katu 1 , 00100 Helsinki</p><i class="sisaanpaasy_museokortilla"></i><h2 class="aukioloajat">Ajat</h2>${ajat ? `<table>${ajat.map(t => rivi('Ma', t)).join('')}</table>` : ''}${huom}</div><!-- /museon_tiedot -->`;
const viikko = ['Suljettu', ...Array(6).fill('10:00-17:30')];
const vanha = { haettu: '2026-01-01', museot: Array.from({ length: 40 }, (_, i) => ({ id: `m${i}`, nimi: `Museo ${i}`, kaupunki: 'Koe', osoite: 'Katu 1, 00100 Helsinki', kuvaus: 'k', ajat: null, huom: '', suljettu: 1 })) };
const lista = vanha.museot.map(m => ({ id: m.id, nimi: m.nimi, kaupunki: 'Koe', suljettu: false }));
const sivut = new Map(vanha.museot.map(m => [m.id, lueSivu(sivu(viikko), false)]));

test('luettelo luetaan', () => {
  assert.deepEqual(lueMaakunnat('<select name="maakunta_id" id="x"><option value="">Kaikki</option><option  value="7">Uusimaa</option></select>'), ['7']);
  assert.deepEqual(lueLista('<li id="li3"><a href="/fi/museot/koe"><div class="cover suljettu"></div><h2>Koe</h2><p class="paikka">Vaasa</p></a></li>'), [{ id: 'koe', nimi: 'Koe', kaupunki: 'Vaasa', suljettu: true }]);
});
test('museon sivu luetaan', () => {
  const s = lueSivu(sivu(viikko, 'Suljettu 1.1. &amp; 6.1.'), false);
  assert.deepEqual([s.nimi, s.osoite, s.ajat[0], s.ajat[1], s.huom, s.kortti], ['Koemuseo', 'Katu 1, 00100 Helsinki', null, '10–17:30', 'Suljettu 1.1. & 6.1.', true]);
  assert.equal(lueSivu(sivu(null, 'Suljettu väliaikaisestiAvataan keväällä<br>Kahvila'), true).huom, 'Avataan keväällä');
  assert.equal(lueSivu('<html>virhe</html>', false), null);
  assert.equal(lueSivu(sivu(['roska', ...viikko.slice(1)]), false), null);
});
test('uudet ajat korvaavat vanhat ja muut tiedot säilyvät', () => {
  const r = yhdista(vanha, lista, sivut, '2027-01-04');
  assert.equal(r.data.haettu, '2027-01-04'); assert.equal(r.muuttuneet.length, 40); assert.equal(r.data.museot[0].kuvaus, 'k'); assert.ok(!('suljettu' in r.data.museot[0])); assert.deepEqual(r.huomiot, []);
});
test('uusi ja poistunut museo ilmoitetaan', () => {
  const r = yhdista(vanha, [...lista.slice(1), { id: 'uusi', nimi: '@Uusi', kaupunki: 'Koe', suljettu: false }], sivut, '2027-01-04');
  assert.equal(r.data.museot[0].poistunut, 1); assert.equal(r.data.museot.length, 40);
  assert.deepEqual(r.huomiot, ['Ei enää museot.fi:n luettelossa: Museo 0 (Koe)', 'Uusi museo: Uusi (Koe) https://museot.fi/fi/museot/uusi']);
});
test('rikkinäinen haku keskeyttää päivityksen', () => {
  assert.throws(() => yhdista(vanha, lista.slice(5), sivut, 'x'), /Luettelosta/);
  assert.throws(() => yhdista(vanha, lista, new Map([...sivut].slice(4)), 'x'), /ei voitu lukea/);
  assert.throws(() => yhdista(vanha, lista, new Map(lista.map(m => [m.id, lueSivu(sivu(null), false)])), 'x'), /aukioloajat/);
});
