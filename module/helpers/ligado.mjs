/**
 * Extra Ligado: dois ou mais efeitos funcionam como um só. Depois que o ataque do poder
 * com Ligado acerta (um único teste de ataque), os demais efeitos ligados entram juntos,
 * cada um com os botões do seu próprio salvamento.
 */
import { modsOf } from "./modifiers-list.mjs";
import { extrasOf, afterEffect, postSave } from "./attack-extras.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.LIGADO.${key}`, data) : game.i18n.localize(`MM3.LIGADO.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

export const hasLink = item => item?.type === 'pouvoir' && modsOf(item).some(m => m.id === 'ligado');

// Poderes ligados ao poder, que não podem ser o próprio nem estar ligados em cadeia
export function linkedIds(item) {
  return hasLink(item) ? (item.getFlag(SCOPE, 'ligados') ?? []).filter(id => id !== item.id) : [];
}

const ACTION_ORDER = {simple:4, mouvement:3, libre:2, reaction:1, aucune:0};
const cap = text => text ? text.charAt(0).toUpperCase()+text.slice(1) : '';
const actionName = key => game.i18n.localize(`MM3.POUVOIR.ACTION.${cap(key)}`);
const rangeName = key => game.i18n.localize(`MM3.POUVOIR.PORTEE.${cap(key)}`);

// Poder que já tem este como efeito ligado
export const groupOwner = (actor, id, except) => actor?.items?.find?.(i => i.id !== except && hasLink(i) && linkedIds(i).includes(id)) ?? null;

// Efeitos Alternativos diferentes não podem ser ligados
const isAlternative = item => item.system?.special === 'alternatif' || item.system?.special === 'dynamique' || item.system?.hasAlternativeExtra;

// Tipos de efeito (dano, aflição) dos ataques do poder
function kindsOf(item) {
  const kinds = new Set();

  for(const a of Object.values(item.actor?.system?.attaque ?? {})) {
    if((a.links?.pwr || a.auto) !== item.id) continue;
    if(a.isDmg) kinds.add('dmg');
    if(a.isAffliction) kinds.add('affliction');
  }

  return [...kinds].sort().join();
}

/**
 * Motivo pelo qual o poder não pode ser ligado ao principal (chave de MM3.LIGADO.Por), ou null.
 */
export function linkProblem(main, other) {
  if(other.id === main.id) return 'Si';
  if(isAlternative(main) || isAlternative(other)) return 'Alternativo';
  if(main.system?.portee !== other.system?.portee) return 'Alcance';

  const kind = kindsOf(main);

  if(kind && kind === kindsOf(other)) return 'Mesmo';
  if(hasLink(other) && linkedIds(other).length) return 'Cadeia';
  if(groupOwner(main.actor, other.id, main.id)) return 'Ocupado';

  return null;
}

// Ação mais longa, alcance comum e custo do conjunto
export function groupSummary(items) {
  const action = items.map(i => i.system?.action ?? 'aucune').reduce((a, b) => (ACTION_ORDER[b] ?? 0) > (ACTION_ORDER[a] ?? 0) ? b : a, 'aucune');

  return {
    count:items.length,
    action:action,
    range:items[0]?.system?.portee ?? 'personnelle',
    cost:items.reduce((sum, i) => sum+(Number(i.system?.cout?.total) || 0), 0),
  };
}

export function summaryText(items) {
  const s = groupSummary(items);

  return t('Resumo', {count:s.count, cost:s.cost, action:actionName(s.action), range:rangeName(s.range)});
}

// Dado da ficha: o resumo do conjunto, ou null se o poder não tiver o extra
export function ligadoContext(item) {
  if(!hasLink(item) || !item.actor) return null;

  const members = linkedIds(item).map(id => item.actor.items.get(id)).filter(Boolean);
  const owner = groupOwner(item.actor, item.id, item.id);

  return {
    resumo:owner ? t('Membro', {main:owner.name}) : members.length ? summaryText([item, ...members]) : t('Nenhum'),
    names:members.map(i => i.name).join(', '),
  };
}

