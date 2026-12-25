/**
 * Vantagens de combate do Livro Básico: botões no chat (Agarrar Rápido, Ataque Dominó,
 * Interpor-se, Redirecionar, Prender Arma, Quebrar Arma), Estrangular, a manobra
 * quebrar, armas improvisadas, arremesso e Armação.
 */
import { getDices, hasStatus, rollAtkTgt } from "./common.mjs";
import { has, rankOf } from "./advantages.mjs";
import { grab, disarm, addStatuses, critThreshold } from "./manoeuvres.mjs";
import { postSave, extrasOf } from "./attack-extras.mjs";
import { attackCover } from "./cover.mjs";
import { proneMod, penalty, on } from "./conditions.mjs";
import { rangeBand } from "./alcance-regra.mjs";
import { speedOf } from "./movimento.mjs";
import { isObject, objectDefense } from "./bases.mjs";
import { hasImmunity } from "./sante.mjs";
import { modValue } from "./modifiers-list.mjs";
import { pxPerMetre } from "./area.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.TALENTO.${key}`, data) : game.i18n.localize(`MM3.TALENTO.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

// Armas do equipamento que são arremessadas (itens antigos não têm a marca: vale o nome)
const THROWN = ['azagaia', 'boleadeira', 'bumerangue', 'shuriken'];

const say = (actor, title, lines, rolls, flags=null) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
  ...(rolls ? {rolls:rolls, sound:CONFIG.sounds.dice} : {}),
  ...(flags ? {flags:{[SCOPE]:flags}} : {}),
});

/* ---------- Ataque defletido ---------- */

// A deflexão que deu certo esconde os botões de resistência da mensagem do ataque, em todos os clientes
export const deflectedBy = (messages, id) => [...messages].some(m => m.flags?.[SCOPE]?.defletido === id);

function markDeflected(id, root=null) {
  const box = root ?? $(`[data-message-id="${id}"]`);

  if(!box.length || box.find('.mm3-deflected').length) return;

  box.find('button.btnRoll').parent().remove();
  box.find('button.mm3-talent-btn, .mm3-saves, .mm3-save-all').remove();
  box.find('.message-content').append(`<p class="mm3-deflected">${game.i18n.localize('MM3.TALENTO.Defletido')}</p>`);
}

async function roll(score) {
  const dices = getDices();
  const r = new Roll(`${dices.dices} + ${Number(score) || 0}`);
  await r.evaluate();

  return {total:r.total, die:r.total-(Number(score) || 0), roll:r};
}

const sceneToken = actor => canvas.scene?.tokens.find(tk => tk.actor?.uuid === actor?.uuid) ?? null;
const targeted = () => game.user.targets.first()?.document ?? null;

// Espaço entre as bordas dos dois tokens, em pixels
export function gapBetween(a, b, size) {
  const axis = (p, s) => Math.max(0, Math.max(a[p], b[p])-Math.min(a[p]+a[s]*size, b[p]+b[s]*size));

  return Math.max(axis('x', 'width'), axis('y', 'height'));
}

const gap = (a, b) => gapBetween(a, b, canvas.grid.size);

// Distância entre dois tokens em metros: o espaço entre as bordas dividido pelos pixels por metro
export const tokenMetres = (a, b, size, perMetre) => a && b ? gapBetween(a, b, size)/perMetre : 0;

const adjacent = (a, b) => !!a && !!b && gap(a, b) < canvas.grid.size/2;

/* ---------- Maestria em Arremesso ---------- */

export function thrownBonus(actor, atk) {
  const rank = rankOf(actor, 'arremesso');

  if(!rank || atk?.type !== 'combatdistance') return 0;

  const item = actor.items?.get?.(atk.auto);

  if(item?.type !== 'equipement') return 0;

  const marked = (item.getFlag(SCOPE, 'arma') ?? []).some(w => w.thrown);

  return marked || THROWN.some(id => item.name === game.i18n.localize(`MM3.EQUIP.${id}.Nom`)) ? rank : 0;
}

/* ---------- Ataques improvisados ---------- */

