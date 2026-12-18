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

export function bindMinion(html, actor) {
  html.find('input.mm3-minion').change(ev => setMinion(actor, ev.currentTarget.checked));
}
