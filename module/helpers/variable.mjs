/**
 * Effet Variable (Livre de base) : une réserve de (rang x 5) points répartie entre
 * d'autres pouvoirs. Ceux-ci forment des configurations gardées au "menu", ou une
 * configuration montée sur le moment, supprimée quand on change ou qu'on éteint.
 */
import { syncAttaque } from "./attaques.mjs";
import { VARIABLES } from "./powers-list.mjs";
import { openConstrutor } from "./construtor.mjs";

const SCOPE = 'mm3e-automated';
const TEMP = '__temp';
// Marque les mises à jour faites par ce module, que le verrou laisse passer
const OWN = {mm3Variable:true};

const t = (key, data) => data ? game.i18n.format(`MM3.VARIABLE.${key}`, data) : game.i18n.localize(`MM3.VARIABLE.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

export const isVariable = item => item?.type === 'pouvoir' && VARIABLES.includes(item.getFlag(SCOPE, 'preset'));

const variablesOf = actor => actor?.items.filter(isVariable) ?? [];
const link = item => item.getFlag(SCOPE, 'variable') ?? null;
const parentOf = item => {
  const data = link(item);

  return data?.parent ? item.parent?.items.get(data.parent) ?? null : null;
};
const keyOf = item => {
  const data = link(item);

  return data.temp ? TEMP : (data.config || `#${item.id}`);
};
const childrenOf = parent => parent.parent.items.filter(i => i.type === 'pouvoir' && link(i)?.parent === parent.id);
const activeKey = parent => parent.getFlag(SCOPE, 'variableActive') ?? '';

// Une forme alternative n'a pas de réserve limitée.
const pool = parent => parent.getFlag(SCOPE, 'preset') === 'formaAlternativa' ? Infinity : (Number(parent.system.cout.rang) || 0)*5;
const cost = item => Number(['dynamique', 'alternatif'].includes(item.system.special) ? item.system.cout.total : item.system.cout.totalTheorique) || 0;
const total = items => items.reduce((acc, i) => acc+cost(i), 0);

function configurations(parent) {
  const map = new Map();

  for(const item of childrenOf(parent)) {
    const key = keyOf(item);

    if(!map.has(key)) map.set(key, {key:key, label:key === TEMP ? t('Temporaire') : (link(item).config || item.name), items:[]});

    map.get(key).items.push(item);
  }

  return [...map.values()];
}

async function setActive(items, value) {
  const updates = items.filter(i => i._source.system.activate !== value).map(i => ({_id:i.id, 'system.activate':value}));

  if(updates.length) await items[0].parent.updateEmbeddedDocuments('Item', updates, OWN);
}

async function deleteTemporary(parent) {
  const ids = childrenOf(parent).filter(i => link(i).temp).map(i => i.id);

  if(ids.length) await parent.parent.deleteEmbeddedDocuments('Item', ids, OWN);
}

export async function turnOff(parent) {
  await parent.setFlag(SCOPE, 'variableActive', '');
  await setActive(childrenOf(parent), false);
  await deleteTemporary(parent);
}

export async function activateConfig(parent, key) {
  const config = configurations(parent).find(c => c.key === key);

  if(!config) return;

  const used = total(config.items);

  if(used > pool(parent)) return ui.notifications.warn(t('Depasse', {used:used, max:pool(parent)}));

  await parent.setFlag(SCOPE, 'variableActive', key);
  await setActive(childrenOf(parent).filter(i => keyOf(i) !== key), false);

  if(key !== TEMP) await deleteTemporary(parent);
  if(!parent.system.activate) await parent.update({'system.activate':true}, OWN);

  await setActive(config.items, true);
  await ChatMessage.create({
    speaker:ChatMessage.getSpeaker({actor:parent.parent}),
    content:`<h3>${esc(parent.name)} : ${esc(config.label)}</h3><p>${config.items.map(i => esc(i.name)).join(', ')} (${used}/${pool(parent)})</p>`,
  });
}