const skillsOf = (actor, type) => {
  const list = Object.values(actor.system.competence?.[type]?.list ?? {});
  const base = type === 'combatcontact' ? 'combativite' : 'dexterite';
  const out = list.map(s => ({label:s.label, total:s.total ?? 0}));

  out.push({label:game.i18n.localize(CONFIG.MM3.competences[base]), total:actor.system.competence?.[base]?.total ?? 0});

  return out;
};

// Ataque montado na hora: a arma é um objeto qualquer
async function improvise(actor, {type, name, bonus}) {
  const target = targeted();

  if(!target) return ui.notifications.warn(t('Marque'));

  const skills = skillsOf(actor, type);
  // Arma Improvisada usa a perícia Desarmado
  const unarmed = Math.max(0, skills.findIndex(s => /desarm|unarm|mains nues|disarm/i.test(s.label)));
  const choice = await Dialog.prompt({
    title:name,
    content:`<div class="form-group"><label>${t('Pericia')}</label><select name="skill">${skills.map((s, i) => `<option value="${i}" ${i === unarmed ? 'selected' : ''}>${esc(s.label)} (${s.total})</option>`).join('')}</select></div>`,
    callback:html => Number(html.find('select[name=skill]').val()),
    rejectClose:false,
  });

  if(choice === null || choice === undefined) return;

  const effect = (Number(actor.system.caracteristique?.force?.total) || 0)+bonus;
  const atk = foundry.utils.mergeObject(foundry.utils.deepClone(CONFIG.MM3.StdAtk), {
    _id:foundry.utils.randomID(),
    label:name,
    type:type,
    isDmg:true,
    isAffliction:false,
    critique:20,
    effet:effect,
    links:{skill:'', pwr:'', ability:''},
  });

  atk.save.dmg.effet = effect;

  await rollAtkTgt(actor, `${name} (${t('Dano', {value:effect})})`, skills[choice].total, {attaque:atk, strategie:{attaque:0, effet:0}}, target.id);
}

export const improvisedWeapon = actor => improvise(actor, {type:'combatcontact', name:t('Improvisada'), bonus:rankOf(actor, 'armaImprovisada')-1});
export const improvisedThrow = actor => improvise(actor, {type:'combatdistance', name:t('Arremesso'), bonus:rankOf(actor, 'arremesso')});

/* ---------- Ataque repetido contra outro alvo ---------- */

// Mesmo bônus e mesmo efeito do primeiro; só as circunstâncias do novo alvo mudam
async function strikeAgain(data, token, label) {
  const attacker = await fromUuid(data.actor);
  const target = token.actor;

  if(!attacker || !target) return;

  const atk = JSON.parse(data.atk);
  const str = JSON.parse(data.str);
  const distance = atk.type === 'combatdistance';
  const object = isObject(target);
  const defense = object ? objectDefense(target) : Number(distance ? target.system.ddesquive : target.system.ddparade);
  const result = await roll(data.score+proneMod(attacker, target, atk)+attackCover(attacker, target, atk).mod);
  const critical = result.die >= critThreshold(attacker, atk);
  const hit = result.die !== 1 && (critical || result.total >= defense);

  await say(attacker, label, [`${esc(token.name)}: <b>${result.total}</b> / ${defense}`, t(hit ? 'Acertou' : 'Errou')], [result.roll]);

  if(!hit) return false;

  const linked = !(atk.links.pwr === '' && atk.links.ability === '');
  const btn = [['dmg', atk.isDmg], ['affliction', atk.isAffliction]]
    .filter(([kind, used]) => used && (!object || atk.save[kind].type === 'robustesse'))
    .map(([kind]) => ({typeAtk:kind, saveType:atk.save[kind].type, vs:Number(linked ? atk.effet : atk.save[kind].effet)+Number(str.effet)+Number(atk.save[kind].defense)}));

  await postSave(attacker, {name:label, btn:btn, atk:data.atk, str:data.str, target:token.id});

  return true;
}

