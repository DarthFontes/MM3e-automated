/**
 * Tutorial do sistema. O texto vive em MM3.TUTORIAL (nos cinco idiomas) e é montado na hora,
 * então cada usuário lê no próprio idioma e sempre na versão instalada.
 *
 *  - Botão "Tutorial" no diretório de Diários (todos) e game.mm3.openTutorial().
 *  - O mestre pode salvar o tutorial como Diário (no idioma dele, legível por todos).
 *  - Uma única vez por navegador, um aviso aponta para o botão.
 *
 * No texto, [[Grupo.Chave]] vira o nome que a própria interface usa naquele idioma
 * (botão, aba, condição, vantagem...), para o tutorial nunca divergir da tela.
 */
const SCOPE = 'mm3e-automated';

// Ordem das seções; o texto de cada uma é MM3.TUTORIAL.<id>.Titre / .Texto
export const SECTIONS = ['inicio', 'ficha', 'poderes', 'vantagens', 'ataques', 'area', 'condicoes', 'combate', 'regras', 'limites', 'biblioteca', 'opcoes', 'idiomas'];

const t = (key, data) => data ? game.i18n.format(`MM3.TUTORIAL.${key}`, data) : game.i18n.localize(`MM3.TUTORIAL.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

// Os grupos ACTOR e ITEM ficam fora do grupo MM3 nos arquivos de idioma
export const keyOf = key => /^(ACTOR|ITEM)\./.test(key) ? key : `MM3.${key}`;

export function expand(html) {
  return String(html).replace(/\[\[([A-Za-z0-9_.]+)\]\]/g, (match, key) => `<b>${esc(game.i18n.localize(keyOf(key)))}</b>`);
}

export function sections() {
  return SECTIONS.map(id => ({id:id, title:t(`${id}.Titre`), html:expand(t(`${id}.Texto`))}));
}

function pageHTML(list) {
  return `<div class="mm3-tutorial">
    <nav aria-label="${esc(t('Indice'))}">${list.map(s => `<a data-go="${s.id}">${esc(s.title)}</a>`).join('')}</nav>
    <div class="texto">${list.map(s => `<section id="mm3-tut-${s.id}"><h3>${esc(s.title)}</h3>${s.html}</section>`).join('')}</div>
  </div>`;
}

export async function saveJournal() {
  const list = sections();
  const entry = await JournalEntry.create({
    name:t('Titre'),
    pages:list.map((s, i) => ({name:s.title, type:'text', sort:(i+1)*100000, text:{content:s.html, format:CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML}})),
    ownership:{default:CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER},
  });

  ui.notifications.info(t('Salvo', {name:entry.name}));
  entry.sheet.render(true);

  return entry;
}

export function openTutorial(section) {
  const list = sections();
  const buttons = {};

  if(game.user.isGM) buttons.diario = {icon:'<i class="fas fa-book-open"></i>', label:t('Diario'), callback:() => saveJournal()};

  buttons.fechar = {label:t('Fechar')};

  new Dialog({
    title:t('Titre'),
    content:pageHTML(list),
    buttons:buttons,
    default:'fechar',
    render:html => {
      const root = html instanceof HTMLElement ? html : html[0];
      const box = root.querySelector('.texto');
      const links = [...root.querySelectorAll('nav a')];
      const mark = id => links.forEach(a => a.classList.toggle('ativo', a.dataset.go === id));
      const go = id => {
        const target = root.querySelector(`#mm3-tut-${id}`);

        if(!target) return;

        box.scrollTo({top:target.offsetTop, behavior:'smooth'});
        mark(id);
      };

      links.forEach(a => a.addEventListener('click', () => go(a.dataset.go)));

      // O índice acompanha a leitura
      box.addEventListener('scroll', () => {
        const current = [...box.querySelectorAll('section')].filter(s => s.offsetTop <= box.scrollTop+20).pop();

        mark(current ? current.id.replace('mm3-tut-', '') : list[0].id);
      });

      mark(list[0].id);

      if(section) setTimeout(() => go(section), 50);
    },
  }, {width:820, resizable:true, classes:['mm3-janela', 'mm3-tutorial-janela']}).render(true);
}

export function registerTutorial() {
  game.settings.register(SCOPE, 'tutorialVisto', {scope:'client', config:false, type:Boolean, default:false});

  game.mm3.openTutorial = openTutorial;

  Hooks.on('renderJournalDirectory', (app, html) => {
    const root = html instanceof HTMLElement ? html : html?.[0];

    if(!root || root.querySelector('button.mm3-tutorial-open')) return;

    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'mm3-tutorial-open';
    button.innerHTML = `<i class="fas fa-circle-question"></i> ${esc(t('Botao'))}`;
    button.addEventListener('click', () => openTutorial());

    (root.querySelector('.directory-footer') ?? root).append(button);
  });

  // Uma vez por navegador, para quem nunca viu
  Hooks.once('ready', () => {
    if(game.settings.get(SCOPE, 'tutorialVisto')) return;

    ui.notifications.info(t('Aviso'));
    game.settings.set(SCOPE, 'tutorialVisto', true);
  });
}
