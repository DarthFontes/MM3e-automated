/**
 * Absorção de Energia (automática), Nulificar, Mover Objeto e a cópia das
 * características de um alvo para uma forma do Variável (Imitar e Metamorfo).
 */
import { getDices, rollAtkTgt } from "./common.mjs";
import { has, rankOf, rollBonus } from "./advantages.mjs";
import { applyTo } from "./manoeuvres.mjs";
import { modsOf } from "./modifiers-list.mjs";
import { massOf } from "./power-effects.mjs";
import { isVariable, turnOff } from "./variable.mjs";

const SCOPE = 'mm3e-automated';
const SOCKET = 'system.mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.APRIMORADO.${key}`, data) : game.i18n.localize(`MM3.APRIMORADO.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));
const statusName = id => game.i18n.localize(CONFIG.statusEffects.find(s => s.id === id)?.name ?? id);
const normalise = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const rankPower = item => Number(item.system.cout?.rang) || 0;

const say = (actor, title, lines, rolls) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${esc(title)}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
  ...(rolls ? {rolls:rolls, sound:CONFIG.sounds.dice} : {}),
});

async function d20(score) {
  const roll = new Roll(`${getDices().dices} + ${Number(score) || 0}`);
  await roll.evaluate();

  return roll;
}

const targeted = () => game.user.targets.first()?.document ?? null;

/* ---------- Absorção de Energia ---------- */

// Ao ser alvo: a característica sobe o menor entre a graduação do poder e a do ataque
export async function absorb(actor, atk, kind, vs) {
  const rank = Number(vs)-(Number(atk.save?.[kind]?.defense) || 0);

  for(const item of actor.items ?? []) {
    if(item.type !== 'pouvoir' || item.getFlag(SCOPE, 'preset') !== 'absorcao' || !item.system.activate) continue;

    const config = item.getFlag(SCOPE, 'absorve') ?? {};
    const wanted = normalise(config.descripteur);

    // Sem característica escolhida no poder, continua pelo botão Poderes
    if(!config.trait || (wanted && !normalise(atk.descripteur).includes(wanted))) continue;

    const value = Math.min(rankPower(item), rank);
    const current = actor.getFlag(SCOPE, 'absorve');

    if(value < 1 || (current?.trait === config.trait && current.ranks >= value)) continue;

    await actor.setFlag(SCOPE, 'absorve', {trait:config.trait, ranks:value});
    await say(actor, item.name, [t('Absorveu', {value:value})]);
  }
}

/* ---------- Ataque de um efeito sem ataque próprio na ficha ---------- */

const rangedSkills = actor => [
  ...Object.values(actor.system.competence?.combatdistance?.list ?? {}).map(s => ({label:s.label, total:s.total ?? 0})),
  {label:game.i18n.localize(CONFIG.MM3.competences.dexterite), total:actor.system.competence?.dexterite?.total ?? 0},
];

const skillSelect = skills => `<div class="form-group"><label>${t('Ataque')}</label><select name="skill">${skills.map((s, i) => `<option value="${i}">${esc(s.label)} (${s.total})</option>`).join('')}</select></div>`;
const best = skills => skills.reduce((acc, s, i) => s.total > skills[acc].total ? i : acc, 0);

async function rangedHit(actor, target, score, mod, lines, rolls) {
  const defense = Number(target.system.ddesquive) || 0;
  const roll = await d20(score+mod+rollBonus(actor));
  const die = roll.total-(score+mod+rollBonus(actor));
  const hit = die !== 1 && (die === 20 || roll.total >= defense);

  rolls.push(roll);
  lines.push(`${esc(actor.name)}: <b>${roll.total}</b> / ${defense}${hit ? '' : ` — ${t('Errou')}`}`);

  return hit;
}

/* ---------- Nulificar ---------- */

export const nullifiable = target => [...target.items ?? []]
  .filter(i => i.type === 'pouvoir' && i.system.activate && !modsOf(i).some(m => m.id === 'inato'));

export async function nullify(actor, item) {
  const target = targeted()?.actor;

  if(!target || target === actor) return ui.notifications.warn(t('Marque'));

  const list = nullifiable(target);

  if(!list.length) return ui.notifications.warn(t('SemEfeito'));

  const skills = rangedSkills(actor);
  const choice = await Dialog.prompt({
    title:item.name,
    content:`<div class="form-group"><label>${t('Efeito')}</label><select name="power">${list.map(i => `<option value="${i.id}">${esc(i.name)} (${rankPower(i)})</option>`).join('')}</select></div>${skillSelect(skills).replace(`value="${best(skills)}"`, `value="${best(skills)}" selected`)}`,
    callback:html => ({power:html.find('[name=power]').val(), skill:Number(html.find('[name=skill]').val())}),
    rejectClose:false,
  });

  if(!choice) return;

  const effect = list.find(i => i.id === choice.power);
  const lines = [];
  const rolls = [];

  if(await rangedHit(actor, target, skills[choice.skill].total, 0, lines, rolls)) {
    const mine = await d20(rankPower(item)+rollBonus(actor));
    // O que for maior: a graduação do efeito ou a Vontade do alvo
    const theirs = await d20(Math.max(rankPower(effect), Number(target.system.defense?.volonte?.total) || 0));
    const success = mine.total >= theirs.total;

    rolls.push(mine, theirs);
    lines.push(`${esc(item.name)} <b>${mine.total}</b> / ${esc(effect.name)} <b>${theirs.total}</b>`);
    lines.push(t(success ? 'Nulificado' : 'Resistiu', {name:esc(effect.name)}));

    if(success) await switchOff(effect, lines);
  }

  await say(actor, item.name, lines, rolls);
}

