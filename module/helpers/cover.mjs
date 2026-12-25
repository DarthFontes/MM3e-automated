/**
 * Cobertura e camuflagem (Livro Básico): parcial -2, total -5 no teste de ataque.
 * A cobertura também soma o mesmo valor à Esquiva contra efeitos de área.
 */
import { ambientFor } from "./ambient.mjs";
import { modValue } from "./modifiers-list.mjs";
import { extrasOf } from "./attack-extras.mjs";

const SCOPE = 'mm3e-automated';
const PARTIAL = 2;
const TOTAL = 5;
const t = (key, data) => data ? game.i18n.format(`MM3.COVER.${key}`, data) : game.i18n.localize(`MM3.COVER.${key}`);
const on = (actor, id) => actor?.statuses?.has(id) ?? false;
const range = atk => atk?.type === 'combatcontact' ? 'contact' : (atk?.type === 'combatdistance' ? 'distance' : null);

export const coverOf = actor => on(actor, 'coverTotal') ? TOTAL : (on(actor, 'coverPartial') ? PARTIAL : 0);

// O que o personagem tem marcado nos poderes de Sentidos e no equipamento
export function sensesOf(actor) {
  const senses = {};

  for(const item of actor?.items ?? []) {
    const power = item.type === 'pouvoir' && item.getFlag(SCOPE, 'preset') === 'sentidos';

    if(!power && item.type !== 'equipement') continue;

    for(const [id, has] of Object.entries(item.getFlag(SCOPE, 'sentidos') ?? {})) if(has) senses[id] = true;
  }

  return senses;
}

// Invisibilidade e Camuflagem ligadas contam contra a visão
function fromPowers(actor, senses) {
  let best = 0;

  // Visão que Contra-Ataca Camuflagem ignora os poderes, não a escuridão nem a névoa.
  if(senses.contra || senses.contraTodos) return 0;

  for(const item of actor?.items ?? []) {
    if(item.type !== 'pouvoir' || !item.system.activate) continue;

    const preset = item.getFlag(SCOPE, 'preset');

    if(preset !== 'camuflagem' && preset !== 'invisibilidade') continue;

    const rank = Number(item.system.cout.rang);

    // Camuflagem como Ataque é imposta aos outros; um sentido visual custa 2 graduações.
    if(preset === 'camuflagem' && (modValue(item, 'ataque') !== null || rank < 2)) continue;

    // Infravisão é outro sentido visual: só não vê quem se esconde de todos eles.
    if(senses.infravisao && rank < (preset === 'invisibilidade' ? 2 : 4)) continue;

    best = Math.max(best, modValue(item, 'parcial') === null ? TOTAL : PARTIAL);
  }

  return best;
}

export function concealmentOf(target, attacker) {
  if(on(attacker, 'insensitive')) return TOTAL;

  const senses = sensesOf(attacker);

  // Um sentido acurado que não é a visão aponta o alvo apesar de cegueira, escuridão e invisibilidade.
  if(senses.acurado || senses.acuradoTipo) return 0;
  if(on(attacker, 'blind')) return TOTAL;

  const level = (partial, total) => on(target, total) ? TOTAL : (on(target, partial) ? PARTIAL : 0);
  // Luz do efeito Ambiente: 1 ponto reduz um passo, 2 acabam com a escuridão
  const light = ambientFor(target).light;
  const shadow = level('darkPartial', 'darkTotal');
  const lit = light >= 2 ? 0 : (light === 1 ? (shadow === TOTAL ? PARTIAL : 0) : shadow);
  // Ultravisão e Visão na Penumbra só vencem a luz fraca, não a escuridão total
  const dim = (senses.ultravisao || senses.penumbra) && lit < TOTAL ? 0 : lit;
  const dark = senses.escuro || senses.infravisao ? 0 : dim;
  // Penetra Camuflagem: obstáculos (fumaça, névoa, paredes) não escondem o alvo
  const obstacles = senses.penetra ? 0 : level('concealPartial', 'concealTotal');

  return Math.max(obstacles, dark, fromPowers(target, senses));
}

// Ataque Preciso: cada graduação ignora um tipo (cobertura ou camuflagem) em um alcance.
export const PRECISE = ['contactCover', 'contactConceal', 'distanceCover', 'distanceConceal'];

function precise(attacker, atk) {
  const rank = [...attacker?.items ?? []]
    .filter(i => i.type === 'talent' && i.getFlag(SCOPE, 'preset') === 'ataquePreciso')
    .reduce((acc, i) => acc+(Number(i.system.rang) || 0), 0);
  const type = range(atk);

  if(!rank || !type) return {cover:false, conceal:false};

  const chosen = rank >= PRECISE.length ? PRECISE : (attacker.getFlag(SCOPE, 'ataquePreciso') ?? []).slice(0, rank);

  return {cover:chosen.includes(`${type}Cover`), conceal:chosen.includes(`${type}Conceal`)};
}

// Penalidade do ataque e o texto que aparece na rolagem.
export function attackCover(attacker, target, atk) {
  const ignore = precise(attacker, atk);
  let cover = coverOf(target);
  let conceal = concealmentOf(target, attacker);

  // Ataque Preciso não vale contra cobertura total
  if(ignore.cover && cover < TOTAL) cover = 0;
  if(ignore.conceal) conceal = 0;

  // Indireto: vem de outro ponto e ignora a cobertura entre o usuário e o alvo
  const through = extrasOf(attacker, atk);
  const indirect = (through.indirect || through.ricochet) && cover > 0;

  if(indirect) cover = 0;

  // Caído já é cobertura total contra ataques à distância: não soma duas vezes.
  if(range(atk) === 'distance' && on(target, 'prone')) cover = 0;

  const notes = [];

  if(indirect) notes.push(t('Indireto'));
  if(cover) notes.push(`${t('Cobertura')} -${cover}`);
  if(conceal) notes.push(`${t('Camuflagem')} -${conceal}`);

  return {mod:-(cover+conceal), note:notes.length ? ` (${notes.join(', ')})` : ''};
}

// Efeitos sem teste de ataque não miram um alvo totalmente oculto.
export async function canTarget(attacker, target) {
  if(coverOf(target) < TOTAL && concealmentOf(target, attacker) < TOTAL) return true;

  return await Dialog.confirm({
    title:t('Titre'),
    content:`<p>${t('SemMira', {name:foundry.utils.escapeHTML(target?.name ?? '')})}</p>`,
    defaultYes:false,
  }) === true;
}

export async function choosePrecise(actor, rank) {
  const max = Math.min(rank, PRECISE.length);
  const chosen = actor.getFlag(SCOPE, 'ataquePreciso') ?? [];
  const rows = PRECISE.map(id => `<p><label><input type="checkbox" name="${id}" ${max === PRECISE.length || chosen.includes(id) ? 'checked' : ''}/> ${t(id)}</label></p>`).join('');

  const picked = await Dialog.prompt({
    title:t('Preciso'),
    content:`<p>${t('Escolha', {max:max})}</p>${rows}`,
    callback:html => PRECISE.filter(id => html.find(`input[name="${id}"]`).prop('checked')),
    rejectClose:false,
  });

  if(!picked) return;
  if(picked.length > max) return ui.notifications.warn(t('Demais', {max:max}));

  await actor.setFlag(SCOPE, 'ataquePreciso', picked);
}
