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

// Lista de escolha na ficha do poder
export function ligadoContext(item) {
  if(!hasLink(item) || !item.actor) return null;

  const chosen = linkedIds(item);

  return item.actor.items
    .filter(i => i.type === 'pouvoir' && i.id !== item.id)
    .map(i => ({id:i.id, name:i.name, checked:chosen.includes(i.id)}));
}

export async function setLinked(item, id, on) {
  const list = new Set(linkedIds(item));

  if(on) list.add(id);
  else list.delete(id);

  await item.setFlag(SCOPE, 'ligados', [...list]);
}

const powerOf = (actor, atk) => actor?.items?.get?.(atk?.links?.pwr || atk?.auto);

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
export async function postLinked(actor, {atk, str, target, objet}) {
  const {attacks, others} = linkedAttacks(actor, atk);

  if(!attacks.length && !others.length) return;

  const strData = typeof str === 'string' ? JSON.parse(str) : str;

  for(const a of attacks) {
    const btn = buttonsOf(a, strData, target, objet);

    if(!btn.length) continue;

    const extras = extrasOf(actor, a);
    const json = JSON.stringify({...a, extras:extras});
    const name = `${a.label} — ${t('Ligado')}`;

    await postSave(actor, {name:name, btn:btn, atk:json, str:JSON.stringify(strData), target:target});
    await afterEffect(actor, {extras:extras, name:name, btn:btn, atk:json, str:JSON.stringify(strData), target:target});
  }

  if(others.length) {
    await ChatMessage.create({
      speaker:ChatMessage.getSpeaker({actor:actor}),
      content:`<p>${t('Outros', {list:others.map(i => esc(i.name)).join(', ')})}</p>`,
    });
  }
}