async function switchOff(effect, lines) {
  if(effect.isOwner) await effect.update({'system.activate':false});
  else if(game.users.activeGM) game.socket.emit(SOCKET, {action:'nulify', item:effect.uuid});
  else lines.push(t('SemMJ'));
}

/* ---------- Mover Objeto ---------- */

const contest = (target, keys) => Math.max(...keys.map(([group, key]) => Number(target.system[group]?.[key]?.total) || 0));

export async function moveObject(actor, item) {
  const rank = rankPower(item);
  const skills = rangedSkills(actor);
  const modes = ['mover', 'arremessar', 'agarrar', 'derrubar', 'desarmar'];
  const choice = await Dialog.prompt({
    title:item.name,
    content:`<div class="form-group"><label>${t('Acao')}</label><select name="mode">${modes.map(m => `<option value="${m}">${t(m)}</option>`).join('')}</select></div>
      ${skillSelect(skills)}<div class="form-group"><label>${t('Concentrar')}</label><input type="checkbox" name="focus"/></div>`,
    callback:html => ({mode:html.find('[name=mode]').val(), skill:Number(html.find('[name=skill]').val()), focus:!!html.find('[name=focus]').prop('checked')}),
    rejectClose:false,
  });

  if(!choice) return;

  // A Força efetiva é a graduação; concentrar dá +1
  const force = rank+(choice.focus ? 1 : 0);

  if(choice.mode === 'mover') return say(actor, item.name, [t('Ergue', {force:force, mass:massOf(force)})]);

  const token = targeted();
  const target = token?.actor;

  if(!target || target === actor) return ui.notifications.warn(t('Marque'));

  const score = skills[choice.skill].total;

  if(choice.mode === 'arremessar') {
    // O extra permite somar Arma Improvisada e Maestria em Arremesso
    const extra = modsOf(item).some(m => m.id === 'armaImprovisada') ? rankOf(actor, 'armaImprovisada')+rankOf(actor, 'arremesso') : 0;
    const damage = force+extra;
    const atk = foundry.utils.mergeObject(foundry.utils.deepClone(CONFIG.MM3.StdAtk), {
      _id:foundry.utils.randomID(), label:item.name, type:'combatdistance', isDmg:true, isAffliction:false, critique:20, effet:damage,
      links:{skill:'', pwr:'', ability:''},
    });

    atk.save.dmg.effet = damage;

    return rollAtkTgt(actor, `${item.name} (${t('Dano', {value:damage})})`, score, {attaque:atk, strategie:{attaque:0, effet:0}}, token.id);
  }

  const lines = [];
  const rolls = [];
  const penalties = {agarrar:0, derrubar:has(actor, 'derrubar') ? 0 : -2, desarmar:has(actor, 'desarmar') ? 0 : -5};

  if(await rangedHit(actor, target, score, penalties[choice.mode], lines, rolls)) {
    if(choice.mode === 'agarrar') {
      const resist = await d20(Math.max(contest(target, [['caracteristique', 'force']]), contest(target, [['defense', 'esquive']])));
      const dc = 10+force;

      rolls.push(resist);
      lines.push(`${esc(target.name)}: <b>${resist.total}</b> / ${dc}`);

      if(resist.total >= dc) lines.push(t('Resistiu', {name:esc(target.name)}));
      else {
        const status = Math.ceil((dc-resist.total)/5) >= 2 ? 'tied' : 'restrain';

        await applyTo(target, [status], null);
        lines.push(`${esc(target.name)}: ${statusName(status)}`);
      }
    } else {
      const keys = choice.mode === 'derrubar' ? [['competence', 'acrobaties'], ['competence', 'athletisme']] : [['caracteristique', 'force']];
      const mine = await d20(force+rollBonus(actor));
      const theirs = await d20(contest(target, keys));
      const success = mine.total >= theirs.total;

      rolls.push(mine, theirs);
      lines.push(`<b>${mine.total}</b> / <b>${theirs.total}</b>`);

      if(!success) lines.push(t('Resistiu', {name:esc(target.name)}));
      else if(choice.mode === 'derrubar') {
        await applyTo(target, ['prone'], null);
        lines.push(`${esc(target.name)}: ${statusName('prone')}`);
      } else lines.push(t('Desarmou', {name:esc(target.name)}));
    }
  }

  await say(actor, `${item.name} — ${t(choice.mode)}`, lines, rolls);
}

/* ---------- Copiar as características de um alvo ---------- */

