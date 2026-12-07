/**
 * Afflictions : choix des états sur le pouvoir et test de récupération
 * automatique à la fin du tour de la cible.
 */
import { getDices, deleteStatus, hasStatus } from "./common.mjs";

const SCOPE = 'mm3e-automated';

// États proposés par degré (Livre de base, effet Affliction)
export const ETATS = {
  d1:['dazed', 'enthralled', 'tired', 'slow', 'decreased', 'vulnerability'],
  d2:['eye', 'defenseless', 'disabled', 'exhausted', 'stuck', 'prone', 'stun'],
  d3:['sleep', 'controlled', 'neutralized', 'paralysis', 'transformed', 'insensitive'],
};

export function getConfig(item) {
  return foundry.utils.mergeObject({save:'volonte', d1:'', d2:'', d3:''}, item.getFlag(SCOPE, 'affliction') ?? {}, {inplace:false});
}

// Données écrites dans l'attaque. Un 4e degré ou plus reste au 3e.
export function attackData(item) {
  const config = getConfig(item);

  return {
    save:config.save,
    repeat:[config.d1, config.d2, config.d3, config.d3].map(s => ({value:0, status:s ? [s] : []})),
  };
}

export function loadAfflictionContext(item) {
  if(!(item.getFlag(SCOPE, 'attaque') ?? '').startsWith('affliction')) return null;

  const config = getConfig(item);
  const label = id => game.i18n.localize(CONFIG.statusEffects.find(s => s.id === id)?.name ?? id);

  return {
    save:config.save,
    saves:{vigueur:game.i18n.localize('MM3.DEFENSE.Vigueur'), volonte:game.i18n.localize('MM3.DEFENSE.Volonte')},
    degres:['d1', 'd2', 'd3'].map((key, i) => ({
      key:key,
      numero:i+1,
      selected:config[key],
      list:Object.fromEntries(ETATS[key].map(id => [id, label(id)])),
    })),
  };
}

// Seuls les états des 1er et 2e degrés se terminent avec un test.
export async function recordAffliction(actor, statuses, dc, defense, degre) {
  if(!statuses.length || degre > 2) return;

  const list = actor.getFlag(SCOPE, 'afflictions') ?? [];

  await actor.setFlag(SCOPE, 'afflictions', [...list, {statuses:[...statuses], dc:Number(dc), defense:defense}]);
}

export async function recoverAfflictions(actor) {
  const list = actor?.getFlag(SCOPE, 'afflictions') ?? [];

  if(!list.length) return;

  const dices = getDices();
  const remaining = [];
  const ended = [];
  const lines = [];

  for(const aff of list) {
    // État déjà retiré à la main : plus rien à tester.
    if(!aff.statuses.some(s => hasStatus(actor, s))) continue;

    const score = actor.system.defense?.[aff.defense]?.total ?? 0;
    const roll = new Roll(`${dices.dices} + ${score}`);
    await roll.evaluate();

    const success = roll.total >= aff.dc;
    const names = aff.statuses.map(s => game.i18n.localize(CONFIG.statusEffects.find(e => e.id === s)?.name ?? s)).join(', ');
    const result = game.i18n.localize(success ? 'MM3.AFFLICTION.Reussite' : 'MM3.AFFLICTION.Echec');

    lines.push(`<p><b>${names}</b> : ${roll.total} / ${aff.dc} (${game.i18n.localize(CONFIG.MM3.defenses[aff.defense])}) — ${result}</p>`);

    if(success) ended.push(...aff.statuses);
    else remaining.push(aff);
  }

  await actor.setFlag(SCOPE, 'afflictions', remaining);

  // Un état imposé aussi par une autre affliction encore active est conservé.
  for(const status of new Set(ended)) {
    if(!remaining.some(aff => aff.statuses.includes(status))) await deleteStatus(actor, status);
  }

  if(lines.length) {
    await ChatMessage.create({
      speaker:ChatMessage.getSpeaker({actor:actor}),
      content:`<h3>${game.i18n.localize('MM3.AFFLICTION.Recuperation')}</h3>${lines.join('')}`,
    });
  }
}

export function registerRecovery() {
  Hooks.on('updateCombat', async (combat, changed, options) => {
    // Un seul MJ lance les tests, et seulement quand le combat avance.
    if(game.users.activeGM?.id !== game.user.id) return;
    if(!('turn' in changed) && !('round' in changed)) return;
    if(options.direction !== 1) return;

    const previous = combat.combatants.get(combat.previous?.combatantId);

    if(previous?.actor) await recoverAfflictions(previous.actor);
  });
}
