/**
 * Affaiblir, Guérison, Régénération et Immunité (Livre de base).
 */
import { getDices, setStatus, deleteStatus, hasStatus } from "./common.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.SANTE.${key}`, data) : game.i18n.localize(`MM3.SANTE.${key}`);

const say = (actor, title, lines) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
});

/* ---------- Affaiblir ---------- */

// Traits qu'on peut affaiblir et leur coût en points de pouvoir par rang
const CARACS = ['force', 'endurance', 'agilite', 'dexterite', 'combativite', 'intelligence', 'sensibilite', 'presence'];
const DEFENSES = ['esquive', 'parade', 'vigueur', 'robustesse', 'volonte'];

const traitLabel = trait => {
  const [type, key] = trait.split('.');

  return game.i18n.localize(type === 'defense' ? CONFIG.MM3.defenses[key] : CONFIG.MM3.caracteristiques[key]);
};

export function listTraits() {
  const list = [...CARACS.map(c => `caracteristique.${c}`), ...DEFENSES.map(d => `defense.${d}`)];

  return Object.fromEntries(list.map(trait => [trait, traitLabel(trait)]));
}

const ranksLost = (trait, points) => trait.startsWith('caracteristique.') ? Math.floor(points/2) : points;

// Valeur après affaiblissement : -5 au plus bas pour une caractéristique, 0 pour une défense
export function weakened(actor, trait, total) {
  // Absorption d'énergie : bonus temporaire sur le trait choisi
  const boost = actor?.getFlag(SCOPE, 'absorve');

  if(boost?.trait === trait) total += boost.ranks;

  const entry = (actor?.getFlag(SCOPE, 'affaibli') ?? []).find(e => e.trait === trait);

  if(!entry) return total;

  const floor = trait.startsWith('caracteristique.') ? -5 : 0;

  return Math.max(total-ranksLost(trait, entry.points), Math.min(total, floor));
}

// La différence entre le DD et le jet donne les points perdus, cumulés jusqu'au rang.
export async function applyWeaken(actor, trait, difference, max) {
  const list = foundry.utils.deepClone(actor.getFlag(SCOPE, 'affaibli') ?? []);
  let entry = list.find(e => e.trait === trait);

  if(!entry) {
    entry = {trait:trait, points:0};
    list.push(entry);
  }

  entry.points = Math.max(entry.points, Math.min(entry.points+Math.min(difference, max), max));

  await actor.setFlag(SCOPE, 'affaibli', list);
  await say(actor, t('Affaiblir'), [t('Perte', {trait:traitLabel(trait), points:entry.points})]);
}

async function restoreWeaken(actor, points) {
  const list = actor.getFlag(SCOPE, 'affaibli') ?? [];

  if(!list.length) return;

  const next = list.map(e => ({trait:e.trait, points:e.points-points})).filter(e => e.points > 0);

  await actor.setFlag(SCOPE, 'affaibli', next);

  if(!next.length) await say(actor, t('Affaiblir'), [t('Recupere')]);
}

/* ---------- Guérison et Régénération ---------- */

// Du plus grave au moins grave
const ETATS = ['dying', 'neutralized', 'chanceling', 'dazed'];

// Retire une condition de dégâts ; renvoie son nom, ou null s'il n'y en a plus
async function removeWorst(actor) {
  const status = ETATS.find(s => hasStatus(actor, s));

  if(status) {
    await deleteStatus(actor, status);

    return game.i18n.localize(CONFIG.statusEffects.find(s => s.id === status)?.name ?? status);
  }

  return removePenalty(actor);
}

async function removePenalty(actor) {
  for(const key of ['blessure', 'blessureNL']) {
    const value = Number(actor.system[key]) || 0;

    if(value > 0) {
      await actor.update({[`system.${key}`]:value-1});

      return t('Penalite');
    }
  }

  return null;
}

export async function heal(actor, degres) {
  const removed = [];

  for(let n = 0;n < degres;n++) {
    const name = await removeWorst(actor);

    if(!name) break;

    removed.push(name);
  }

  await say(actor, t('Guerison'), [removed.length ? t('Retire', {list:removed.join(', ')}) : t('Rien')]);
}

