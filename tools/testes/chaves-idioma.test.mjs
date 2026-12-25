import { check, finish } from "./preparo.mjs";
import fs from "node:fs";
import path from "node:path";

// Toda chave literal passada a game.i18n.localize/format existe no ptbr (pega chave no grupo errado)
const lang = JSON.parse(fs.readFileSync(path.resolve("lang/ptbr.json"), "utf8"));
const has = key => key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), lang) !== undefined;
const files = [];
const walk = dir => { for(const e of fs.readdirSync(dir, {withFileTypes:true})) { const p = path.join(dir, e.name); if(e.isDirectory()) walk(p); else if(p.endsWith('.mjs')) files.push(p); } };

walk(path.resolve("module"));

const missing = [];

for(const file of files) {
  const text = fs.readFileSync(file, "utf8");

  for(const m of text.matchAll(/i18n\.(?:localize|format)\(\s*['"](MM3\.[A-Za-z0-9_.]+)['"]/g)) if(!has(m[1])) missing.push(`${path.basename(file)}: ${m[1]}`);
}

check(missing, [], 'chaves de idioma literais existem no ptbr');
finish('chaves-idioma');
