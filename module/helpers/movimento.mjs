/**
 * Movimento em combate (Livro Básico, capítulo 8):
 *  - no seu turno, a ação de movimento cobre a velocidade escolhida na ficha;
 *    trocar a ação padrão por outra ação de movimento dobra o limite;
 *  - Impedido anda a metade; Imóvel, Atordoado (e quem o inclui), Moribundo e Morto não andam;
 *  - Tonto, Compelido e Controlado só têm a ação padrão para se mover;
 *  - Caído gasta uma ação de movimento para levantar (a condição sai ao andar).
 * O jogador só move o próprio token no próprio turno (único bloqueio); passar do limite
 * ou andar com uma condição que impede o movimento só gera aviso.
 * O rastreador de combate mostra o quanto já foi andado.
 */
import { ambientFor } from "./ambient.mjs";
import { on } from "./conditions.mjs";
import { speedCalc } from "./common.mjs";
import { moveRank } from "./power-effects.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.MOVIMENTO.${key}`, data) : game.i18n.localize(`MM3.MOVIMENTO.${key}`);
const statusName = id => game.i18n.localize(CONFIG.statusEffects.find(s => s.id === id)?.name ?? id);

const STOPPED = ['dead', 'dying', 'stuck', 'stun', 'neutralized', 'sleep', 'paralysis', 'surprised', 'enthralled', 'tied'];
const ONE_ACTION = ['dazed', 'eye', 'controlled'];
// Condições que trazem Impedido além de Caído
const SLOW_SOURCES = ['tired', 'exhausted', 'blind', 'chanceling', 'restrain'];

// Impedido que vem só de Caído some ao levantar.
const hindered = actor => on(actor, 'slow') && (!on(actor, 'prone') || SLOW_SOURCES.some(id => on(actor, id)));

const round = value => Math.round(value*10)/10;

// Distância por ação de movimento, na unidade da cena (a velocidade escolhida na ficha)
export function speedOf(actor) {
  const list = Object.values(actor?.system?.vitesse?.list ?? {});
  const speed = list.find(s => s.selected) ?? list[0];

  if(!speed) return 0;

  // Cálculo automático (padrão): a distância vem da graduação, como na ficha; no manual, do valor digitado.
  // Esforço extra: +1 de velocidade
  const extra = Number(actor.getFlag?.(SCOPE, 'esforco')?.velocidade) || 0;

  // Ambiente que impede o movimento: graduações de velocidade a menos
  // Estabilidade reduz essa penalidade em 1 por graduação
  const slow = Math.max(0, ambientFor(actor).slow-moveRank(actor, 'estabilidade'));

  if(game.settings.get(SCOPE, 'speedcalculate') || extra) return Math.max(0, Number(speedCalc((Number(speed.rang) || 0)+extra-slow)) || 0);

  return Math.max(0, Number(String(speed.round ?? 0).replace(',', '.')) || 0)/2**slow;
}

// Limites do turno: {action, max, stopped, label}
function limits(actor) {
  const stopped = STOPPED.find(id => on(actor, id));

  if(stopped) return {action:0, max:0, stopped:stopped};

  let action = speedOf(actor);

  if(hindered(actor)) action = action/2;

  // Sem ação de movimento: só a ação padrão serve para andar.
  const max = ONE_ACTION.some(id => on(actor, id)) ? action : action*2;

  return {action:action, max:max, stopped:null};
}

function distance(from, to) {
  try {
    if(canvas.grid?.measurePath) return canvas.grid.measurePath([from, to]).distance;
  } catch(err) { /* grade sem medida de caminho */ }

  const size = canvas.dimensions.size;

  return Math.hypot(to.x-from.x, to.y-from.y)/size*canvas.dimensions.distance;
}

// Movimento já feito neste turno (zera quando muda o turno ou a rodada)
function tracked(doc, combat) {
  const data = doc.getFlag(SCOPE, 'movimento');

  if(!data || data.combat !== combat.id || data.round !== combat.round || data.turn !== combat.turn) return {combat:combat.id, round:combat.round, turn:combat.turn, used:0, stood:false, steps:[]};

  return {...data, steps:[...(data.steps ?? [])]};
}

