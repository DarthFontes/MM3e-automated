/**
 * Confere os arquivos de idioma contra o português (lang/ptbr.json):
 * JSON válido, chaves que faltam ou sobram, e {marcadores} e tags HTML diferentes.
 *
 * Uso:  node tools/verificar-idiomas.cjs
 * Sai com erro se algo estiver faltando ou com marcador trocado.
 */
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'lang');
const base = 'ptbr';
const others = ['en', 'fr', 'es', 'it'];

const flat = (obj, prefix = '', out = {}) => {
  for(const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;

    if(value && typeof value === 'object') flat(value, full, out);
    else out[full] = String(value);
  }

  return out;
};

const load = lang => flat(JSON.parse(fs.readFileSync(path.join(dir, `${lang}.json`), 'utf8')));
const marks = text => (text.match(/\{[A-Za-z0-9_]+\}|<\/?[a-z][a-z0-9]*[^>]*>/gi) ?? []).map(m => m.replace(/\s+.*>/, '>')).sort().filter((m, i, a) => a.indexOf(m) === i).join(' ');

const pt = load(base);
let problems = 0;

for(const lang of others) {
  const data = load(lang);
  const missing = Object.keys(pt).filter(k => !(k in data));
  const extra = Object.keys(data).filter(k => !(k in pt));
  const swapped = Object.keys(pt).filter(k => k in data && marks(pt[k]) !== marks(data[k]));
  const same = Object.keys(pt).filter(k => k in data && data[k] === pt[k] && /[a-zà-ú]{5,}/i.test(pt[k])).length;

  console.log(`--- ${lang}: ${missing.length} faltando, ${extra.length} sobrando, ${swapped.length} com marcador diferente (${same} iguais ao português)`);
  for(const k of missing.slice(0, 15)) console.log(`    falta ${k}`);
  for(const k of extra.slice(0, 15)) console.log(`    sobra ${k}`);
  for(const k of swapped.slice(0, 15)) console.log(`    marcador ${k}: «${pt[k]}» / «${data[k]}»`);

  problems += missing.length+swapped.length;
}

process.exit(problems ? 1 : 0);