// Teleguiado: o ataque que errou tenta de novo (uma tentativa por graduação, uma por rodada)
async function homing(data, message) {
  const attacker = await fromUuid(data.actor);
  const token = canvas.scene.tokens.find(tk => tk.id === data.target);

  if(!attacker || !token) return;

  const rank = extrasOf(attacker, JSON.parse(data.atk)).homing;
  const used = Number(message?.getFlag(SCOPE, 'teleguiado')) || 0;

  if(used >= rank) return;

  try { await message.setFlag(SCOPE, 'teleguiado', used+1); } catch(err) { console.warn(err); }

  const hit = await strikeAgain(data, token, t('Teleguiado'));

  // Acertou: não há mais tentativas
  if(hit) { try { await message.setFlag(SCOPE, 'teleguiado', rank); } catch(err) { console.warn(err); } }
}

/* ---------- Botões nas mensagens de ataque ---------- */

async function quickGrab(data) {
  const actor = await fromUuid(data.actor);
  const target = canvas.scene.tokens.find(tk => tk.id === data.target)?.actor;

  if(actor && target) await grab(actor, target, 0, true);
}

async function domino(data) {
  const next = targeted();

  if(!next || next.id === data.target) return ui.notifications.warn(t('Marque'));

  const previous = canvas.scene.tokens.find(tk => tk.id === data.target);
  const attacker = await fromUuid(data.actor);

  // Com uma graduação, só capangas adjacentes ao anterior
  if(rankOf(attacker, 'ataqueDomino') < 2 && previous && !adjacent(previous, next)) return ui.notifications.warn(t('NaoAdjacente'));

  await strikeAgain({...data, target:next.id}, next, t('Domino'));
}

async function interpose(data, actor) {
  const combat = game.combat?.started ? `${game.combat.id}.${game.combat.round}` : null;

  if(combat && actor.getFlag(SCOPE, 'interpor') === combat) return ui.notifications.warn(t('UmaPorRodada'));

  const mine = sceneToken(actor);
  const ally = canvas.scene.tokens.find(tk => tk.id === data.target);
  const attacker = await fromUuid(data.actor);
  const speed = speedOf(actor);

  if(!mine || !ally || !attacker) return;

  if(speed && gap(mine, ally)/canvas.dimensions.size*canvas.dimensions.distance > speed) return ui.notifications.warn(t('Longe'));
  if(combat) await actor.setFlag(SCOPE, 'interpor', combat);

  await say(actor, t('Interpor'), [t('Interposto', {name:esc(actor.name), ally:esc(ally.name)})]);
  await postSave(attacker, {name:data.name, btn:data.btn, atk:data.atk, str:data.str, target:mine.id});
}

/* ---------- Deflexão ---------- */

// Poder Deflexão ligado de um personagem (o seu ou o de quem defende os outros)
export const deflector = actor => [...actor?.items ?? []].find(i => i.type === 'pouvoir' && i.getFlag(SCOPE, 'preset') === 'deflexao' && i.system.activate) ?? null;

// Quem defende: um só personagem com Deflexão ligada defende direto; havendo vários, o jogador escolhe (o alvo vem marcado)
export async function chooseGuard(guards, targetId) {
  if(guards.length <= 1) return guards[0] ?? null;

  const rows = guards.map(tk => `<option value="${tk.id}" ${tk.id === targetId ? 'selected' : ''}>${esc(tk.name ?? tk.actor?.name)}</option>`).join('');
  const id = await Dialog.prompt({
    title:t('Defletir'),
    content:`<div class="form-group"><label>${t('QuemDefende')}</label><select name="guard">${rows}</select></div>`,
    callback:html => html.find('[name="guard"]').val(),
    rejectClose:false,
  });

  return guards.find(tk => tk.id === id) ?? null;
}

// Alcance da Deflexão (graduação x 7,5 m curto, x 15 m médio, x 30 m longo): -2 no médio, -5 no longo, nada além
export function deflectRange(rank, metres) {
  // Sem graduação só alcança quem está colado (mesma regra de antes)
  if(!(Number(rank) > 0)) return {penalty:0, out:metres > 0};

  const result = rangeBand(rank, metres);

  return result.out ? {penalty:0, out:true} : {penalty:result.mod, out:false};
}

// Distância entre dois tokens, em metros
const metresBetween = (a, b) => tokenMetres(a, b, canvas.grid.size, pxPerMetre());

