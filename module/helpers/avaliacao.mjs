/**
 * Avaliação (vantagem) e Transe (Livro Básico).
 *
 * Avaliação: vencendo o teste de Intuição, o mestre diz se os bônus de ataque e defesa do alvo
 * são melhores, piores ou iguais aos do avaliador; a cada grau de sucesso adicional um bônus
 * é revelado com exatidão.
 * Transe: suspende veneno e doença, soma Percepção ao Vigor no fôlego e usa a melhor entre
 * Fortitude e Vontade contra sufocamento.
 */
import { holdBreath } from "./hazards.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.AVALIACAO.${key}`, data) : game.i18n.localize(`MM3.AVALIACAO.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

const DEFENSES = ['esquive', 'parade', 'vigueur', 'robustesse', 'volonte'];

const best = (actor, type) => {
  const totals = Object.values(actor?.system?.competence?.[type]?.list ?? {}).map(s => Number(s?.total)).filter(Number.isFinite);

  return totals.length ? Math.max(...totals) : null;
};

// Bônus de ataque e defesa de um personagem: [{id, label, value}]
export function combatBonuses(actor) {
  const list = [
    {id:'combatcontact', label:t('AtaqueContato'), value:best(actor, 'combatcontact')},
    {id:'combatdistance', label:t('AtaqueDistancia'), value:best(actor, 'combatdistance')},
  ];

  for(const id of DEFENSES) {
    const value = Number(actor?.system?.defense?.[id]?.total);
    const name = CONFIG?.MM3?.defenses?.[id];

    list.push({id:id, label:name ? game.i18n.localize(name) : id, value:Number.isFinite(value) ? value : null});
  }

  return list;
}

/**
 * Linhas da Avaliação: degre é o grau de sucesso do teste (1 = vitória simples).
 * Cada grau além do primeiro revela um bônus exato, na ordem da lista.
 */
export function evaluate(actor, target, degre) {
  if(degre < 1) return [];

  const mine = combatBonuses(actor);
  const theirs = combatBonuses(target);
  const lines = [];
  let reveal = degre-1;

  for(const [i, own] of mine.entries()) {
    const other = theirs[i];

    if(own.value === null || other.value === null) continue;

    if(reveal > 0) {
      lines.push(`${own.label}: <b>${other.value}</b>`);
      reveal--;
    } else {
      const word = other.value > own.value ? 'Melhor' : (other.value < own.value ? 'Pior' : 'Igual');

      lines.push(`${own.label}: ${t(word)}`);
    }
  }

  return lines;
}

/* ---------- Transe ---------- */

// Fôlego e defesa contra sufocamento durante o transe (graduação de Percepção soma ao Vigor)
export function tranceBreath(stamina, awareness) {
  return holdBreath((Number(stamina) || 0)+(Number(awareness) || 0));
}

export const inTrance = actor => !!actor?.getFlag?.(SCOPE, 'transe') && (actor.statuses?.has('enthralled') ?? false);

export async function enterTrance(actor, total) {
  const awareness = Number(actor.system?.competence?.perception?.rang) || 0;
  const stamina = Number(actor.system?.caracteristique?.endurance?.total ?? 0);

  const rounds = tranceBreath(stamina, awareness);

  await actor.setFlag(SCOPE, 'transe', {awareness:awareness, total:total, rounds:rounds, since:Number(game.time?.worldTime) || 0});

  const effect = CONFIG.statusEffects?.find?.(e => e.id === 'enthralled');

  if(effect && !actor.statuses?.has('enthralled')) await actor.toggleStatusEffect('enthralled', {active:true});

  return [t('TranseInfo', {rounds:rounds, dc:total}), t('TranseRegra'), t('TranseMinuto')];
}

export {esc};
