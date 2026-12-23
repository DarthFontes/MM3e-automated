/**
 * Teste de fumaça fora do Foundry: importa cada módulo com globais falsos e avisa se
 * algum falha ao carregar (sintaxe, import que não existe, uso de import circular no topo).
 *
 * Uso:  node tools/smoke.mjs                 (todos os módulos)
 *       node tools/smoke.mjs module/helpers/rules.mjs ...
 * No VS Code sem node:  ELECTRON_RUN_AS_NODE=1 "…/Code.exe" tools/smoke.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');

// Qualquer propriedade vira outro objeto falso que também pode ser chamado, herdado ou iterado
const fake = () => new Proxy(function() {}, {
  get:(t, k) => k === Symbol.toPrimitive ? () => '' : (k === Symbol.iterator ? function*() {} : (k === 'then' ? undefined : fake())),
  apply:() => fake(),
  construct:() => fake(),
});

for(const name of ['game', 'Hooks', 'foundry', 'CONFIG', 'ui', 'Handlebars', 'canvas', 'Actor', 'Item', 'ChatMessage', 'Roll', 'Dialog', 'FormApplication',
  'ActorSheet', 'ItemSheet', 'Application', 'Combat', 'Token', 'TokenDocument', 'ActiveEffect', 'DataModel', 'fromUuid', 'renderTemplate', 'loadTemplates',
  'CONST', 'TextEditor', 'Hooks', 'jQuery', 'Macro', 'Combatant', 'ChatLog', 'Scene', 'User', 'Folder', 'RollTable', 'JournalEntry', 'Playlist']) {
  globalThis[name] ??= fake();
}

globalThis.$ = globalThis.$ ?? fake();
globalThis.localStorage ??= {getItem:() => null, setItem() {}, removeItem() {}};
globalThis.document ??= fake();
globalThis.window ??= globalThis;

const args = process.argv.slice(2);
const walk = dir => fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : (e.name.endsWith('.mjs') ? [path.join(dir, e.name)] : []));
const files = args.length ? args.map(f => path.resolve(root, f)) : walk(path.join(root, 'module'));
let failed = 0;

for(const file of files) {
  const rel = path.relative(root, file).replace(/\\/g, '/');

  try {
    await import(pathToFileURL(file).href);
    console.log(`ok   ${rel}`);
  } catch(err) {
    failed++;
    console.log(`FAIL ${rel}: ${err.message.split('\n')[0]}`);
  }
}

console.log(`${files.length-failed}/${files.length} módulos carregam`);
process.exit(failed ? 1 : 0);