// Resultado da Deflexão: o d20 de 10 ou menos conta 10 a mais; ganha quem passa o ataque (empate é do atacante)
export const deflectOutcome = (die, bonus, attackTotal) => {
  const total = die+bonus+(die <= 10 ? 10 : 0);

  return {total:total, success:total > Number(attackTotal)};
};

// Deflexão no lugar da defesa ativa. options.distance (em metros) substitui a medida entre os tokens.
export async function deflect(data, actor, item, options={}) {
  const rank = Number(item.system.cout?.rang) || 0;
  const target = canvas.scene.tokens.find(tk => tk.id === data.target);
  const distance = options.distance ?? metresBetween(options.token, target);
  const range = deflectRange(rank, distance);

  if(range.out) return ui.notifications.warn(t('ForaDeAlcance'));

  const r = await roll(rank+range.penalty+penalty(actor));
  const {total, success} = deflectOutcome(r.die, rank+range.penalty+penalty(actor), data.total);
  const lines = [`<b>${total}</b> / ${data.total}${range.penalty ? ` (${t('PenalidadeDistancia', {value:range.penalty})})` : ''}`, t(success ? 'Defletido' : 'NaoDefletido')];

  await say(actor, t('Defletir'), lines, [r.roll], success && options.messageId ? {defletido:options.messageId} : null);

  // Reflexão (e Redirecionar): depois de defletir, o ataque volta ao atacante
  if(!success || modValue(item, 'refletir') === null) return;

  const origin = canvas.scene.tokens.find(tk => tk.actor?.uuid === data.actor);

  if(!origin) return;

  await ChatMessage.create({
    speaker:ChatMessage.getSpeaker({actor:actor}),
    content:`<h3>${t('Defletir')}</h3><p>${t('PodeRefletir')}</p>`,
    flags:{[SCOPE]:{refletir:{actor:actor.uuid, from:{token:origin.id}, atk:data.atk, str:data.str, redirect:modValue(item, 'redirecionar') !== null}}},
  });
}

async function redirect(data) {
  const next = targeted();
  const defender = canvas.scene.tokens.find(tk => tk.id === data.target);
  const attacker = await fromUuid(data.actor);

  if(!next || next.id === data.target) return ui.notifications.warn(t('Marque'));
  if(!defender?.actor || !attacker) return;
  if(!adjacent(defender, next)) return ui.notifications.warn(t('NaoAdjacente'));

  const skill = (actor, key) => Number(actor.system.competence?.[key]?.total) || 0;
  const a = await roll(skill(defender.actor, 'duperie')+penalty(defender.actor));
  const d = await roll(Math.max(skill(attacker, 'duperie'), skill(attacker, 'perspicacite'))+penalty(attacker));
  const success = a.total >= d.total;

  await say(defender.actor, t('Redirecionar'), [`<b>${a.total}</b> / <b>${d.total}</b>`, t(success ? 'Ludibriou' : 'NaoLudibriou')], [a.roll, d.roll]);

  if(success) await strikeAgain(data, next, t('Redirecionar'));
}

const defending = title => Dialog.confirm({title:title, content:`<p>${t('Defendendo')}</p>`});

const bestClose = actor => Math.max(...skillsOf(actor, 'combatcontact').map(s => s.total));

async function disarmBack(data) {
  const defender = canvas.scene.tokens.find(tk => tk.id === data.target)?.actor;
  const attacker = await fromUuid(data.actor);

  if(!defender || !attacker || !await defending(t('PrenderArma'))) return;

  await disarm(defender, attacker, bestClose(defender), Number(defender.system.caracteristique?.force?.total) || 0);
}

async function breakBack(data) {
  const defender = canvas.scene.tokens.find(tk => tk.id === data.target)?.actor;
  const attacker = await fromUuid(data.actor);

  if(!defender || !attacker || !await defending(t('QuebrarArma'))) return;

  await smash(defender, attacker, bestClose(defender));
}

/* ---------- Quebrar (objeto segurado) ---------- */