export async function setLinkedList(item, ids) {
  await item.setFlag(SCOPE, 'ligados', [...new Set(ids)].filter(id => id !== item.id));
}

/**
 * Menu para montar os efeitos ligados: lista os poderes da ficha, bloqueia os que as
 * regras proíbem e mostra o resumo do conjunto (ação mais longa, alcance comum, custo).
 */
export function openLigado(item) {
  const actor = item.actor;

  if(!hasLink(item) || !actor) return;

  const owner = groupOwner(actor, item.id, item.id);

  if(owner) return ui.notifications.warn(t('Membro', {main:owner.name}));

  const chosen = new Set(linkedIds(item));
  const rows = actor.items.filter(i => i.type === 'pouvoir' && i.id !== item.id).map(i => {
    const problem = linkProblem(item, i);
    const checked = chosen.has(i.id) && !problem;

    return `<label class="lig-row ${problem ? 'lig-off' : ''}" data-id="${i.id}">
      <input type="checkbox" class="lig-chk" value="${i.id}" ${checked ? 'checked' : ''} ${problem ? 'disabled' : ''}>
      <span class="lig-name">${esc(i.name)}</span>
      <span class="lig-info">${esc(actionName(i.system.action))} · ${esc(rangeName(i.system.portee))} · ${Number(i.system.cout.total) || 0}</span>
      ${problem ? `<span class="lig-why">${esc(t('Por.'+problem))}</span>` : ''}
    </label>`;
  }).join('');
  const data = Object.fromEntries(actor.items.filter(i => i.type === 'pouvoir').map(i => [i.id, {action:i.system.action ?? 'aucune', cost:Number(i.system.cout.total) || 0}]));
  const content = `<div class="mm3-ligado">
    <p class="lig-dica">${esc(t('Dica'))}</p>
    <div class="lig-lista">${rows || `<p>${esc(t('SemPoderes'))}</p>`}</div>
    <p class="lig-resumo"></p>
  </div>`;

  new Dialog({
    title:t('TituloMenu', {name:item.name}),
    content:content,
    buttons:{
      ok:{
        icon:'<i class="fas fa-link"></i>',
        label:t('Salvar'),
        callback:async html => {
          const ids = html.find('.lig-chk:checked').map((_, el) => el.value).get();

          await setLinkedList(item, ids);
        },
      },
      cancel:{icon:'<i class="fas fa-times"></i>', label:t('Cancelar')},
    },
    default:'ok',
    render:html => {
      const refresh = () => {
        const ids = html.find('.lig-chk:checked').map((_, el) => el.value).get();
        const list = [item.id, ...ids];
        const action = list.map(id => id === item.id ? (item.system.action ?? 'aucune') : data[id].action).reduce((a, b) => (ACTION_ORDER[b] ?? 0) > (ACTION_ORDER[a] ?? 0) ? b : a, 'aucune');
        const cost = list.reduce((sum, id) => sum+(id === item.id ? Number(item.system.cout.total) || 0 : data[id].cost), 0);

        html.find('.lig-resumo').text(t('Resumo', {count:list.length, cost:cost, action:actionName(action), range:rangeName(item.system.portee)}));
      };

      html.find('.lig-chk').change(refresh);
      refresh();
    },
  }, {classes:['dialog', 'mm3-dialog', 'mm3-dialog-ligado'], width:520}).render(true);
}

const powerOf = (actor, atk) => actor?.items?.get?.(atk?.links?.pwr || atk?.auto);

// Um efeito ligado a outro não pode ser usado sozinho
export function blockedAlone(actor, atk) {
  const item = powerOf(actor, atk);
  const owner = item ? groupOwner(actor, item.id, item.id) : null;

  if(!owner) return false;

  ui.notifications.warn(t('Sozinho', {name:item.name, main:owner.name}));

  return true;
}

