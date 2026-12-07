/**
 * Gera styles/dark.css a partir de styles/mm.css: cada regra que usa uma cor da paleta
 * clara ganha uma cópia com a cor escura equivalente, só valendo com body.mm3-dark.
 * As cores de destaque (laranja, vermelho, azul, verde, violeta, amarelo) não mudam.
 *
 * Rodar de novo sempre que styles/mm.css mudar:  node tools/tema-escuro.cjs
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'styles/mm.css'), 'utf8');

// cor clara -> cor escura
const MAP = {
  '#363b44':'#d6dae1',  // texto principal
  'black':'#c3c8d0',    // bordas e texto escuro
  '#000':'#c3c8d0',
  '#000000':'#c3c8d0',
  '#ebebeb':'#1f2228',  // fundo
  'white':'#2b2f36',
  '#fff':'#2b2f36',
  '#ffffff':'#2b2f36',
  '#e6e6e6':'#2a2e35',
  '#b5b5b5':'#4a4f58',
  '#aaa':'#7d8590',
  '#a8a8a8':'#5f6672',
  '#999':'#8a919c',
  '#666':'#a3a9b3',
  '#333':'#d0d4da',
  '#7a7971':'#9a988f',
  'rgba(255,255,255,0.2)':'rgba(0, 0, 0, 0.25)',
  'rgba(0,0,0,0.05)':'rgba(255, 255, 255, 0.05)',
  'rgba(255,255,255,0.5)':'rgba(0, 0, 0, 0.35)',
  'rgba(255,255,240,0.8)':'rgba(30, 33, 40, 0.8)',
};

const COLOR_PROPS = /^(color|background|background-color|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|text-shadow|fill|stroke|caret-color|column-rule)$/i;

// Partes da interface do Foundry que o sistema também colore: ficam de fora.
const SKIP_SELECTOR = /#interface|#ui-|#sidebar|#chat-|#navigation|#controls|#hotbar|#players|aside#|section#ui/;

const COLOR_RE = /rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}\b|(?<![-\w])(white|black)(?![-\w])/g;

function mapColor(token) {
  const key = token.toLowerCase().replace(/\s+/g, '');

  return MAP[key] ?? null;
}

// Troca as cores fora de url(...)
function mapValue(value) {
  let changed = false;
  const parts = value.split(/(url\([^)]*\))/i);
  const out = parts.map(part => {
    if(/^url\(/i.test(part)) return part;

    return part.replace(COLOR_RE, token => {
      const mapped = mapColor(token);

      if(!mapped) return token;

      changed = true;

      return mapped;
    });
  }).join('');

  return changed ? out : null;
}

function splitSelectors(text) {
  const list = [];
  let depth = 0;
  let current = '';

  for(const ch of text) {
    if(ch === '(' || ch === '[') depth++;
    if(ch === ')' || ch === ']') depth--;

    if(ch === ',' && depth === 0) {
      list.push(current.trim());
      current = '';
    } else current += ch;
  }

  if(current.trim()) list.push(current.trim());

  return list;
}

function prefix(selector) {
  if(/^body\b/.test(selector)) return selector.replace(/^body/, 'body.mm3-dark');
  if(/^html\b/.test(selector)) return selector.replace(/^html/, 'html body.mm3-dark');

  return `body.mm3-dark ${selector}`;
}

function declarations(body) {
  const out = [];
  // Títulos com sombra sobre a imagem do cabeçalho: mantêm o texto claro e a sombra.
  const headline = /text-shadow/i.test(body);

  for(const decl of body.split(';')) {
    const i = decl.indexOf(':');

    if(i < 0) continue;

    const prop = decl.slice(0, i).trim();
    const value = decl.slice(i+1).trim();

    if(!COLOR_PROPS.test(prop)) continue;
    if(headline && /^(color|text-shadow)$/i.test(prop)) continue;

    const mapped = mapValue(value);

    if(mapped) out.push(`  ${prop}: ${mapped};`);
  }

  return out;
}

// Percorre o CSS (com @media aninhado), devolvendo as regras escuras
function walk(css) {
  const out = [];
  let i = 0;

  while(i < css.length) {
    const open = css.indexOf('{', i);

    if(open < 0) break;

    const head = css.slice(i, open).trim();
    let depth = 1;
    let j = open+1;

    while(j < css.length && depth) {
      if(css[j] === '{') depth++;
      else if(css[j] === '}') depth--;
      j++;
    }

    const body = css.slice(open+1, j-1);

    if(head.startsWith('@media') || head.startsWith('@supports')) {
      const inner = walk(body);

      if(inner.length) out.push(`${head} {\n${inner.join('\n')}\n}`);
    } else if(!head.startsWith('@')) {
      const selectors = splitSelectors(head).filter(s => !SKIP_SELECTOR.test(s));
      const decls = declarations(body);

      if(selectors.length && decls.length) out.push(`${selectors.map(prefix).join(',\n')} {\n${decls.join('\n')}\n}`);
    }

    i = j;
  }

  return out;
}

const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = walk(css);

// Campos e textos de formulário dentro das janelas do sistema
const extra = `
/* Campos das fichas e janelas do sistema */
body.mm3-dark .mm3.sheet .window-content,
body.mm3-dark .mm3-dialog .window-content,
body.mm3-dark .mm3-dialog-mod .window-content {
  background: #1f2228;
  color: #d6dae1;
}
body.mm3-dark .mm3.sheet input:not([type="checkbox"]):not([type="radio"]),
body.mm3-dark .mm3.sheet select,
body.mm3-dark .mm3.sheet textarea {
  background-color: #2b2f36;
  color: #d6dae1;
  border-color: #4a4f58;
}
body.mm3-dark .mm3.sheet select option {
  background: #2b2f36;
  color: #d6dae1;
}
body.mm3-dark .mm3.sheet .editor-content,
body.mm3-dark .mm3.sheet .prosemirror {
  color: #d6dae1;
}
body.mm3-dark .mm3.sheet a {
  color: inherit;
}
body.mm3-dark .mm3.sheet table tr:nth-child(even) {
  background: rgba(255, 255, 255, 0.03);
}
`;

const header = '/* Gerado por tools/tema-escuro.cjs a partir de styles/mm.css. Não editar à mão. */\n';

fs.writeFileSync(path.join(root, 'styles/dark.css'), header+rules.join('\n')+'\n'+extra);
console.log(`styles/dark.css: ${rules.length} regras`);
