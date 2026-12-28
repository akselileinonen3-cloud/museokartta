import { LUOKAT, PAIVAT, osuu, normalisoi, etaisyys, matka, tila, kaupungeittain, googleHaku, reitti, museotFi, kuvaOsoitteet, lueKuvat, siivoaMerkinnat } from './logic.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const AVAIN = 'museokartta';
const { L } = window;

const { haettu, museot } = await fetch('museot.json').then(r => r.json());
const idt = new Map(museot.map(m => [m.id, m]));
const haettuPv = haettu.split('-').reverse().map(Number).join('.');

let omat = siivoaMerkinnat(null, idt);
try { omat = siivoaMerkinnat(JSON.parse(localStorage.getItem(AVAIN)), idt); } catch { /* Aloitetaan tyhjästä. */ }
let rajaus = { haku: '', auki: false, haluan: false, kaymatta: false, luokka: null };
let sijainti = null, jarjestys = 'kaupunki', nakyma = 'kartta', valittu = null;

const tilaNyt = m => tila(m, new Date(), haettu);
const tanaan = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function tallenna() {
  try { localStorage.setItem(AVAIN, JSON.stringify(omat)); } catch { ilmoita('Merkintää ei voitu tallentaa tähän selaimeen.'); }
}
let ajastin;
function ilmoita(teksti, kesto = 3500) {
  const e = $('#ilmoitus'); if (teksti) e.textContent = teksti; e.classList.toggle('nakyy', !!teksti);
  clearTimeout(ajastin); ajastin = setTimeout(() => e.classList.remove('nakyy'), kesto);
}

// --- Kartta ---
const SUOMI = [[59.7, 19.3], [70.1, 31.6]];
const kartta = L.map('kartta', { zoomControl: false, minZoom: 4, maxBounds: [[54, 5], [75, 45]] }).fitBounds(SUOMI);
kartta.attributionControl.setPrefix(false);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMapin tekijät</a>' }).addTo(kartta);
const ryhmat = L.markerClusterGroup({
  maxClusterRadius: 46, showCoverageOnHover: false, spiderfyOnMaxZoom: true,
  iconCreateFunction: r => { const n = r.getChildCount(), k = n < 10 ? 36 : n < 50 ? 42 : 50; return L.divIcon({ html: String(n), className: 'ryhma', iconSize: [k, k] }); },
}).addTo(kartta);