export async function smash(actor, target, bonus) {
  const force = Number(actor.system.caracteristique?.force?.total) || 0;
  const damage = await Dialog.prompt({
    title:t('Quebrar'),
    content:`<div class="form-group"><label>${t('DanoArma')}</label><input type="number" name="damage" value="${force}"/></div>`,
    callback:html => Number(html.find('input[name=damage]').val()) || 0,
    rejectClose:false,
  });

  if(damage === null || damage === undefined) return;

  // Quebrar Aprimorado: sem a penalidade contra objetos segurados
  const mod = has(actor, 'quebrar') ? 0 : -5;
  const parade = Number(target.system.ddparade) || 0;
  const hit = await roll(bonus+mod+penalty(actor)+proneMod(actor, target, {type:'combatcontact'}));
  const success = hit.die !== 1 && (hit.die === 20 || hit.total >= parade);
  const lines = [`${esc(actor.name)}: <b>${hit.total}</b> / ${parade}${mod ? ` (${mod})` : ''}`];

  lines.push(success ? t('DanoObjeto', {name:esc(target.name), dc:15+damage}) : t('Errou'));

  await say(actor, t('Quebrar'), lines, [hit.roll]);
}

/* ---------- Estrangular ---------- */

const held = actor => on(actor, 'restrain') || on(actor, 'tied');

export async function offerChoke(actor, target) {
  if(!has(actor, 'estrangular')) return;

  await ChatMessage.create({
    speaker:ChatMessage.getSpeaker({actor:actor}),
    content:`<p>${t('PodeEstrangular', {name:esc(target.name)})}</p><button type="button" class="btnEstrangular">${t('Estrangular')}</button>`,
    flags:{[SCOPE]:{estrangular:{actor:actor.uuid, target:target.uuid}}},
  });
}

async function startChoke(data) {
  const actor = await fromUuid(data.actor);
  const target = await fromUuid(data.target);

  if(!actor?.isOwner || !target) return;
  if(!game.combat?.started) return ui.notifications.warn(t('SemCombate'));
  if(hasImmunity(target, 'sufocamento', 'suporteVital')) return say(actor, t('Estrangular'), [`${esc(target.name)}: ${game.i18n.localize('MM3.IMUNIDADE.sufocamento')}`]);

  const list = (actor.getFlag(SCOPE, 'estrangulando') ?? []).filter(e => e.target !== data.target);
  // Prende o fôlego por 10 rodadas mais o dobro do Vigor
  const breath = Math.max(0, 10+2*(Number(target.system.caracteristique?.endurance?.total) || 0));

  await actor.setFlag(SCOPE, 'estrangulando', [...list, {target:data.target, rounds:0, tests:0, breath:breath}]);
  await say(actor, t('Estrangular'), [t('Sufocando', {name:esc(target.name), rounds:breath})]);
}

// No fim de cada turno de quem estrangula
async function onChokeTurn(combat, changed, options) {
  if(game.users.activeGM?.id !== game.user.id) return;
  if(!('turn' in changed) && !('round' in changed)) return;
  if(options.direction !== 1) return;

  const actor = combat.combatants.get(combat.previous?.combatantId)?.actor;
  const list = actor?.getFlag(SCOPE, 'estrangulando') ?? [];

  if(!list.length) return;

  const next = [];

  for(const entry of list) {
    const target = await fromUuid(entry.target);

    // Soltou, escapou ou não precisa respirar
    if(!target || !held(target) || hasImmunity(target, 'sufocamento', 'suporteVital')) continue;

    const e = {...entry, rounds:entry.rounds+1};

    next.push(e);

    if(e.rounds <= e.breath) continue;

    if(hasStatus(target, 'neutralized')) {
      if(!hasStatus(target, 'dying')) {
        await addStatuses(target, ['dying'], null);
        await say(target, t('Estrangular'), [t('Moribundo', {name:esc(target.name)})]);
      }

      continue;
    }

    const save = await roll((Number(target.system.defense?.vigueur?.total) || 0)+penalty(target));
    const dc = 10+e.tests;
    const lines = [`${esc(target.name)}: <b>${save.total}</b> / ${dc}`];

    e.tests += 1;

    if(save.total < dc) {
      await addStatuses(target, ['neutralized'], null);
      lines.push(t('Desmaiou'));
    } else lines.push(t('Aguentou'));

    await say(target, t('Estrangular'), lines, [save.roll]);
  }

  await actor.setFlag(SCOPE, 'estrangulando', next);
}

