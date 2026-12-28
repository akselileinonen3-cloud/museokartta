// Laskee tiedostoista version, jotta puhelimet huomaavat muutokset.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const sw = readFileSync('sw.js', 'utf8'), h = createHash('sha256').update(sw.replace(/VERSIO = '\w+'/, ''));
for (const f of ['index.html', ...[...sw.matchAll(/'([\w./]+\.\w+)'/g)].map(x => x[1]).filter(f => f !== './')]) h.update(readFileSync(f));
const v = h.digest('hex').slice(0, 12);
writeFileSync('sw.js', sw.replace(/VERSIO = '\w+'/, `VERSIO = '${v}'`)); console.log(v);