const MERKIT = {
  museo: '<path d="M12 3 3 8v2h18V8zM5 11.500h2.500V18H5zm5.750 0h2.500V18h-2.500zm5.750 0H19V18h-2.500zM3 19.500h18V21.500H3z"/>',
  kayty: '<path d="m9.500 16.200-4-4L3.800 14l5.700 5.700L21 8.200 19.200 6.400z"/>',
  haluan: '<path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>',
};
function kuvake(m) {
  const laji = omat.kayty[m.id] ? 'kayty' : omat.haluan[m.id] ? 'haluan' : 'museo';
  const luokat = ['neula', laji, laji === 'museo' && m.suljettu ? 'kiinni' : '', valittu === m.id ? 'valittu' : ''].filter(Boolean).join(' ');
  return L.divIcon({ className: luokat, iconSize: [32, 32], html: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${MERKIT[laji]}</svg>` });
}
const neulat = new Map(museot.map(m => [m.id, L.marker(m.sij, { icon: kuvake(m), title: m.nimi, alt: m.nimi }).on('click', () => { location.hash = `museo/${m.id}`; })]));
const paivitaNeula = id => { if (idt.has(id)) neulat.get(id).setIcon(kuvake(idt.get(id))); };

const sopivat = () => museot.filter(m => osuu(m, rajaus.haku)
  && (!rajaus.luokka || m.luokka === rajaus.luokka) && (!rajaus.haluan || omat.haluan[m.id])
  && (!rajaus.kaymatta || !omat.kayty[m.id]) && (!rajaus.auki || tilaNyt(m).tila === 'auki'));

function paivita({ rajaa = false } = {}) {
  const lista = sopivat();
  ryhmat.clearLayers(); ryhmat.addLayers(lista.map(m => neulat.get(m.id)));
  $('#maara').textContent = lista.length === 1 ? '1 museo' : `${lista.length} museota`;
  if (rajaa && lista.length && nakyma === 'kartta') kohdista(lista);
  if (nakyma === 'luettelo') piirraLuettelo(lista);
}
function kohdista(lista) {
  kartta.fitBounds(L.latLngBounds(lista.map(m => m.sij)), { paddingTopLeft: [30, 130], paddingBottomRight: [30, 40], maxZoom: 14 });
}

// --- Haku ja rajaukset ---
const kaupungit = kaupungeittain(museot);
function piirraSuodattimet() {
  const n = (avain, arvo, teksti) => `<button type="button" data-avain="${avain}" data-arvo="${arvo ?? ''}" aria-pressed="${avain === 'luokka' ? rajaus.luokka === arvo : rajaus[avain]}">${teksti}</button>`;
  $('#suodattimet').innerHTML = n('auki', null, 'Auki tänään') + n('haluan', null, 'Haluan käydä') + n('kaymatta', null, 'Käymättä')
    + Object.entries(LUOKAT).map(([k, t]) => n('luokka', k, t)).join('');
}
$('#suodattimet').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const { avain, arvo } = b.dataset;
  if (avain === 'luokka') rajaus.luokka = rajaus.luokka === arvo ? null : arvo; else rajaus[avain] = !rajaus[avain];
  for (const x of $('#suodattimet').children) x.setAttribute('aria-pressed', x.dataset.avain === 'luokka' ? rajaus.luokka === x.dataset.arvo : rajaus[x.dataset.avain]);
  paivita();
});
function ehdota() {
  const h = normalisoi(rajaus.haku), e = $('#ehdotukset');
  if (nakyma !== 'kartta' || h.length < 2 || document.activeElement !== $('#haku')) { e.hidden = true; return; }
  const k = kaupungit.filter(([n]) => normalisoi(n).startsWith(h)).slice(0, 3).map(([n, l]) => `<button type="button" data-kaupunki="${esc(n)}">${esc(n)}<span>${l.length === 1 ? '1 museo' : l.length + ' museota'}</span></button>`);
  const m = museot.filter(x => osuu(x, rajaus.haku) && !k.some(() => normalisoi(x.kaupunki).startsWith(h) && !normalisoi(x.nimi).includes(h))).slice(0, 6).map(x => `<button type="button" data-id="${esc(x.id)}">${esc(x.nimi)}<span>${esc(x.kaupunki)}</span></button>`);
  e.innerHTML = [...k, ...m].join('') || '<button type="button" data-tyhja>Ei osumia. Tyhjennä haku</button>';
  e.hidden = false;
}
$('#haku').addEventListener('input', e => { rajaus.haku = e.target.value; paivita({ rajaa: rajaus.haku.length > 2 }); ehdota(); });
$('#haku').addEventListener('focus', ehdota);
$('#haku').addEventListener('keydown', e => { if (e.key === 'Enter') { e.target.blur(); $('#ehdotukset').hidden = true; paivita({ rajaa: true }); } });
$('#ehdotukset').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $('#ehdotukset').hidden = true;
  if (b.dataset.id) { asetaHaku(''); location.hash = `museo/${b.dataset.id}`; } else asetaHaku(b.dataset.kaupunki ?? '', true);
});
function asetaHaku(teksti, rajaa = false) { rajaus.haku = teksti; $('#haku').value = teksti; paivita({ rajaa }); }
document.addEventListener('pointerdown', e => { if (!e.target.closest('#yla')) $('#ehdotukset').hidden = true; });

// --- Oma sijainti ---
let oma;
/** Yksi sijaintihaku. Palauttaa sijainnin tai virheen tunnuksen (1 lupa puuttuu, 2 ei saatavilla, 3 aika loppui, 4 ei vastausta). */
const kysySijainti = asetukset => new Promise(ok => {
  const vahti = setTimeout(ok, asetukset.timeout + 15000, { virhe: 4 }); // Puhelin ei aina vastaa lainkaan.
  navigator.geolocation.getCurrentPosition(p => { clearTimeout(vahti); ok({ kohta: [p.coords.latitude, p.coords.longitude] }); }, e => { clearTimeout(vahti); ok({ virhe: e.code }); }, asetukset);
});
let haku = null;
const paikanna = () => haku ??= (async () => {
  if (!navigator.geolocation) { ilmoita('Selain ei tue paikannusta.'); return false; }
  $('#paikanna').setAttribute('aria-busy', 'true'); ilmoita('Haetaan sijaintia…', 60000);
  // Karkea sijainti tulee nopeasti myös sisällä. Tarkkaa GPS:ää kokeillaan vasta, jos se ei onnistu.
  let t = await kysySijainti({ enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  if (t.virhe === 2 || t.virhe === 3) t = await kysySijainti({ enableHighAccuracy: true, timeout: 20000, maximumAge: 300000 });
  $('#paikanna').removeAttribute('aria-busy');
  if (t.virhe === 1) { ilmoita('', 0); $('#lupaohje').showModal(); return false; }
  if (t.virhe) { ilmoita(t.virhe === 4 ? 'Puhelin ei vastannut sijaintihakuun. Sulje sovellus ja yritä uudelleen.' : `Sijaintia ei löytynyt. Yritä hetken päästä uudelleen. (Virhe ${t.virhe})`, 8000); return false; }
  ilmoita('', 0);
  sijainti = t.kohta;
  oma ??= L.marker(sijainti, { icon: L.divIcon({ className: 'oma', iconSize: [18, 18] }), interactive: false, keyboard: false }).addTo(kartta);
  oma.setLatLng(sijainti);
  return true;
})().finally(() => { haku = null; });
$('#lupaohje button').addEventListener('click', () => $('#lupaohje').close());
$('#paikanna').addEventListener('click', async () => { if (await paikanna()) kartta.setView(sijainti, Math.max(kartta.getZoom(), 12)); });

// --- Luettelo ja omat ---
function rivi(m) {
  const t = tilaNyt(m), d = sijainti ? `<span>${matka(etaisyys(sijainti, m.sij))}</span>` : '';
  const oma = omat.kayty[m.id] ? '<span class="kayty">Käyty</span>' : omat.haluan[m.id] ? '<span class="haluan">Haluan käydä</span>' : '';
  return `<li><a href="#museo/${esc(m.id)}"><b>${esc(m.nimi)}</b><span class="rivi"><span class="${t.tila}">${esc(t.teksti)}</span>${jarjestys === 'lahin' || nakyma === 'omat' ? `<span>${esc(m.kaupunki)}</span>` : ''}${d}${oma}</span></a></li>`;
}
const listaksi = l => `<ul class="lista">${l.map(rivi).join('')}</ul>`;
function piirraLuettelo(lista = sopivat()) {
  const napit = `<div class="jarjestys"><button type="button" class="nappi" data-jarjestys="kaupunki" aria-pressed="${jarjestys === 'kaupunki'}">Kaupungeittain</button><button type="button" class="nappi" data-jarjestys="lahin" aria-pressed="${jarjestys === 'lahin'}">Lähimmät ensin</button></div>`;
  let sisus;
  if (!lista.length) sisus = '<p>Rajauksilla ei löytynyt museoita. Poista jokin rajaus tai muuta hakua.</p>';
  else if (jarjestys === 'lahin' && sijainti) sisus = listaksi([...lista].sort((a, b) => etaisyys(sijainti, a.sij) - etaisyys(sijainti, b.sij)));
  else sisus = kaupungeittain(lista).map(([k, l]) => `<section><h2>${esc(k)} <small>${l.length}</small></h2>${listaksi(l)}</section>`).join('');
  $('#sivu').innerHTML = napit + sisus;
}
function piirraOmat() {
  const k = Object.keys(omat.kayty).sort((a, b) => omat.kayty[b].localeCompare(omat.kayty[a])).map(i => idt.get(i)), h = Object.keys(omat.haluan).map(i => idt.get(i));
  $('#sivu').innerHTML = `<h1>Omat museot</h1>
    <p>Olet käynyt ${k.length} museossa ${museot.length}:stä.</p><div class="edistys"><i style="width:${100 * k.length / museot.length}%"></i></div>
    <section><h2>Haluan käydä <small>${h.length}</small></h2>${h.length ? listaksi(h) : '<p class="vihje">Avaa museo kartalta ja valitse Haluan käydä.</p>'}</section>
    <section><h2>Käydyt <small>${k.length}</small></h2>${k.length ? listaksi(k) : '<p class="vihje">Merkitse museo käydyksi sen tiedoista.</p>'}</section>
    <section><h2>Varmuuskopio</h2><p class="vihje">Merkinnät ovat vain tässä laitteessa. Kuvakkeen poistaminen voi hävittää ne.</p>
    <div class="napit"><button type="button" class="nappi" data-teko="vie">Tallenna kopio</button><button type="button" class="nappi" data-teko="tuo">Palauta kopio</button></div></section>
    <section><h2>Tietoja</h2><p class="vihje">Museoluettelo, osoitteet ja aukioloajat haettiin museot.fi-palvelusta ${haettuPv}. Aukioloajat päivitetään sieltä kerran viikossa. Tarkista aukiolo museosta ennen lähtöä. Kuvaukset kirjoitti Claude museoiden omien esittelyjen ja yleistietonsa pohjalta, joten virheitä voi olla. Kuvat: Wikimedia Commons. Kartta: OpenStreetMap. Sijainnit: Digi- ja väestötietoviraston osoitteet (CC BY 4.0) Overture Mapsin kautta, Overture Maps ja Wikidata.</p>
    <p class="vihje">Tämä on yksityinen harrastesovellus, ei Museokortin tai museot.fi:n palvelu.</p></section>`;
}
$('#sivu').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.jarjestys) { if (b.dataset.jarjestys === 'lahin' && !sijainti && !await paikanna()) return; jarjestys = b.dataset.jarjestys; piirraLuettelo(); }
  if (b.dataset.teko === 'tuo') $('#tuo').click();
  if (b.dataset.teko === 'vie') {
    const tiedosto = new File([JSON.stringify(omat, null, 1)], `museokartta-${tanaan()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [tiedosto] })) { try { await navigator.share({ files: [tiedosto] }); } catch { /* Käyttäjä perui. */ } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(tiedosto); a.download = tiedosto.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
});
$('#tuo').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = siivoaMerkinnat(JSON.parse(await f.text()), idt), n = Object.keys(d.kayty).length + Object.keys(d.haluan).length;
    if (!n) return ilmoita('Tiedostossa ei ollut merkintöjä.');
    omat = { kayty: { ...omat.kayty, ...d.kayty }, haluan: { ...omat.haluan, ...d.haluan } };
    for (const id of Object.keys(omat.kayty)) delete omat.haluan[id];
    tallenna(); museot.forEach(m => paivitaNeula(m.id)); paivita(); piirraOmat(); ilmoita(`Palautettiin ${n} merkintää.`);
  } catch { ilmoita('Tiedostoa ei voitu lukea.'); }
});

