/**
 * Condições (Livro Básico, capítulo 8): penalidades nos testes, Caído nos ataques,
 * aviso de quem não pode agir, teste de Fortitude do Moribundo e a aba Condições da ficha.
 *
 * Sem importações: usado por advantages.mjs (bônus de rolagem) e pela ficha.
 */
const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.CONDICAO.${key}`, data) : game.i18n.localize(`MM3.CONDICAO.${key}`);

export const on = (actor, id) => !!actor?.statuses?.has?.(id) || !!actor?.effects?.some?.(e => e.statuses?.has?.(id));

const statusOf = id => CONFIG.statusEffects.find(s => s.id === id);
const statusName = id => game.i18n.localize(statusOf(id)?.name ?? statusOf(id)?.label ?? id);

// Desabilitado (−5) se sobrepõe a Prejudicado (−2).
export function penalty(actor) {
  if(on(actor, 'disabled')) return -5;
  if(on(actor, 'decreased')) return -2;

  return 0;
}

// Caído: −5 nos ataques corpo a corpo de quem está caído; contra ele, +5 de perto e −5 à distância.
export function proneMod(attacker, target, atk) {
  const type = atk?.type;
  let mod = 0;

  // Deslizar (efeito Movimento): ataca caído sem penalidade
  const slides = [...attacker?.items ?? []].some(i => i.type === 'pouvoir' && i.system.activate && Number(i.getFlag('mm3e-automated', 'movimentos')?.deslizar) > 0);

  // Luta no Chão: sem o −5 de quem está caído e sem o +5 de quem o ataca de perto
  const ground = who => [...who?.items ?? []].some(i => i.type === 'talent' && i.getFlag('mm3e-automated', 'preset') === 'lutaNoChao');

  if(type === 'combatcontact' && on(attacker, 'prone') && !slides && !ground(attacker)) mod -= 5;
  if(target && on(target, 'prone')) {
    if(type === 'combatcontact' && !ground(target)) mod += 5;
    if(type === 'combatdistance') mod -= 5;
  }

  return mod;
}

// Ataque com acerto contra alvo Indefeso conta como crítico.
export const defenseless = target => on(target, 'defenseless');

// Ordem: a primeira encontrada é a que aparece no aviso.
const BLOCK = ['dead', 'dying', 'neutralized', 'sleep', 'paralysis', 'surprised', 'enthralled', 'stun'];
const LIMIT = ['controlled', 'eye', 'dazed'];

export const blocking = actor => BLOCK.find(id => on(actor, id)) ?? null;
export const limiting = actor => LIMIT.find(id => on(actor, id)) ?? null;

/**
 * Antes de uma ação: quem não pode agir recebe uma confirmação (o mestre pode
 * querer rolar mesmo assim, como numa ação mental de alguém Paralisado).
 */
export async function canAct(actor, key='') {
  if(actor?.type !== 'personnage') return true;

  // Transe (vantagem): agir é sair do transe, a qualquer momento e à vontade do personagem
  if(actor.getFlag?.(SCOPE, 'transe')) {
    if(!actor.statuses?.has('enthralled')) await actor.unsetFlag(SCOPE, 'transe');
    else {
      const leave = await Dialog.confirm({
        title:t('TranseSair'),
        content:`<p>${t('TranseSairTexto', {name:foundry.utils.escapeHTML(actor.name)})}</p>`,
        yes:() => true,
        no:() => false,
        defaultYes:true,
      });

      if(!leave) return false;

      const flag = actor.getFlag(SCOPE, 'transe');
      const seconds = Math.max(0, (Number(game.time?.worldTime) || 0)-(Number(flag?.since) || 0));

      await actor.toggleStatusEffect('enthralled', {active:false});
      await actor.unsetFlag(SCOPE, 'transe');

      // Quanto tempo passou em transe, contra o fôlego (rodadas de 6 segundos) caso faltasse ar
      if(seconds) ui.notifications.info(t('TranseDuracao', {minutes:Math.round(seconds/6)/10, rounds:Math.floor(seconds/6), breath:flag?.rounds ?? 0}));
    }
  }

  const block = blocking(actor);

  if(block) {
    return Dialog.confirm({
      title:statusName(block),
      content:`<p>${t('NaoAge', {name:foundry.utils.escapeHTML(actor.name), cond:statusName(block)})}</p><p>${t(block)}</p>`,
      yes:() => true,
      no:() => false,
      defaultYes:false,
    });
  }

  const limit = limiting(actor);

  if(!limit) return true;

  ui.notifications.info(t('Limitado', {name:actor.name, cond:statusName(limit), regra:t(limit)}));

  // No combate, no turno de quem está limitado: só uma ação por turno.
  // Conta como ação cada uso de poder, ataque ou teste fora de defesa.
  const used = countAction(actor, key);

  // Repetir a mesma ação (tentar de novo) não é uma ação nova
  if(used.count > 1 && !used.repeat) {
    return Dialog.confirm({
      title:statusName(limit),
      content:`<p>${t('AcaoGasta', {name:foundry.utils.escapeHTML(actor.name), cond:statusName(limit)})}</p>`,
      yes:() => true,
      no:() => false,
      defaultYes:false,
    });
  }

  return true;
}

// Registro das ações do turno: cada ação diferente conta uma vez; repetir a mesma só tenta de novo
export function nextActions(previous, turn, key) {
  const same = previous && previous.combat === turn.combat && previous.round === turn.round && previous.turn === turn.turn;
  const keys = same ? [...(previous.keys ?? [])] : [];
  const repeat = keys.includes(key);

  if(!repeat) keys.push(key);

  return {data:{...turn, keys:keys}, count:keys.length, repeat:repeat};
}

// Ações já feitas no turno atual do personagem (nada fora do combate ou fora do turno dele)
export function countAction(actor, key='') {
  const combat = game.combat;

  if(!combat?.started || combat.combatant?.actor?.id !== actor.id) return {count:0, repeat:false};

  const result = nextActions(actor.getFlag(SCOPE, 'acoes'), {combat:combat.id, round:combat.round, turn:combat.turn}, String(key));

  actor.setFlag(SCOPE, 'acoes', result.data);

  return result;
}

/* ---------- Moribundo ---------- */

const say = (actor, lines, rolls=[]) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${statusName('dying')}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
  rolls:rolls,
  sound:CONFIG.sounds.dice,
});

/**
 * Fortitude CD 15: dois graus de sucesso estabilizam; os graus de falha somam e,
 * com três no total, o personagem morre.
 */
export async function dyingCheck(actor) {
  if(!on(actor, 'dying') || on(actor, 'dead')) return;

  const score = (Number(actor.system.defense?.vigueur?.total) || 0)+penalty(actor);
  const roll = new Roll(`1d20 + ${score}`);

  await roll.evaluate();

  const total = roll.total;
  const lines = [`${foundry.utils.escapeHTML(actor.name)} (${game.i18n.localize(CONFIG.MM3.defenses.vigueur)}) : <b>${total}</b> / 15`];

  if(total >= 15) {
    const degres = Math.floor((total-15)/5)+1;

    if(degres >= 2) {
      await actor.unsetFlag(SCOPE, 'morte');

      for(const effect of actor.effects.filter(e => e.statuses?.has('dying'))) await effect.delete();

      lines.push(t('Estabilizou'));
    } else lines.push(t('Resistiu'));
  } else {
    const degres = Math.floor((15-total-1)/5)+1;
    const sum = (Number(actor.getFlag(SCOPE, 'morte')) || 0)+degres;

    await actor.setFlag(SCOPE, 'morte', sum);

    if(sum >= 3) {
      const dead = statusOf('dead');

      if(dead && !on(actor, 'dead')) await actor.createEmbeddedDocuments('ActiveEffect', [{name:statusName('dead'), img:dead.img ?? dead.icon, icon:dead.icon ?? dead.img, statuses:['dead']}]);

      // Morto substitui Moribundo
      for(const effect of actor.effects.filter(e => e.statuses?.has('dying'))) await effect.delete();

      lines.push(t('Morreu'));
    } else lines.push(t('Falhou', {value:sum}));
  }

  await say(actor, lines, [roll]);
}

const isMainGM = () => game.users.activeGM?.id === game.user.id;
const hasDiehard = actor => actor.items.some(i => i.type === 'talent' && i.getFlag(SCOPE, 'preset') === 'duroDeMatar');

/* ---------- Aba Condições ---------- */

// Efeito de cada condição sobre as regras, para o resumo no alto da aba
function summary(actor) {
  const lines = [];
  const pen = penalty(actor);
  const block = blocking(actor);
  const limit = limiting(actor);

  if(pen) lines.push(t('ResumoPenalidade', {value:pen}));
  if(block) lines.push(t('ResumoNaoAge', {cond:statusName(block)}));
  else if(limit) lines.push(t('ResumoLimitado', {cond:statusName(limit)}));
  if(on(actor, 'defenseless')) lines.push(t('ResumoIndefeso'));
  else if(on(actor, 'vulnerability')) lines.push(t('ResumoVulneravel'));
  if(on(actor, 'prone')) lines.push(t('ResumoCaido'));
  if(on(actor, 'stuck')) lines.push(t('ResumoImovel'));
  else if(on(actor, 'slow')) lines.push(t('ResumoImpedido'));
  if(on(actor, 'dying')) lines.push(t('ResumoMoribundo', {value:Number(actor.getFlag(SCOPE, 'morte')) || 0}));

  return lines;
}

export function conditionsContext(actor) {
  const ids = [...new Set(actor.effects.filter(e => !e.disabled).flatMap(e => [...(e.statuses ?? [])]))];
  const list = ids.map(id => {
    const status = statusOf(id);

    if(!status) return null;

    return {id:id, name:statusName(id), img:status.img ?? status.icon, regra:game.i18n.has(`MM3.CONDICAO.${id}`) ? t(id) : ''};
  }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));

  const options = CONFIG.statusEffects
    .filter(s => !ids.includes(s.id))
    .map(s => ({id:s.id, name:statusName(s.id)}))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {list:list, resumo:summary(actor), options:options, count:list.length};
}

export function registerConditions() {
  // O teste é feito na hora em que o personagem fica Moribundo...
  Hooks.on('createActiveEffect', async effect => {
    const actor = effect.parent;

    if(!isMainGM() || actor?.type !== 'personnage' || !effect.statuses?.has('dying') || hasDiehard(actor)) return;

    await dyingCheck(actor);
  });

  Hooks.on('deleteActiveEffect', async effect => {
    const actor = effect.parent;

    if(!isMainGM() || actor?.type !== 'personnage' || !effect.statuses?.has('dying')) return;
    if(actor.getFlag(SCOPE, 'morte') !== undefined) await actor.unsetFlag(SCOPE, 'morte');
  });

  // ...e de novo a cada rodada, no turno dele (Duro de Matar estabiliza sozinho).
  Hooks.on('updateCombat', async (combat, changed, options) => {
    if(!isMainGM()) return;
    if(!('turn' in changed) && !('round' in changed)) return;
    if(options.direction !== 1) return;

    const actor = combat.combatant?.actor;

    if(actor?.type !== 'personnage' || !on(actor, 'dying') || hasDiehard(actor)) return;

    await dyingCheck(actor);
  });
}
