/**
 * Esforço extra (Livro Básico): um benefício por turno, pago com fadiga no início
 * do turno seguinte. Um ponto heroico evita um nível de fadiga.
 * Esforço Extraordinário: dois benefícios, dois níveis de fadiga.
 */
import { setStatus, deleteStatus, hasStatus } from "./common.mjs";
import { has, spendHeroPoint } from "./advantages.mjs";
import { isMinion } from "./capangas.mjs";

const SCOPE = 'mm3e-automated';
const LADDER = ['tired', 'exhausted', 'neutralized'];
const BENEFITS = ['acao', 'bonus2', 'bonus3', 'poder', 'facanha', 'salvamento', 'tentar', 'velocidade', 'forca'];
const t = (key, data) => data ? game.i18n.format(`MM3.EFFORT.${key}`, data) : game.i18n.localize(`MM3.EFFORT.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

const say = (actor, lines) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${t('Titre')}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
});

// Efeitos permanentes não podem ser aumentados; dinâmicos usam os pontos alocados.
const boostable = actor => [...actor.items].filter(i => i.type === 'pouvoir' && i.system.duree !== 'permanent' &&
  i.system.special !== 'dynamique' && Number(i.system.cout.rang) > 0);

// Nível de fadiga depois de pagar: -1 sem fadiga, 0 fatigado, 1 exausto, 2 incapacitado
export function fatigueAfter(actor, levels) {
  const current = LADDER.reduce((acc, id, i) => hasStatus(actor, id) ? i : acc, -1);

  return levels > 0 ? Math.min(current+levels, LADDER.length-1) : -1;
}

export async function openExtraEffort(actor) {
  if(actor.getFlag(SCOPE, 'esforco')) {
    if(await Dialog.confirm({title:t('Titre'), content:`<p>${t('Encerrar')}</p>`, defaultYes:false})) await payExtraEffort(actor);
    return;
  }

  if(hasStatus(actor, 'neutralized')) return ui.notifications.warn(t('Incapacitado'));

  const double = has(actor, 'esforcoExtraordinario') && !hasStatus(actor, 'exhausted');
  const options = BENEFITS.map(id => `<option value="${id}">${t(id)}</option>`).join('');
  const powers = boostable(actor).map(i => `<option value="${i.id}">${esc(i.name)} (${i.system.cout.rang})</option>`).join('');
  const row = (n, empty) => `<div style="margin-bottom:8px">
    <p><label>${t('Beneficio')} ${n}</label> <select name="b${n}">${empty ? '<option value="">—</option>' : ''}${options}</select></p>
    <p><label>${t('PoderAlvo')}</label> <select name="p${n}">${powers}</select></p>
  </div>`;

  const picked = await Dialog.prompt({
    title:t('Titre'),
    content:row(1)+(double ? `<p><i>${t('Extraordinario')}</i></p>${row(2, true)}` : ''),
    callback:html => [1, 2].map(n => ({id:html.find(`[name="b${n}"]`).val(), power:html.find(`[name="p${n}"]`).val()})).filter(p => p.id),
    rejectClose:false,
  });

  if(picked?.length) await applyExtraEffort(actor, picked);
}

export async function applyExtraEffort(actor, picked) {
  // Dois benefícios dobram o custo
  const state = {levels:picked.length, powers:{}, forca:0, velocidade:0};
  const lines = [];
  let bonus = 0;

  for(const {id, power} of picked) {
    let name = '';

    if(id === 'bonus2') bonus += 2;
    else if(id === 'bonus3') bonus += 3;
    else if(id === 'forca') state.forca += 1;
    else if(id === 'velocidade') state.velocidade += 1;
    else if(id === 'poder') {
      const item = actor.items.get(power);

      if(!item) return ui.notifications.warn(t('SemPoder'));

      state.powers[item.id] = (state.powers[item.id] ?? 0)+1;
      name = `: ${esc(item.name)}`;
    }

    lines.push(`<b>${t(id)}</b>${name}`);
  }

  await actor.setFlag(SCOPE, 'esforco', state);

  if(bonus) await actor.setFlag(SCOPE, 'esforcoBonus', bonus);

  for(const [id, value] of Object.entries(state.powers)) {
    const item = actor.items.get(id);

    await item.update({'system.cout.rang':Number(item.system.cout.rang)+value});
  }

  await say(actor, [...lines, t('Aviso')]);
}

// Devolve os aumentos temporários e cobra a fadiga.
export async function payExtraEffort(actor) {
  const state = actor.getFlag(SCOPE, 'esforco');

  if(!state) return;

  await actor.unsetFlag(SCOPE, 'esforco');
  await actor.unsetFlag(SCOPE, 'esforcoBonus');

  for(const [id, value] of Object.entries(state.powers ?? {})) {
    const item = actor.items.get(id);

    if(item) await item.update({'system.cout.rang':Math.max(0, Number(item.system.cout.rang)-value)});
  }

  let levels = Number(state.levels) || 1;

  while(levels > 0 && Number(actor.system.heroisme) > 0 && !isMinion(actor)) {
    const spend = await Dialog.confirm({title:t('Titre'), content:`<p>${t('PontoHeroico', {name:esc(actor.name)})}</p>`, defaultYes:false});

    if(!spend || !await spendHeroPoint(actor)) break;

    levels -= 1;
  }

  const level = fatigueAfter(actor, levels);

  if(level < 0) return say(actor, [t('SemFadiga')]);

  for(const id of LADDER.slice(0, level)) {
    if(hasStatus(actor, id)) await deleteStatus(actor, id);
  }

  await setStatus(actor, LADDER[level]);
  await say(actor, [t('Custo', {status:game.i18n.localize(CONFIG.statusEffects.find(e => e.id === LADDER[level])?.name ?? LADDER[level])})]);
}

export function registerExtraEffort() {
  Hooks.on('getActorSheetHeaderButtons', (sheet, buttons) => {
    const actor = sheet.actor;

    if(actor?.type !== 'personnage' || !actor.isOwner) return;

    buttons.unshift({class:'mm3-effort', icon:'fas fa-bolt', label:t('Titre'), onclick:() => openExtraEffort(actor)});
  });

  // O bônus vale para um teste só
  Hooks.on('createChatMessage', async (message, options, userId) => {
    if(userId !== game.user.id || !message.rolls?.length || message.flags?.core?.initiativeRoll) return;

    const actor = ChatMessage.getSpeakerActor(message.speaker);

    // O bônus de Teste de Equipe também vale para um teste só
    for(const flag of ['esforcoBonus', 'equipe']) {
      if(actor?.getFlag(SCOPE, flag)) await actor.unsetFlag(SCOPE, flag);
    }
  });
}