// --- Museon tiedot ---
const kuvamuisti = new Map();
function haeKuvat(m) {
  if (!kuvamuisti.has(m.id)) kuvamuisti.set(m.id, (async () => {
    const vast = await Promise.allSettled(kuvaOsoitteet(m).map(u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
    if (vast.length && vast.every(v => v.status === 'rejected')) { kuvamuisti.delete(m.id); throw new Error('kuvat'); }
    const nahty = new Set();
    return vast.flatMap(v => v.status === 'fulfilled' ? lueKuvat(v.value) : []).filter(k => !nahty.has(k.nimi) && nahty.add(k.nimi)).slice(0, 6);
  })());
  return kuvamuisti.get(m.id);
}
const kuvaton = (m, teksti) => `<p class="kuvaton">${teksti} <a href="${esc(museotFi(m))}" target="_blank" rel="noopener">Katso kuvat museot.fi:ssä</a></p>`;
async function naytaKuvat(m) {
  const paikka = () => valittu === m.id ? $('#kuvapaikka') : null;
  if (!m.kuvat && !m.commons) { paikka().innerHTML = kuvaton(m, 'Museosta ei löytynyt vapaasti käytettävää kuvaa.'); return; }
  try {
    const k = await haeKuvat(m), p = paikka(); if (!p) return;
    p.innerHTML = k.length ? `<div class="kuvat">${k.map(x => `<figure><img src="${esc(x.osoite)}" alt="${esc(m.nimi)}" loading="lazy"><figcaption>${x.sivu ? `<a href="${esc(x.sivu)}" target="_blank" rel="noopener">` : '<span>'}Kuva: ${esc(x.tekija)}${x.lisenssi ? ', ' + esc(x.lisenssi) : ''}${x.sivu ? '</a>' : '</span>'}</figcaption></figure>`).join('')}</div>` : kuvaton(m, 'Museosta ei löytynyt vapaasti käytettävää kuvaa.');
    p.querySelectorAll('img').forEach(i => i.addEventListener('error', () => { i.closest('figure').remove(); if (!p.querySelector('img')) p.innerHTML = kuvaton(m, 'Kuvia ei voitu ladata.'); }));
  } catch { const p = paikka(); if (p) p.innerHTML = kuvaton(m, 'Kuvia ei voitu ladata juuri nyt.'); }
}
function tekoNapit(m) {
  return `<button type="button" class="nappi" data-merkki="haluan" aria-pressed="${!!omat.haluan[m.id]}">Haluan käydä</button><button type="button" class="nappi" data-merkki="kayty" aria-pressed="${!!omat.kayty[m.id]}">${omat.kayty[m.id] ? 'Käyty ' + omat.kayty[m.id].split('-').reverse().map(Number).join('.') : 'Merkitse käydyksi'}</button>`;
}
function piirraKortti(m) {
  const t = tilaNyt(m), nyt = (new Date().getDay() + 6) % 7, k = $('#kortti');
  const ajat = m.ajat ? `<table>${m.ajat.map((a, i) => `<tr${i === nyt ? ' class="nyt"' : ''}><td>${PAIVAT[i]}</td><td>${a ? esc(a.replaceAll(':', '.')) : 'suljettu'}</td></tr>`).join('')}</table>` : '';
  k.innerHTML = `<div class="kahva"><h2 tabindex="-1">${esc(m.nimi)}</h2><button type="button" data-sulje aria-label="Sulje">×</button></div>
    <div id="kuvapaikka"><div class="kuvat"><figure><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA="><figcaption>Haetaan kuvia…</figcaption></figure></div></div>
    <p class="tila ${t.tila}">${esc(t.teksti)}</p>
    <p>${esc(m.kuvaus)}</p>
    <p class="vihje">${esc(m.osoite || m.kaupunki)}${sijainti ? `, ${matka(etaisyys(sijainti, m.sij))} päässä` : ''}</p>
    <div class="napit"><a class="nappi paa" href="${esc(reitti(m))}" target="_blank" rel="noopener">Reittiohje</a><a class="nappi" href="${esc(googleHaku(m))}" target="_blank" rel="noopener">Arvostelut Googlessa</a></div>
    <div class="napit" id="merkit">${tekoNapit(m)}</div>
    <h3>Aukioloajat</h3>${ajat}${m.huom ? `<p class="huom">${esc(m.huom)}</p>` : ''}
    <p class="vihje">Tiedot haettu ${haettuPv}. Tarkista ennen lähtöä: <a href="${esc(museotFi(m))}" target="_blank" rel="noopener">museot.fi</a>${m.www ? ` tai <a href="${esc(m.www)}" target="_blank" rel="noopener">museon sivut</a>` : ''}.</p>`;
  k.hidden = false; k.scrollTop = 0; k.style.transform = '';
  k.querySelector('h2').focus({ preventScroll: true });
  naytaKuvat(m);
}
const sulje = () => { location.hash = nakyma; };
$('#kortti').addEventListener('click', e => {
  if (e.target.closest('[data-sulje]')) return sulje();
  const b = e.target.closest('[data-merkki]'); if (!b) return;
  const m = idt.get(valittu), laji = b.dataset.merkki;
  if (omat[laji][m.id]) delete omat[laji][m.id];
  else { omat[laji][m.id] = laji === 'kayty' ? tanaan() : 1; delete omat[laji === 'kayty' ? 'haluan' : 'kayty'][m.id]; }
  tallenna(); paivitaNeula(m.id); $('#merkit').innerHTML = tekoNapit(m); $(`#merkit [data-merkki=${laji}]`).focus();
  if (rajaus.haluan || rajaus.kaymatta || nakyma === 'luettelo') paivita();
  if (nakyma === 'omat') piirraOmat();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && valittu) sulje(); });
let veto = null;
$('#kortti').addEventListener('touchstart', e => { veto = e.target.closest('.kahva') && !e.target.closest('button') ? e.touches[0].clientY : null; }, { passive: true });
$('#kortti').addEventListener('touchmove', e => { if (veto !== null) $('#kortti').style.transform = `translateY(${Math.max(0, e.touches[0].clientY - veto)}px)`; }, { passive: true });
$('#kortti').addEventListener('touchend', e => { if (veto === null) return; const d = e.changedTouches[0].clientY - veto; veto = null; if (d > 90) sulje(); else $('#kortti').style.transform = ''; });

// --- Näkymät ---
function naytaKartalla(m) {
  const n = neulat.get(m.id), leveä = innerWidth >= 820;
  if (!ryhmat.hasLayer(n)) { rajaus = { haku: '', auki: false, haluan: false, kaymatta: false, luokka: null }; $('#haku').value = ''; piirraSuodattimet(); paivita(); }
  const z = Math.max(kartta.getZoom(), 14), siirto = leveä ? [200, 0] : [0, innerHeight * .26];
  const kohta = kartta.unproject(kartta.project(m.sij, z).add(siirto), z);
  kartta.setView(kohta, z);
}
function reititä() {
  const [sivu, id] = decodeURIComponent(location.hash.slice(1)).split('/'), ennen = valittu;
  const m = sivu === 'museo' ? idt.get(id) : null;
  valittu = m?.id ?? null;
  if (ennen && ennen !== valittu) paivitaNeula(ennen);
  if (!m) nakyma = ['luettelo', 'omat'].includes(sivu) ? sivu : 'kartta';
  document.body.className = nakyma;
  $('#yla').hidden = nakyma === 'omat'; $('#sivu').hidden = nakyma === 'kartta'; $('#paikanna').hidden = nakyma !== 'kartta';
  $('#sivu').classList.toggle('haulla', nakyma === 'luettelo'); $('#ehdotukset').hidden = true;
  document.querySelectorAll('#valikko a').forEach(a => a.hash === '#' + nakyma ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (m) { paivitaNeula(m.id); piirraKortti(m); if (nakyma === 'kartta') naytaKartalla(m); return; }
  $('#kortti').hidden = true;
  if (ennen) return; // Kortti suljettiin: taustan paikka ja vieritys säilyvät.
  if (nakyma === 'luettelo') piirraLuettelo(); else if (nakyma === 'omat') piirraOmat(); else kartta.invalidateSize();
}
let edellinen = nakyma;
addEventListener('hashchange', () => { const oli = nakyma, avoin = valittu; reititä(); if (avoin && oli !== nakyma) { if (nakyma === 'luettelo') piirraLuettelo(); if (nakyma === 'omat') piirraOmat(); } if (edellinen !== nakyma) $('#sivu').scrollTop = 0; edellinen = nakyma; });

piirraSuodattimet(); paivita(); reititä();
// Taustalle jäänyt sovellus avataan alusta seuraavana päivänä, jotta aukiolot ja päivä ovat oikein.
const avattu = tanaan();
document.addEventListener('visibilitychange', () => { if (!document.hidden && tanaan() !== avattu) location.reload(); });
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js');