/* ---------- Armação ---------- */

// Quem, além de quem fintou, deve aproveitar: a condição dura até o fim do turno do último aliado
export async function setUp(actor) {
  const rank = rankOf(actor, 'armacao');
  const own = sceneToken(actor);

  if(!rank || !own || !game.combat?.started) return null;

  const allies = game.combat.combatants.filter(c => c.actor && c.actor.uuid !== actor.uuid && c.token?.disposition === own.disposition);

  if(!allies.length) return null;

  const chosen = await Dialog.prompt({
    title:t('Armacao'),
    content:`<p>${t('Aliados', {rank:rank})}</p>${allies.map(c => `<p><label><input type="checkbox" value="${c.id}"/> ${esc(c.name)}</label></p>`).join('')}`,
    callback:html => html.find('input:checked').map((i, el) => el.value).get().slice(0, rank),
    rejectClose:false,
  });

  if(!chosen?.length) return null;

  const turns = game.combat.turns;
  const distance = id => (turns.findIndex(c => c.id === id)-game.combat.turn+turns.length)%turns.length;
  const picked = allies.filter(c => chosen.includes(c.id)).sort((a, b) => distance(a.id)-distance(b.id));

  return {source:picked.at(-1).actor.uuid, names:picked.map(c => esc(c.name)).join(', ')};
}

/* ---------- Registro ---------- */

function buttonsFor(data, message) {
  const attacker = fromUuidSync(data.actor);
  const defender = canvas.scene?.tokens.find(tk => tk.id === data.target)?.actor;
  const list = [];

  if(!attacker || !defender) return list;

  const atk = JSON.parse(data.atk);
  const item = attacker.items?.get?.(atk.auto);
  const unarmed = atk.type === 'combatcontact' && !atk.auto && !atk.links?.pwr;
  const weapon = atk.type === 'combatcontact' && item?.type === 'equipement';
  const direct = !atk.area?.has;

  if(data.hit) {
    if(attacker.isOwner && unarmed && has(attacker, 'agarrarRapido')) list.push(['AgarrarRapido', () => quickGrab(data)]);
    if(attacker.isOwner && direct && has(attacker, 'ataqueDomino')) list.push(['Domino', () => domino(data)]);

    // Deflexão: ataque à distância direto; quem tem o poder ligado, o alvo ou outro personagem seu
    if(direct && atk.type === 'combatdistance' && data.total) {
      const guards = canvas.scene.tokens.filter(tk => tk.actor?.isOwner && tk.actor.uuid !== data.actor && deflector(tk.actor));

      if(guards.length) {
        list.push(['Defletir', async () => {
          const guard = await chooseGuard(guards, data.target);

          if(guard) await deflect(data, guard.actor, deflector(guard.actor), {token:guard, messageId:message?.id});
        }]);
      }
    }

    if(direct) {
      const mine = canvas.scene.tokens.find(tk => tk.actor?.isOwner && tk.id !== data.target && tk.actor.uuid !== data.actor && has(tk.actor, 'interpor'));

      if(mine) list.push(['Interpor', () => interpose(data, mine.actor)]);
    }
  } else if(defender.isOwner) {
    if(direct && has(defender, 'redirecionar')) list.push(['Redirecionar', () => redirect(data)]);
    if(weapon && has(defender, 'prenderArma')) list.push(['PrenderArma', () => disarmBack(data)]);
    if(weapon && has(defender, 'quebrarArma')) list.push(['QuebrarArma', () => breakBack(data)]);
  }

  // Teleguiado: o ataque à distância que errou pode tentar de novo
  if(!data.hit && attacker.isOwner && atk.type === 'combatdistance' && (Number(message?.getFlag?.(SCOPE, 'teleguiado')) || 0) < extrasOf(attacker, atk).homing) {
    list.push(['Teleguiado', () => homing(data, message)]);
  }

  return list;
}

