/**
 * Grava o conteúdo de tools/tutorial-conteudo.cjs no grupo MM3.TUTORIAL de cada lang/*.json.
 * Mexe só no texto (os arquivos de idioma não têm o formato do JSON.stringify), e pode rodar de novo:
 * o grupo antigo é trocado. Depois confira com tools/verificar-idiomas.cjs.
 *
 * Uso:  node tools/gerar-tutorial.cjs
 * No VS Code sem node:  ELECTRON_RUN_AS_NODE=1 "…/Code.exe" tools/gerar-tutorial.cjs
 */
const fs = require('fs');
const path = require('path');
const {langs} = require('./tutorial-conteudo.cjs');

for(const [id, data] of Object.entries(langs)) {
  const file = path.resolve(__dirname, '..', 'lang', `${id}.json`);
  const raw = fs.readFileSync(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const group = `"TUTORIAL":${JSON.stringify(data)}`;
  // Tira o grupo antigo (uma linha só, sempre o último do grupo MM3)
  const clean = raw.replace(new RegExp(`,${eol}    "TUTORIAL":[^\\r\\n]*(?=${eol}  \\}${eol}\\}\\s*$)`), '');
  const tail = new RegExp(`(${eol}  \\}${eol}\\}\\s*)$`);

  if(!tail.test(clean)) throw new Error(`${id}: fim do arquivo inesperado`);

  const out = clean.replace(tail, (m, end) => `,${eol}    ${group}${end}`);

  JSON.parse(out); // falha aqui se o texto gerado quebrar o JSON
  fs.writeFileSync(file, out);
  console.log(`${id}: ${Object.keys(data).length} chaves gravadas`);
}