function onPreUpdate(doc, changes, options, userId) {
  if(!('x' in changes) && !('y' in changes)) return;
  if(options.mm3Livre || userId !== game.user.id) return;

  const combat = game.combat;
  const actor = doc.actor;

  if(!combat?.started || actor?.type !== 'personnage' || !combat.combatants.some(c => c.tokenId === doc.id)) return;

  const gm = game.user.isGM;
  const current = combat.combatant?.tokenId === doc.id;

  // Desfazer (Ctrl+Z): devolve a distância do último passo deste turno, sem bloquear.
  const undo = options.isUndo || options.movement?.[doc.id]?.method === 'undo';

  if(undo) {
    const state = tracked(doc, combat);
    const step = state.steps.pop();

    if(step !== undefined) {
      state.used = round(Math.max(0, state.used-step));
      foundry.utils.setProperty(changes, `flags.${SCOPE}.movimento`, state);
      ui.notifications.info(t('Desfeito', {name:doc.name, value:round(step)}));
    }

    return;
  }

  // Fora do turno: o jogador não move; o mestre pode (empurrões, reações).
  if(!current) {
    if(gm) return;

    ui.notifications.warn(t('ForaDoTurno', {name:doc.name}));
    return false;
  }

  const limit = limits(actor);

  // Só o movimento fora do turno é bloqueado; o resto avisa e conta.
  if(limit.stopped) ui.notifications.warn(t('Parado', {name:doc.name, cond:statusName(limit.stopped)}));

  const from = {x:doc.x, y:doc.y};
  const to = {x:changes.x ?? doc.x, y:changes.y ?? doc.y};
  const state = tracked(doc, combat);
  let used = state.used;
  let stood = state.stood;

  // Levantar de Caído custa uma ação de movimento.
  if(on(actor, 'prone')) {
    stood = true;
    used += limit.action;
    setTimeout(() => removeProne(actor), 0);
    ui.notifications.info(t('Levantou', {name:doc.name}));
  }

  const step = distance(from, to);

  used += step;

  if(!limit.stopped && used > limit.max+0.01) ui.notifications.warn(t('Excedeu', {name:doc.name, used:round(used), max:round(limit.max)}));

  // Só os últimos passos importam para desfazer.
  const steps = [...state.steps, round(step)].slice(-20);

  foundry.utils.setProperty(changes, `flags.${SCOPE}.movimento`, {...state, used:round(used), stood:stood, steps:steps});

  if(!limit.stopped && used > limit.action+0.01 && used <= limit.max+0.01) ui.notifications.info(t('AcaoPadrao', {name:doc.name}));
}

async function removeProne(actor) {
  const slowToo = !SLOW_SOURCES.some(id => on(actor, id));

  for(const effect of actor.effects.filter(e => e.statuses?.has('prone') || (slowToo && e.statuses?.has('slow')))) await effect.delete();
}

// Texto do rastreador de combate: andado / limite do turno
export function movementText(token, combat) {
  const actor = token?.actor;

  if(!actor || actor.type !== 'personnage') return '';

  const limit = limits(actor);

  if(limit.stopped) return t('TrackerParado', {cond:statusName(limit.stopped)});

  const state = tracked(token, combat);
  const units = canvas.scene?.grid?.units ?? 'm';

  return t('Tracker', {used:round(state.used), action:round(limit.action), max:round(limit.max), units:units});
}

function onRenderTracker(app, html) {
  const combat = game.combat;

  if(!combat?.started) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  const combatant = combat.combatant;
  const token = combatant?.token;

  if(!root || !token) return;

  const row = root.querySelector(`[data-combatant-id="${combatant.id}"]`);
  const text = movementText(token, combat);

  if(!row || !text) return;

  row.querySelector('.mm3-movimento')?.remove();

  const span = document.createElement('div');

  span.className = 'mm3-movimento';
  span.style.cssText = 'font-size:0.8em;opacity:0.85;white-space:nowrap';
  span.innerHTML = `<i class="fas fa-shoe-prints"></i> ${text}`;

  // O mestre zera a contagem do turno com um clique.
  if(game.user.isGM) {
    span.style.cursor = 'pointer';
    span.title = t('Zerar');
    span.addEventListener('click', async ev => {
      ev.stopPropagation();
      await token.unsetFlag(SCOPE, 'movimento');
    });
  }

  (row.querySelector('.token-name') ?? row.querySelector('.name') ?? row).appendChild(span);
}

export function registerMovimento() {
  Hooks.on('preUpdateToken', onPreUpdate);
  Hooks.on('renderCombatTracker', onRenderTracker);

  // O rastreador acompanha cada passo.
  Hooks.on('updateToken', (doc, changes) => {
    const flags = changes?.flags?.[SCOPE] ?? {};

    if(('movimento' in flags || '-=movimento' in flags) && game.combat?.started) ui.combat?.render();
  });
}