// Réserve déjà prise par la configuration d'un pouvoir du Variable, sans lui
export function reserveFor(item) {
  const parent = parentOf(item);

  if(!parent) return null;

  const key = keyOf(item);

  return {used:total(childrenOf(parent).filter(i => keyOf(i) === key && i.id !== item.id)), max:pool(parent)};
}

// Le nouveau pouvoir se monte dans le construtor, puis le menu du Variable revient.
function createPower(parent, config, temp) {
  // Monter de nouveau alors que le montage précédent a servi : on repart de zéro.
  const restart = temp && activeKey(parent) === TEMP;
  const key = temp ? TEMP : config;
  const used = restart || !key ? 0 : total(childrenOf(parent).filter(i => keyOf(i) === key));
  const actor = parent.parent;

  openConstrutor(actor, null, {
    variable:{parent:parent.id, config:config, temp:temp},
    reserve:{used:used, max:pool(parent)},
    before:restart ? () => turnOff(parent) : null,
    after:() => openVariable(actor),
  });
}

function render(parent) {
  const active = activeKey(parent);
  const rows = configurations(parent).map(config => {
    const used = total(config.items);
    const over = used > pool(parent) ? ' style="color:#a00"' : '';
    const names = config.items.map(i => `<a data-action="edit" data-item="${i.id}">${esc(i.name)} <i class="fas fa-pen-to-square"></i></a>`).join(', ');

    return `<li>
      <p><b>${esc(config.label)}</b> <span${over}>${used}/${pool(parent)}</span>${config.key === active ? ` — ${t('Active')}` : ''}<br>${names}</p>
      <button type="button" data-action="activate" data-parent="${parent.id}" data-config="${esc(config.key)}">${t('Activer')}</button>
    </li>`;
  }).join('');

  return `<fieldset>
    <legend>${esc(parent.name)} — ${t('Reserve')} ${pool(parent)}</legend>
    <ul style="list-style:none;padding:0">${rows || `<li>${t('Vide')}</li>`}</ul>
    <input type="text" class="config" data-parent="${parent.id}" placeholder="${t('NomConfig')}" />
    <button type="button" data-action="menu" data-parent="${parent.id}">${t('AjouterMenu')}</button>
    <button type="button" data-action="temp" data-parent="${parent.id}">${t('Monter')}</button>
    <button type="button" data-action="off" data-parent="${parent.id}">${t('Eteindre')}</button>
    ${['imitar', 'metamorfo'].includes(parent.getFlag(SCOPE, 'preset')) ? `<button type="button" data-action="copy" data-parent="${parent.id}">${game.i18n.localize('MM3.APRIMORADO.Copiar')}</button>` : ''}
  </fieldset>`;
}

export function openVariable(actor) {
  const dialog = new Dialog({
    title:t('Titre'),
    content:`<div class="mm3-variable">${variablesOf(actor).map(render).join('')}</div>`,
    buttons:{},
    render:html => {
      html.find('[data-action]').click(async ev => {
        ev.preventDefault();
        const data = ev.currentTarget.dataset;

        if(data.action === 'edit') return actor.items.get(data.item)?.sheet.render(true);

        const parent = actor.items.get(data.parent);

        if(!parent) return;

        const name = String(html.find(`input.config[data-parent="${parent.id}"]`).val() ?? '').trim();

        await dialog.close();

        if(data.action === 'activate') await activateConfig(parent, data.config);
        else if(data.action === 'off') await turnOff(parent);
        else if(data.action === 'copy') {
          await (await import("./effects-extra.mjs")).copyForm(actor, parent);
          openVariable(actor);
        }
        else createPower(parent, data.action === 'menu' ? name : '', data.action === 'temp');
      });
    },
  }, {width:480});

  dialog.render(true);
}

// Choix proposés dans la fenêtre d'un pouvoir pour le rattacher à un Variable
export function loadVariableContext(item) {
  if(item.type !== 'pouvoir' || !item.parent || isVariable(item)) return null;

  const parents = variablesOf(item.parent);

  if(!parents.length) return null;

  return {
    list:Object.fromEntries(parents.map(p => [p.id, p.name])),
    parent:link(item)?.parent ?? '',
    config:link(item)?.config ?? '',
    temp:!!link(item)?.temp,
  };
}