// Jet de Guérison : DD 10, une condition par degré de réussite
export async function rollHealing(actor, item, target) {
  const rang = Number(item.system.cout?.rang) || 0;
  const roll = new Roll(`${getDices().dices} + ${rang}`);
  await roll.evaluate();

  const degres = roll.total >= 10 ? Math.floor((roll.total-10)/5)+1 : 0;

  await say(actor, `${item.name} → ${target.name}`, [`<b>${roll.total}</b> / 10`]);

  return degres;
}

const powersWith = (actor, preset) => actor.items.filter(i => i.type === 'pouvoir' && i.getFlag(SCOPE, 'preset') === preset);

// Le modèle de données tient les pouvoirs permanents pour activés.
const isOn = item => !!item.system.activate;

export const healingPowers = actor => powersWith(actor, 'guerison');

export const regeneration = actor => powersWith(actor, 'regeneration')
  .filter(isOn)
  .reduce((max, i) => Math.max(max, Number(i.system.cout?.rang) || 0), 0);

const injured = actor => ETATS.some(s => hasStatus(actor, s)) || Number(actor.system.blessure) > 0 || Number(actor.system.blessureNL) > 0;

// rang/10 pénalité par round : les pénalités d'abord, puis les autres conditions
async function regenerate(actor, rounds) {
  const rang = regeneration(actor);

  if(!rang) return;

  if(!injured(actor)) {
    if(actor.getFlag(SCOPE, 'regen')) await actor.unsetFlag(SCOPE, 'regen');

    return;
  }

  let total = (actor.getFlag(SCOPE, 'regen') ?? 0)+rang*rounds;
  const removed = [];

  while(total >= 10) {
    const name = await removePenalty(actor) ?? await removeWorst(actor);

    if(!name) break;

    removed.push(name);
    total -= 10;
  }

  await actor.setFlag(SCOPE, 'regen', total%10);

  if(removed.length) await say(actor, t('Regeneration'), [t('Retire', {list:removed.join(', ')})]);
}

// Fin du tour d'un combattant
export async function endTurn(actor) {
  await restoreWeaken(actor, 1);
  await regenerate(actor, 1);
}

// Hors combat : une minute vaut dix rounds
export async function passMinute(actor) {
  await restoreWeaken(actor, 10);
  await regenerate(actor, 10);
}

export const needsTime = actor => !!(actor.getFlag(SCOPE, 'affaibli') ?? []).length || (regeneration(actor) > 0 && injured(actor));

export function registerHealth() {
  Hooks.on('updateCombat', async (combat, changed, options) => {
    if(game.users.activeGM?.id !== game.user.id) return;
    if(!('turn' in changed) && !('round' in changed)) return;
    if(options.direction !== 1) return;

    const previous = combat.combatants.get(combat.previous?.combatantId);

    if(previous?.actor) await endTurn(previous.actor);
  });
}

/* ---------- Immunité ---------- */

const IMMUNITES = ['critiques', 'vigueur', 'volonte', 'robustesse', 'descripteurDegats', 'descripteurTout'];

export const listImmunites = () => Object.fromEntries(IMMUNITES.map(id => [id, t(`IMMUNITE.${id}`)]));

export const getImmunite = item => foundry.utils.mergeObject({type:'', descripteur:''}, item.getFlag(SCOPE, 'immunite') ?? {}, {inplace:false});

const normalise = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

const immunities = actor => actor?.items ? powersWith(actor, 'immunite').filter(isOn).map(getImmunite) : [];

export const immuneCritical = actor => immunities(actor).some(i => i.type === 'critiques');

// typeAtk : 'dmg' ou 'affliction' ; save : défense utilisée pour résister
export function isImmune(actor, typeAtk, save, descripteur) {
  const wanted = normalise(descripteur);

  return immunities(actor).some(i => {
    if(['vigueur', 'volonte', 'robustesse'].includes(i.type)) return i.type === save;

    if(!wanted || normalise(i.descripteur) !== wanted) return false;

    return i.type === 'descripteurTout' || (i.type === 'descripteurDegats' && typeAtk === 'dmg');
  });
}

export async function sayImmune(actor) {
  await say(actor, t('Immunite'), [t('Immunise', {name:actor.name})]);
}