// Imunidade com Reflexão: um ataque normal com o modificador de quem refletiu, contra o atacante
// (ou, com Redirecionar, contra o alvo marcado, dentro do alcance do ataque)
async function reflectBack(data) {
  const defender = await fromUuid(data.actor);
  const origin = canvas.scene.tokens.find(tk => tk.id === data.from?.token);
  const atk = JSON.parse(data.atk);
  const marked = targeted();
  const token = data.redirect && marked && marked.actor?.uuid !== defender?.uuid ? marked : origin;

  if(!defender || !token) return ui.notifications.warn(t('SemAtacante'));

  const skills = skillsOf(defender, atk.type === 'combatdistance' ? 'combatdistance' : 'combatcontact').map(s => s.total);

  // Um ataque de área refletido vira um ataque comum contra um só alvo
  if(atk.area?.has) atk.area = {...atk.area, has:false};

  await strikeAgain({actor:data.actor, atk:JSON.stringify(atk), str:data.str, score:Math.max(...skills)+penalty(defender)}, token, t('Refletir'));
}

// Teleguiado: no início do turno do atacante, avisa dos ataques errados que ainda têm tentativas
const HOMING_WINDOW = 20*60*1000;

export function pendingHoming(messages, actorUuid, now) {
  return messages.filter(m => {
    const data = m.flags?.[SCOPE]?.ataque;

    if(!data || data.hit || data.actor !== actorUuid || now-m.timestamp > HOMING_WINDOW) return false;

    const attacker = fromUuidSync(data.actor);
    const atk = data.atk ? JSON.parse(data.atk) : null;

    return atk?.type === 'combatdistance' && (Number(m.flags?.[SCOPE]?.teleguiado) || 0) < (attacker ? extrasOf(attacker, atk).homing : 0);
  });
}

async function onHomingTurn(combat, changed, options) {
  if(game.users.activeGM?.id !== game.user.id) return;
  if(!('turn' in changed) && !('round' in changed)) return;
  if(options.direction !== 1) return;

  const actor = combat.combatant?.actor;

  if(!actor) return;

  const pending = pendingHoming(game.messages.contents, actor.uuid, Date.now());

  if(!pending.length) return;

  const names = pending.map(m => `${esc(m.flags[SCOPE].ataque.name || '—')} → ${esc(canvas.scene?.tokens.get(m.flags[SCOPE].ataque.target)?.name ?? '?')}`).join('; ');
  const owners = game.users.filter(u => actor.testUserPermission(u, 'OWNER')).map(u => u.id);

  await ChatMessage.create({
    speaker:ChatMessage.getSpeaker({actor:actor}),
    whisper:[...new Set([...game.users.filter(u => u.isGM).map(u => u.id), ...owners])],
    content:`<p>${t('TeleguiadoPendente', {names:names})}</p>`,
  });
}

export function registerTalents() {
  Hooks.on('updateCombat', onChokeTurn);
  Hooks.on('updateCombat', onHomingTurn);

  Hooks.on('renderChatMessage', (message, html) => {
    const choke = message.flags?.[SCOPE]?.estrangular;

    if(choke) html.find('button.btnEstrangular').click(() => startChoke(choke));

    // Ataque defletido: o resultado da deflexão esconde os botões do ataque; o ataque também se esconde ao ser lido de novo
    const deflectedId = message.flags?.[SCOPE]?.defletido;

    if(deflectedId) markDeflected(deflectedId);
    if(deflectedBy(game.messages, message.id)) markDeflected(message.id, html);

    const reflect = message.flags?.[SCOPE]?.refletir;

    if(reflect && fromUuidSync(reflect.actor)?.isOwner) {
      const button = $(`<button type="button" class="mm3-talent-btn">${t('Refletir')}</button>`);

      button.click(() => reflectBack(reflect));
      html.find('.message-content').append(button);
    }

    const data = message.flags?.[SCOPE]?.ataque;

    if(!data) return;

    // Ataque já defletido: nada de Defletir, Interpor etc.
    if(deflectedBy(game.messages, message.id)) return;

    for(const [key, action] of buttonsFor(data, message)) {
      const button = $(`<button type="button" class="mm3-talent-btn">${t(key)}</button>`);

      button.click(action);
      html.find('.message-content').append(button);
    }
  });
}