export async function linkPower(item, key, value) {
  if(key === 'parent' && !value) {
    await item.unsetFlag(SCOPE, 'variable');
  } else {
    const data = {parent:'', config:'', temp:false, ...link(item), [key]:value};
    const added = !link(item);

    await item.setFlag(SCOPE, 'variable', data);

    if(added) await item.update({'system.activate':false}, OWN);
  }

  await syncAttaque(item);
}

// Une configuration active qui ne tient plus dans la réserve est éteinte.
async function checkPool(parent) {
  const key = activeKey(parent);

  if(!key) return;

  const used = total(childrenOf(parent).filter(i => keyOf(i) === key));

  if(used <= pool(parent)) return;

  ui.notifications.warn(t('Depasse', {used:used, max:pool(parent)}));
  await parent.setFlag(SCOPE, 'variableActive', '');
  await setActive(childrenOf(parent), false);
}

export function registerVariable() {
  // Bouton sur la ligne du pouvoir Variable dans la fiche, et en haut de sa fenêtre
  Hooks.on('renderActorSheet', (sheet, html) => {
    const actor = sheet.actor;

    if(!actor?.isOwner) return;

    const root = html instanceof HTMLElement ? $(html) : html;

    for(const parent of variablesOf(actor)) {
      root.find(`a.rollPwr[data-id="${parent.id}"]`).each((i, el) => {
        const button = $(`<a class="mm3-variable-open" title="${esc(t('Titre'))}" style="margin-left:6px;white-space:nowrap"><i class="fas fa-shuffle"></i> ${esc(t('Abrir'))}</a>`);

        button.on('click', ev => {
          ev.preventDefault();
          ev.stopPropagation();
          openVariable(actor);
        });
        $(el).after(button);
      });
    }
  });

  Hooks.on('getItemSheetHeaderButtons', (sheet, buttons) => {
    const item = sheet.item;

    if(!isVariable(item) || !item.parent || !item.isOwner) return;

    buttons.unshift({class:'mm3-variable', icon:'fas fa-shuffle', label:t('Titre'), onclick:() => openVariable(item.parent)});
  });

  // Un pouvoir du Variable ne s'allume que par sa configuration.
  Hooks.on('preUpdateItem', (item, changes, options) => {
    if(options.mm3Variable || foundry.utils.getProperty(changes, 'system.activate') !== true) return;

    const parent = parentOf(item);

    if(parent && activeKey(parent) !== keyOf(item)) {
      ui.notifications.warn(t('Verrou'));
      return false;
    }
  });

  Hooks.on('updateItem', async (item, changes, options, userId) => {
    if(userId !== game.user.id || !item.parent) return;

    if(isVariable(item)) {
      if(foundry.utils.getProperty(changes, 'system.activate') === false && activeKey(item)) await turnOff(item);
      else if(foundry.utils.hasProperty(changes, 'system.cout')) await checkPool(item);

      return;
    }

    if(!link(item)) return;

    if(foundry.utils.hasProperty(changes, 'system.activate')) await syncAttaque(item);

    const parent = parentOf(item);

    if(parent) await checkPool(parent);
  });

  // Le Variable disparaît : le montage temporaire aussi, le menu redevient ordinaire.
  Hooks.on('deleteItem', async (item, options, userId) => {
    if(userId !== game.user.id || !isVariable(item) || !item.parent) return;

    const actor = item.parent;
    const children = actor.items.filter(i => link(i)?.parent === item.id);
    const temps = children.filter(i => link(i).temp).map(i => i.id);

    if(temps.length) await actor.deleteEmbeddedDocuments('Item', temps, OWN);

    for(const child of children.filter(i => !link(i).temp)) await child.unsetFlag(SCOPE, 'variable');
  });
}
