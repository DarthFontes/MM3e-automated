/**
 * Roda todos os testes desta pasta, cada um num processo próprio.
 * Uso:  node tools/testes/rodar.mjs   (no VS Code sem node: ELECTRON_RUN_AS_NODE=1 "…/Code.exe" tools/testes/rodar.mjs)
 */
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
let failed = 0;

for(const file of readdirSync(dir).filter(f => f.endsWith('.test.mjs'))) {
  const run = spawnSync(process.execPath, [path.join(dir, file)], {encoding:'utf8', env:process.env});

  console.log(`${run.status === 0 ? 'ok  ' : 'FAIL'} ${file}\n${run.stdout}${run.status === 0 ? '' : run.stderr}`.trimEnd());
  if(run.status !== 0) failed++;
}

process.exit(failed ? 1 : 0);
