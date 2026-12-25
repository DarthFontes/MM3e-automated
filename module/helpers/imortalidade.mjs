/**
 * Imortalidade (Livro Básico): morto, o personagem volta depois de um tempo igual à
 * graduação de tempo 19 (um mês) menos a graduação do efeito. Guarda o horário da morte
 * pelo relógio do mundo e avisa o mestre quando o tempo passa.
 */
const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.POWER.${key}`, data) : game.i18n.localize(`MM3.POWER.${key}`);

// Segundos de cada graduação de tempo, a partir da -5 (1/8 de segundo), como a lista de tempos do livro
const SECONDS = [0.125, 0.25, 0.5, 1, 3, 6, 12, 30, 60, 120, 240, 480, 900, 1800, 3600, 7200, 14400, 28800, 57600, 86400, 172800, 345600, 604800, 1209600,
  2592000, 5184000, 10368000, 20736000, 47304000, 94608000, 189216000, 378432000, 788400000, 1576800000, 3153600000, 6307200000];

export const timeSeconds = rank => SECONDS[Math.max(0, Math.min(SECONDS.length-1, Math.round(Number(rank) || 0)+5))];

// Graduação de Imortalidade do personagem (a maior entre os poderes ligados)
export function immortalRank(actor) {
  let best = 0;

  for(const item of actor?.items ?? []) {
    if(item.type !== 'pouvoir' || item.getFlag?.(SCOPE, 'preset') !== 'imortalidade' || !item.system?.activate) continue;

    best = Math.max(best, Number(item.system.cout?.rang) || 0);
  }

  return best;
}

// Tempo de retorno em segundos: graduação de tempo 19 menos a graduação de Imortalidade
export const returnSeconds = rank => timeSeconds(Math.max(-5, 19-(Number(rank) || 0)));

// Quanto falta (em segundos, 0 se já passou) desde a morte
export const remaining = (rank, diedAt, now) => Math.max(0, returnSeconds(rank)-Math.max(0, (Number(now) || 0)-(Number(diedAt) || 0)));

export function durationText(seconds) {
  if(seconds < 60) return `${Math.ceil(seconds)} s`;
  if(seconds < 3600) return `${Math.ceil(seconds/60)} min`;
  if(seconds < 86400) return `${Math.round(seconds/360)/10} h`;

  return `${Math.round(seconds/8640)/10} d`;
}

const isDead = effect => effect?.statuses?.has?.('dead');
const activeGM = () => game.users.activeGM?.id === game.user.id;

export function registerImmortality() {
  Hooks.on('createActiveEffect', async effect => {
    const actor = effect.parent;

    if(!activeGM() || !isDead(effect) || actor?.documentName !== 'Actor' || !immortalRank(actor)) return;

    await actor.setFlag(SCOPE, 'morte', {at:Number(game.time.worldTime) || 0, notified:false});
  });

  Hooks.on('deleteActiveEffect', async effect => {
    const actor = effect.parent;

    if(!activeGM() || !isDead(effect) || actor?.documentName !== 'Actor' || !actor.getFlag(SCOPE, 'morte')) return;

    await actor.unsetFlag(SCOPE, 'morte');
  });

  // O relógio do mundo avançou: avisa quem já pode voltar
  Hooks.on('updateWorldTime', async worldTime => {
    if(!activeGM()) return;

    for(const actor of game.actors) {
      const death = actor.getFlag(SCOPE, 'morte');

      if(!death || death.notified || !actor.statuses?.has('dead')) continue;
      if(remaining(immortalRank(actor), death.at, worldTime) > 0) continue;

      await actor.setFlag(SCOPE, 'morte', {...death, notified:true});
      await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:actor}), content:`<p>${t('ImortalidadePronto', {name:foundry.utils.escapeHTML(actor.name)})}</p>`, whisper:game.users.filter(u => u.isGM).map(u => u.id)});
    }
  });
}
