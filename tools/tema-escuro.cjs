/**
 * Gera styles/dark.css a partir de styles/mm.css: cada regra que usa uma cor da paleta
 * clara ganha uma cópia com a cor escura equivalente, só valendo com body.mm3-dark.
 * As cores de destaque (laranja, vermelho, azul, verde, violeta, amarelo) não mudam.
 * Os botões (borda em relevo) usam uma paleta própria, e o cabeçalho do personagem
 * tem visual escrito à mão no fim deste arquivo.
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

// Botões: gradiente escuro, texto claro, relevo discreto
const BUTTON_MAP = {
  '#363b44':'#e3e6ea',
  'white':'#3d434d',
  '#e6e6e6':'#2a2e35',
  '#aaa':'#5a616d',
  '#999':'#4a505b',
  '#666':'#121418',
  '#a8a8a8':'#8a919c',
  'rgba(255,255,255,0.2)':'rgba(255, 255, 255, 0.08)',
  'rgba(0,0,0,0.05)':'rgba(0, 0, 0, 0.4)',
};
const BUTTON_BG = 'linear-gradient(180deg, #3d434d, #2a2e35)';

const COLOR_PROPS = /^(color|background|background-color|background-image|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|text-shadow|fill|stroke|caret-color|column-rule)$/i;

// Partes da interface do Foundry que o sistema também colore: ficam de fora.
const SKIP_SELECTOR = /#interface|#ui-|#sidebar|#chat-|#navigation|#controls|#hotbar|#players|aside#|section#ui/;

// Cabeçalho do personagem: visual próprio no fim (os botões Abrir/Fechar todos seguem o gerador).
const CUSTOM_SELECTOR = /div\.personnage header\.sheet-header|div\.personnage div\.totalpp(?! div\.btnOC)/;

const COLOR_RE = /rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}\b|(?<![-\w])(white|black)(?![-\w])/g;

function mapColor(token, button) {
  const key = token.toLowerCase().replace(/\s+/g, '');

  return (button ? BUTTON_MAP[key] : null) ?? MAP[key] ?? null;
}

// Troca as cores fora de url(...)
function mapValue(value, button) {
  let changed = false;
  const parts = value.split(/(url\([^)]*\))/i);
  const out = parts.map(part => {
    if(/^url\(/i.test(part)) return part;

    return part.replace(COLOR_RE, token => {
      const mapped = mapColor(token, button);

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

const isButton = body => /border-style:\s*outset/i.test(body);

// Variação de um botão (.selected, :hover, .active, ícone): tira um final por vez e procura a base
function isButtonVariant(sel, buttons) {
  let current = sel.replace(/ i$/, '');

  while(true) {
    if(buttons.has(current)) return true;

    const next = current.replace(/(\.[\w-]+|:[\w-]+)$/, '');

    if(next === current) return false;

    current = next;
  }
}

function declarations(body, button, base) {
  const out = [];
  // Títulos com sombra sobre a imagem do cabeçalho: mantêm o texto claro e a sombra.
  const headline = /text-shadow/i.test(body) && !button;

  for(const decl of body.split(';')) {
    const i = decl.indexOf(':');

    if(i < 0) continue;

    const prop = decl.slice(0, i).trim();
    const value = decl.slice(i+1).trim();

    if(!COLOR_PROPS.test(prop)) continue;
    if(headline && /^(color|text-shadow)$/i.test(prop)) continue;

    const mapped = mapValue(value, button);

    if(mapped) out.push(`  ${prop}: ${mapped};`);
  }

  // Botão sem fundo próprio (abas, Adicionar): ganha o mesmo gradiente dos outros
  if(base && !/background/i.test(body)) out.push(`  background-image: ${BUTTON_BG};`);

  return out;
}

// Percorre o CSS (com @media aninhado), chamando fn(head, body) em cada regra
function each(css, fn, wrap) {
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
      const inner = each(body, fn, wrap);

      if(inner.length) out.push(`${head} {\n${inner.join('\n')}\n}`);
    } else if(!head.startsWith('@')) {
      const rule = fn(head, body);

      if(rule) out.push(rule);
    }

    i = j;
  }

  return out;
}

const css = source.replace(/\/\*[\s\S]*?\*\//g, '');

// Primeira passada: seletores que são botões
const buttons = new Set();

each(css, (head, body) => {
  if(isButton(body)) splitSelectors(head).forEach(s => buttons.add(s));
});

// Segunda passada: as regras escuras
const rules = each(css, (head, body) => {
  const selectors = splitSelectors(head).filter(s => !SKIP_SELECTOR.test(s) && !CUSTOM_SELECTOR.test(s));

  if(!selectors.length) return null;

  const base = isButton(body);
  const button = base || selectors.every(s => isButtonVariant(s, buttons));
  const decls = declarations(body, button, base);

  return decls.length ? `${selectors.map(prefix).join(',\n')} {\n${decls.join('\n')}\n}` : null;
});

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
body.mm3-dark .mm3.sheet select option,
body.mm3-dark .mm3.sheet select optgroup,
body.mm3-dark .window-app select option,
body.mm3-dark .window-app select optgroup,
body.mm3-dark div.dialog-edit select option,
body.mm3-dark div.dialog-edit select optgroup,
body.mm3-dark .mm3-dialog select option,
body.mm3-dark .mm3-dialog-mod select option {
  background-color: #2b2f36;
  color: #d6dae1;
}
body.mm3-dark .mm3-dialog-ligado .lig-row {
  border-color: #4a4f58;
}
body.mm3-dark .window-app select option:checked,
body.mm3-dark div.dialog-edit select option:checked {
  background-color: #3a6fb0;
  color: #fff;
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

/* Cabeçalho do personagem */
body.mm3-dark div.personnage header.sheet-header {
  background: linear-gradient(120deg, rgba(224, 172, 0, 0.22), rgba(218, 58, 47, 0.18) 70%), url("../assets/fundo-pontos.svg") #22252b;
  background-blend-mode: normal, soft-light;
  border-color: #3a3f48;
  border-bottom: 3px solid #E0AC00;
}
body.mm3-dark div.personnage header.sheet-header > input.identite {
  background: linear-gradient(60deg, #E0AC00 55%, rgba(224, 172, 0, 0) 90%);
  color: #1b1d22;
  border-bottom: none;
}
body.mm3-dark div.personnage header.sheet-header > input.identite::placeholder {
  color: #1b1d22;
}
body.mm3-dark div.personnage header.sheet-header > input.hero {
  background: none;
  color: #f4f5f7;
  text-shadow: 3px 3px 0px #DA3A2F, 1px 1px 0px #000;
}
body.mm3-dark div.personnage header.sheet-header > input.hero::placeholder {
  color: #f4f5f7;
}
body.mm3-dark div.personnage header.sheet-header > input[type=number] {
  background: #15171b;
  color: #E0AC00;
  border: 2px solid #E0AC00;
  border-radius: 10px;
}
body.mm3-dark div.personnage header.sheet-header div.block {
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  color: #c3c8d0;
}
body.mm3-dark div.personnage header.sheet-header div.block > span {
  background: rgba(224, 172, 0, 0.12);
  color: #E0AC00;
  border: 1px solid rgba(224, 172, 0, 0.5);
}
body.mm3-dark div.personnage header.sheet-header div.block label input {
  background: #15171b;
  color: #e3e6ea;
  border: none;
  border-bottom: 1px solid rgba(224, 172, 0, 0.6);
}

/* Barra dos pontos de poder */
body.mm3-dark div.personnage div.totalpp {
  background: #15171b;
  color: #d6dae1;
  border-bottom: 1px solid #3a3f48;
}
body.mm3-dark div.personnage div.totalpp details summary::before {
  border-color: #8a919c;
}
body.mm3-dark div.personnage div.totalpp details summary span.score,
body.mm3-dark div.personnage div.totalpp details summary span.max,
body.mm3-dark div.personnage div.totalpp details div.line span.score,
body.mm3-dark div.personnage div.totalpp details div.line input {
  background: #2b2f36;
  color: #e3e6ea;
  border: none;
  border-bottom: 1px solid rgba(224, 172, 0, 0.6);
}
body.mm3-dark div.personnage div.totalpp details summary span.red {
  color: #fe1611;
}
body.mm3-dark div.personnage div.totalpp details[open] summary {
  border-bottom: 1px dashed rgba(255, 255, 255, 0.2);
}

/* Chat: letras brancas (a faixa de graduação continua clara, com texto escuro) */
body.mm3-dark .chat-message,
body.mm3-dark .chat-message :not(h4.rank):not(h4.rank *):not(h4.formula):not(h4.formula *) {
  color: #fff;
}
body.mm3-dark .chat-message a {
  color: #ffd75e;
}

/* Avisos de limite, condições e contadores: vermelho e verde mais claros no fundo escuro */
body.mm3-dark .mm3-bad,
body.mm3-dark .mm3-over-row {
  color: #ff8a80;
}
body.mm3-dark .mm3-ok {
  color: #81c995;
}
body.mm3-dark .mm3-cond-resumo {
  border-color: #ff8a80;
}
body.mm3-dark .mm3-over-row {
  background: rgba(255, 90, 80, 0.18);
}
body.mm3-dark .mm3-badge {
  background: #d9453a;
  color: #fff;
}
body.mm3-dark div.personnage section.sheet-body div.informations div.complications textarea.cpl-desc {
  background: transparent;
}

/* Cartões de rolagem: textos discretos mais claros e destaque dourado do crítico */
body.mm3-dark .mm3-roll h4.formula,
body.mm3-dark .mm3-rollpwr h4.formula,
body.mm3-dark .mm3-roll div.dataAttack,
body.mm3-dark .mm3-roll div.dataAttack div.inner span {
  color: #9aa3b2;
}
body.mm3-dark .mm3-roll h4.result.critique {
  background: linear-gradient(180deg, #7a5a00, #9a7400);
  color: #fff3c4;
}
body.mm3-dark .mm3-roll h4.attack:not(.ok):not(.ko) {
  background: rgba(255, 255, 255, 0.08);
}

/* Janelas e abas novas: bordas e fundos suaves visíveis no escuro */
body.mm3-dark .mm3-janela fieldset,
body.mm3-dark .mm3-janela input[type=text],
body.mm3-dark .mm3-janela input[type=number],
body.mm3-dark .mm3-janela select,
body.mm3-dark .mm3-janela textarea {
  border-color: rgba(255, 255, 255, 0.28);
}
body.mm3-dark .mm3-janela .mm3-variable li,
body.mm3-dark .mm3-cond {
  background: rgba(255, 255, 255, 0.07);
}
body.mm3-dark .mm3-limites td {
  border-bottom-color: rgba(255, 255, 255, 0.14);
}
body.mm3-dark .mm3-cond-remove {
  color: #ff8a80;
}
body.mm3-dark .mm3-janela a[data-action],
body.mm3-dark .mm3-janela a.chooseFeatures {
  color: #8db4ee;
}

/* Editor de ataque: campos e rótulos legíveis */
body.mm3-dark div.dialog-edit section.window-content section.body label span,
body.mm3-dark div.dialog-edit section.window-content section.body div.repeat div.data div.value span {
  color: #d6dae1;
}
body.mm3-dark div.dialog-edit section.window-content section.body input[type=number],
body.mm3-dark div.dialog-edit section.window-content section.body select {
  background: #2a2e35;
  color: #f1f3f6;
  border-color: #6b7380;
}
body.mm3-dark div.dialog-edit section.window-content section.body input:disabled,
body.mm3-dark div.dialog-edit section.window-content section.body select:disabled {
  background: #343942;
  color: #c3c8d0;
}
body.mm3-dark div.dialog-edit section.window-content section.body div.repeat {
  background: #262a31;
  border-color: rgba(255, 255, 255, 0.25);
}
body.mm3-dark div.dialog-edit section.window-content section.body div.repeat header {
  background: #274064;
  color: #fefefe;
}
body.mm3-dark div.dialog-edit section.window-content section.body div.repeat header i::before {
  border-color: #fefefe;
  color: #fefefe;
}
body.mm3-dark div.dialog-edit section.window-content section.body div.repeat div.data div.line {
  border-bottom-color: rgba(255, 255, 255, 0.14);
}
body.mm3-dark div.dialog-edit section.window-content section.body div.repeat div.data div.line:nth-child(even) {
  background: rgba(255, 255, 255, 0.05);
}
body.mm3-dark div.dialog-edit section.window-content section.body div.repeat div.data span.header {
  color: #8db4ee;
}
body.mm3-dark div.dialog-edit section.window-content section.body div.repeat div.data div.status span {
  background: #343942;
  color: #f1f3f6;
  border-color: #ff8a80;
}
body.mm3-dark div.dialog-edit section.window-content section.header input::placeholder {
  color: rgba(255, 255, 255, 0.6);
}

/* Cartões de chat e janela Ligado: bordas e fundos translúcidos que sumiam no escuro */
body.mm3-dark .mm3-msgdata {
  border-color: rgba(255, 255, 255, 0.28);
}
body.mm3-dark .mm3-roll h4.tgtName,
body.mm3-dark .mm3-msgdata span.text {
  border-color: rgba(255, 255, 255, 0.16);
}
body.mm3-dark .mm3-rollpwr div.dice-tooltip {
  background: rgba(255, 255, 255, 0.07);
}
body.mm3-dark .mm3-dialog-ligado .lig-row {
  border-color: #5a616d;
}
body.mm3-dark .mm3-dialog-ligado .lig-row.lig-off {
  opacity: 0.6;
}

/* Botões de talentos no chat (Defletir etc.) e o título do poder, legíveis no escuro */
body.mm3-dark .chat-message button.mm3-talent-btn {
  background: #343942;
  color: #f1f3f6;
  border: 1px solid #5f6672;
}
body.mm3-dark .chat-message button.mm3-talent-btn:hover {
  background: #4a515c;
}
body.mm3-dark div.pouvoir input.systemEffect::placeholder {
  color: #2a2e35;
  opacity: 1;
}

/* Cartão de salvamento no tema escuro */
body.mm3-dark .mm3-save-row {
  border-color: #5a616d;
  background: rgba(255, 255, 255, 0.06);
}
body.mm3-dark .mm3-save-row img.mm3-save-img {
  border-color: #7d8590;
}
body.mm3-dark .mm3-save-row .mm3-save-result.ok {
  color: #81c784;
}
body.mm3-dark .mm3-save-row .mm3-save-result.ko {
  color: #ff8a80;
}

/* Aba ativa um pouco mais clara */
body.mm3-dark div.personnage section.sheet-body nav.tabs a.active {
  background-image: linear-gradient(180deg, #4a515c, #333840);
}
`;

const header = '/* Gerado por tools/tema-escuro.cjs a partir de styles/mm.css. Não editar à mão. */\n';

fs.writeFileSync(path.join(root, 'styles/dark.css'), header+rules.join('\n')+'\n'+extra);
console.log(`styles/dark.css: ${rules.length} regras, ${buttons.size} seletores de botão`);
