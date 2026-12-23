/**
 * Regras de capangas do Livro Básico (Capítulo 8): marca na ficha e os efeitos dela.
 *  - Capangas não rolam acertos críticos contra quem não é capanga.
 *  - Quem não é capanga ataca capangas com teste de rotina (10 no lugar do d20).
 *  - Capanga que falha num salvamento sofre o pior grau do efeito.
 */
const SCOPE = 'mm3e-automated';
const t = key => game.i18n.localize(`MM3.CAPANGA.${key}`);

export const isMinion = actor => !!actor?.getFlag?.(SCOPE, 'capanga');

export const setMinion = (actor, value) => actor.setFlag(SCOPE, 'capanga', !!value);

// Capanga atacando quem não é capanga: sem crítico
export const minionNoCrit = (attacker, target) => isMinion(attacker) && !isMinion(target);

// Não capanga atacando capanga: teste de rotina
export const routineAttack = (attacker, target) => isMinion(target) && !isMinion(attacker);

// Número de graus que vale a falha: capanga sofre sempre o pior (acima de qualquer lista de graus)
export const WORST_DEGREE = 10;
export const minionDegree = (actor, degree) => degree && isMinion(actor) ? Math.max(degree, WORST_DEGREE) : degree;

export const minionNotes = {
  routine:() => t('Rotina'),
  worst:() => t('PiorGrau'),
};

// Iniciativa em grupo: o mestre rola uma vez para todos os capangas do mesmo ator.
// info: [{id, actorId, minion, initiative}]; ids: combatentes a rolar.
// Devolve {roll: ids que rolam de verdade, follow: [{id, leader}] que copiam a iniciativa do líder}.
export function minionGroups(info, ids) {
  const wanted = new Set(ids);
  const leaders = new Map();
  const roll = [];
  const follow = [];

  for(const id of ids) {
    const entry = info.find(c => c.id === id);

    if(!entry?.minion) roll.push(id);
    else if(leaders.has(entry.actorId)) follow.push({id:id, leader:leaders.get(entry.actorId)});
    else {
      leaders.set(entry.actorId, id);
      roll.push(id);
    }
  }

  // Colegas do grupo que ainda não rolaram acompanham o líder
  for(const entry of info) {
    if(entry.minion && leaders.has(entry.actorId) && !wanted.has(entry.id) && entry.initiative == null) follow.push({id:entry.id, leader:leaders.get(entry.actorId)});
  }

  return {roll:roll, follow:follow};
}

export function registerMinions() {
  const proto = CONFIG.Combat.documentClass.prototype;
  const original = proto.rollInitiative;

  proto.rollInitiative = async function(ids, options) {
    const list = Array.isArray(ids) ? ids : [ids];
    const info = this.combatants.map(c => ({id:c.id, actorId:c.actorId, minion:isMinion(c.actor), initiative:c.initiative}));
    const {roll, follow} = minionGroups(info, list);
    const result = await original.call(this, roll, options);
    const updates = follow
      .map(f => ({_id:f.id, initiative:this.combatants.get(f.leader)?.initiative}))
      .filter(u => u.initiative != null);

    if(updates.length) await this.updateEmbeddedDocuments('Combatant', updates);

    return result;
  };
}

export function bindMinion(html, actor) {
  html.find('input.mm3-minion').change(ev => setMinion(actor, ev.currentTarget.checked));
}
