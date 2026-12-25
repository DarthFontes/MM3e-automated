import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { check, finish } from "./preparo.mjs";

const require = createRequire(import.meta.url);
const {ORDER} = require("../tutorial-conteudo.cjs");
const source = readFileSync(new URL("../../module/helpers/tutorial.mjs", import.meta.url), "utf8");

// A lista de seções do módulo é a mesma do conteúdo
const declared = /SECTIONS = \[([^\]]*)\]/.exec(source)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1));
check(declared, ORDER, 'seções do módulo = seções do conteúdo');

const walk = (object, path) => path.split('.').reduce((o, k) => o?.[k], object);
const keyPath = key => /^(ACTOR|ITEM)\./.test(key) ? key : `MM3.${key}`;

const placeholders = {};

for(const id of ['ptbr', 'en', 'es', 'fr', 'it']) {
  const lang = JSON.parse(readFileSync(new URL(`../../lang/${id}.json`, import.meta.url), "utf8"));
  const group = lang.MM3.TUTORIAL;

  for(const key of ['Titre', 'Botao', 'Indice', 'Fechar', 'Diario', 'Salvo', 'Aviso']) check(typeof group?.[key] === 'string' && group[key].length > 0, true, `${id}: ${key} preenchido`);

  for(const section of ORDER) {
    const data = group?.[section];

    check(Boolean(data?.Titre && data?.Texto), true, `${id}: seção ${section} completa`);

    const keys = [...String(data?.Texto).matchAll(/\[\[([A-Za-z0-9_.]+)\]\]/g)].map(m => m[1]);

    for(const key of keys) {
      const value = walk(lang, keyPath(key).replace(/^MM3\./, 'MM3.'));

      check(typeof value === 'string', true, `${id}: [[${key}]] existe no idioma`);
    }

    // Mesmo conjunto de nomes de interface em todos os idiomas
    const set = [...new Set(keys)].sort().join(',');

    placeholders[section] ??= set;
    check(set, placeholders[section], `${id}: ${section} usa os mesmos [[nomes]] do português`);
  }
}

finish('tutorial');