const ABILITIES = ['force', 'agilite', 'combativite', 'sensibilite', 'endurance', 'dexterite', 'intelligence', 'presence'];
const PHYSICAL = ['force', 'agilite', 'combativite', 'endurance', 'dexterite'];

// O que o alvo tem acima do personagem: cada linha vira um poder da forma
export function traitsToCopy(actor, target, physicalOnly) {
  const list = [];
  const add = (path, label, diff, parrang) => {
    if(diff > 0) list.push({path:path, label:`${label} +${diff}`, rank:diff, parrang:parrang, cost:parrang ? diff*parrang : Math.ceil(diff/2)});
  };
  const value = (who, group, key, field) => Number(who.system[group]?.[key]?.[field]) || 0;

  // Imitar copia tudo; Metamorfo, só o que é físico
  for(const key of physicalOnly ? PHYSICAL : ABILITIES) {
    add(`system.caracteristique.${key}`, game.i18n.localize(CONFIG.MM3.caracteristiques[key]), value(target, 'caracteristique', key, 'total')-value(actor, 'caracteristique', key, 'total'), 2);
  }

  for(const key of Object.keys(CONFIG.MM3.defenses ?? {})) {
    add(`system.defense.${key}`, game.i18n.localize(CONFIG.MM3.defenses[key]), value(target, 'defense', key, 'rang')-value(actor, 'defense', key, 'rang'), 1);
  }

  for(const key of Object.keys(CONFIG.MM3.competences ?? {})) {
    if(/^(combatcontact|combatdistance|expertise)$/.test(key) || ABILITIES.includes(key)) continue;

    add(`system.competence.${key}`, game.i18n.localize(CONFIG.MM3.competences[key]), value(target, 'competence', key, 'rang')-value(actor, 'competence', key, 'rang'), 0);
  }

  for(const item of target.items ?? []) {
    if(item.type !== 'pouvoir' || isVariable(item) || item.getFlag(SCOPE, 'invencao')) continue;

    list.push({item:item, label:`${item.name} (${rankPower(item)})`, cost:Number(item.system.cout?.totalTheorique) || Number(item.system.cout?.total) || 0});
  }

  return list;
}

function powerData(entry, parent, config) {
  const variable = {parent:parent.id, config:config, temp:false};

  if(entry.item) {
    const data = entry.item.toObject();

    delete data._id;
    data.system = {...data.system, activate:false, special:'standard', link:''};
    data.flags = {...data.flags, [SCOPE]:{...data.flags?.[SCOPE], variable:variable}};

    return data;
  }

  return {
    name:entry.label,
    type:'pouvoir',
    system:{type:'generaux', activate:false, cout:{rang:entry.rank, parrang:entry.parrang}},
    flags:{[SCOPE]:{preset:`augmente:${entry.path}`, variable:variable}},
  };
}

export async function copyForm(actor, parent) {
  const target = targeted()?.actor;

  if(!target || target === actor || !target.system.caracteristique) return ui.notifications.warn(t('Marque'));

  // A comparação é com o personagem sem nenhuma forma
  await turnOff(parent);

  const list = traitsToCopy(actor, target, parent.getFlag(SCOPE, 'preset') === 'metamorfo');
  const max = rankPower(parent)*5;

  if(!list.length) return ui.notifications.warn(t('NadaCopiar'));

  const choice = await Dialog.prompt({
    title:t('Copiar'),
    content:`<p>${t('Reserva', {max:max})}</p><div class="form-group"><label>${t('NomeForma')}</label><input type="text" name="name" value="${esc(target.name)}"/></div>
      <div style="max-height:320px;overflow:auto">${list.map((e, i) => `<p><label><input type="checkbox" value="${i}"/> ${esc(e.label)} — ${e.cost}</label></p>`).join('')}</div>`,
    callback:html => ({name:html.find('[name=name]').val().trim() || target.name, picked:html.find('input:checked').map((i, el) => Number(el.value)).get()}),
    rejectClose:false,
  });

  if(!choice?.picked.length) return;

  const chosen = choice.picked.map(i => list[i]);
  const used = chosen.reduce((acc, e) => acc+e.cost, 0);

  if(used > max) return ui.notifications.warn(t('Estourou', {used:used, max:max}));

  // Copiar de novo com o mesmo nome substitui a forma
  const old = actor.items.filter(i => {
    const data = i.getFlag(SCOPE, 'variable');

    return data?.parent === parent.id && data.config === choice.name;
  });

  if(old.length) await actor.deleteEmbeddedDocuments('Item', old.map(i => i.id), {mm3Variable:true});

  await actor.createEmbeddedDocuments('Item', chosen.map(e => powerData(e, parent, choice.name)), {mm3Variable:true});
  ui.notifications.info(t('FormaGuardada', {name:choice.name, used:used, max:max}));
}

export function registerEffectsExtra() {
  Hooks.once('ready', () => {
    game.socket.on(SOCKET, async data => {
      if(game.users.activeGM?.id !== game.user.id || data.action !== 'nulify') return;

      const item = await fromUuid(data.item);

      if(item) await item.update({'system.activate':false});
    });
  });
}
