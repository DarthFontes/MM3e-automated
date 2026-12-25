/**
 * Recalcula o quadro de contagem no começo de docs/cobertura.md (Efeitos de poder e Vantagens)
 * a partir das linhas das tabelas de cada seção.
 *
 * Uso:  node tools/cobertura.cjs            reescreve o quadro
 *       node tools/cobertura.cjs --verificar só confere (sai com 1 se estiver desatualizado)
 */
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'docs', 'cobertura.md');
const text = fs.readFileSync(file, 'utf8');
const eol = text.includes('\r\n') ? '\r\n' : '\n';
const lines = text.split(/\r?\n/);

const SECTIONS = {'Efeitos de poder':'## Efeitos de poder', 'Vantagens':'## Vantagens'};
const counts = {};
let current = null;

for(const line of lines) {
  if(line.startsWith('## ')) {
    current = Object.keys(SECTIONS).find(name => SECTIONS[name] === line.trim()) ?? null;

    if(current) counts[current] = {ok:0, part:0, rest:0};

    continue;
  }

  if(!current || !line.startsWith('|')) continue;

  if(line.includes('✅')) counts[current].ok++;
  else if(line.includes('🟡')) counts[current].part++;
  else if(line.includes('📝') || line.includes('⬜')) counts[current].rest++;
}

let changed = false;
const result = lines.map(line => {
  for(const [name, c] of Object.entries(counts)) {
    if(!line.startsWith(`| ${name} |`)) continue;

    const row = `| ${name} | ${c.ok} | ${c.part} | ${c.rest} | ${c.ok+c.part+c.rest} |`;

    if(row !== line) changed = true;

    return row;
  }

  return line;
});

if(process.argv.includes('--verificar')) {
  console.log(changed ? 'quadro desatualizado: rode node tools/cobertura.cjs' : 'quadro em dia');
  process.exit(changed ? 1 : 0);
}

if(changed) fs.writeFileSync(file, result.join(eol));

console.log(changed ? 'quadro atualizado' : 'quadro já estava em dia');
for(const [name, c] of Object.entries(counts)) console.log(`${name}: ${c.ok} automáticos, ${c.part} parciais, ${c.rest} lembretes`);