// Marca do conjunto: os salvamentos do mesmo tipo usam um único dado
export function groupStamp(actor, atk) {
  const item = powerOf(actor, atk);

  return item && linkedIds(item).length ? {ligadoGroup:foundry.utils.randomID()} : {};
}

const dieKey = (group, type) => `${group}_${type}`;

export function sharedDie(actor, group, type) {
  const value = actor?.getFlag?.(SCOPE, 'ligadoDados')?.[dieKey(group, type)];

  return value === undefined || value === null ? null : Number(value);
}

export async function rememberDie(actor, group, type, die) {
  const current = actor?.getFlag?.(SCOPE, 'ligadoDados') ?? {};
  const update = {[`flags.${SCOPE}.ligadoDados.${dieKey(group, type)}`]:die};

  for(const key of Object.keys(current).slice(0, -7)) update[`flags.${SCOPE}.ligadoDados.-=${key}`] = null;

  try { await actor.update(update); } catch(e) { /* sem permissão: cada salvamento rola o seu */ }
}

// Ataques da ficha que pertencem aos poderes ligados ao poder deste ataque
export function linkedAttacks(actor, atk) {
  const ids = linkedIds(powerOf(actor, atk));

  if(!ids.length) return {attacks:[], others:[]};

  const attacks = Object.values(actor.system.attaque ?? {}).filter(a => a._id !== atk._id && ids.includes(a.links?.pwr || a.auto));
  const covered = new Set(attacks.map(a => a.links?.pwr || a.auto));
  const others = ids.map(id => actor.items.get(id)).filter(i => i && !covered.has(i.id));

  return {attacks, others};
}

// Botões de salvamento de um ataque ligado, como os do ataque principal
export function buttonsOf(a, str, target, objet) {
  const direct = !a.links?.pwr && !a.links?.ability;
  const both = a.isDmg && a.isAffliction;
  const list = [];

  for(const [kind, flag] of [['dmg', 'isDmg'], ['affliction', 'isAffliction']]) {
    if(!a[flag]) continue;

    const save = a.save[kind];

    if(objet && save.type !== 'robustesse') continue;

    const base = direct || both ? Number(save.effet) : Number(a.effet);

    list.push({typeAtk:kind, target:target, saveType:save.type, vs:base+Number(str.effet)+Number(save.defense)});
  }

  return list;
}

/**
 * Depois do acerto do efeito principal: os efeitos ligados chegam ao mesmo alvo,
 * sem novo teste de ataque.
 */
export async function postLinked(actor, {atk, str, target, objet, group}) {
  const {attacks, others} = linkedAttacks(actor, atk);

  if(!attacks.length && !others.length) return;

  const strData = typeof str === 'string' ? JSON.parse(str) : str;
  const main = powerOf(actor, atk);
  const members = linkedIds(main).map(id => actor.items.get(id)).filter(Boolean);
  const seen = new Set(buttonsOf(atk, strData, target, objet).map(b => b.saveType));

  for(const a of attacks) {
    const btn = buttonsOf(a, strData, target, objet);

    if(!btn.length) continue;

    const extras = extrasOf(actor, a);
    const json = JSON.stringify({...a, extras:extras, ligadoGroup:group});
    const name = `${a.label} — ${t('Ligado')}`;
    const same = btn.some(b => seen.has(b.saveType));

    btn.forEach(b => seen.add(b.saveType));

    await postSave(actor, {name:name, btn:btn, atk:json, str:JSON.stringify(strData), target:target, text:same ? t('MesmoSalvamento') : ''});
    await afterEffect(actor, {extras:extras, name:name, btn:btn, atk:json, str:JSON.stringify(strData), target:target});
  }

  // Resumo do conjunto: ação mais longa e alcance comum
  const lines = [`<p><b>${esc(t('Ligado'))}:</b> ${esc(summaryText([main, ...members]))}</p>`];

  if(others.length) lines.push(`<p>${t('Outros', {list:others.map(i => esc(i.name)).join(', ')})}</p>`);

  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:actor}), content:lines.join('')});
}
