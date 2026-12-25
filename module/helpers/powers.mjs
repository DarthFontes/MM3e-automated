/**
 * Bouton "Poderes" : jets et calculs propres aux effets qui ne sont ni une attaque,
 * ni un bonus, ni un déplacement. Les effets narratifs affichent un rappel.
 */
import { EFFECT_ACTIONS, distanceText, timeOf } from "./power-effects.mjs";
import { remaining, durationText } from "./imortalidade.mjs";
import { getDices, setStatus } from "./common.mjs";
import { modValue } from "./modifiers-list.mjs";
import { POWERS } from "./powers-list.mjs";
import { listTraits, healingPowers, needsTime, passMinute } from "./sante.mjs";
import { sensesOf } from "./cover.mjs";
import { sensesChosen, distancePenalty, degreesOf } from "./sentidos.mjs";

const SCOPE = 'mm3e-automated';
const SOCKET = 'system.mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.POWER.${key}`, data) : game.i18n.localize(`MM3.POWER.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

const presetOf = item => item.getFlag(SCOPE, 'preset') ?? '';
const rankOf = item => Number(item.system.cout?.rang) || 0;
const known = actor => actor.items.filter(i => i.type === 'pouvoir' && POWERS.includes(presetOf(i)));

// Bonus de saisie : Élongation (+1 par rang) et Membres supplémentaires (+5 au plus)
export function grabBonus(actor) {
  const best = preset => Math.max(0, ...actor.items.filter(i => i.type === 'pouvoir' && presetOf(i) === preset && i.system.activate).map(rankOf));

  // O bônus de Alongamento é limitado pelo NP
  const np = Number(actor.system?.puissance) || 0;
  const stretch = best('alongamento');

  return (np ? Math.min(stretch, np) : stretch)+Math.min(best('membrosExtras'), 5);
}

// Mudança de tamanho por Crescimento (+1 por graduação) e Encolhimento (−1), só com o efeito ligado
export function sizeShift(actor) {
  const sum = preset => actor.items.filter(i => i.type === 'pouvoir' && presetOf(i) === preset && i.system.activate).reduce((total, i) => total+rankOf(i), 0);

  return sum('croissance')-sum('retrecissement');
}

export const morphBonus = actor => actor.items.some(i => i.type === 'pouvoir' && presetOf(i) === 'morfar' && i.system.activate) ? 20 : 0;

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

const targets = () => [...game.user.targets].map(token => token.actor).filter(a => a?.type === 'personnage');

// Distance approximative (en mètres) d'un rang de distance
const metres = rank => {
  const value = 8*2**rank;

  return value >= 1000 ? `${Math.round(value/1000)} km` : `${value} m`;
};

// Sentidos: lista as opções marcadas ou faz o teste de Percepção (distância, Sentido de Perigo, Rastrear)
async function senses(actor, item) {
  const chosen = sensesChosen(item);
  const names = Object.keys(chosen).map(id => `${game.i18n.localize(`MM3.SENTIDOS.${id}`)}${chosen[id] > 1 ? ` ×${chosen[id]}` : ''}`);
  const info = names.length ? t('SentidosInfo', {list:names.join('; ')}) : t('SentidosNenhum');
  const acts = [['lista', t('SentidosListar')], ['percepcao', t('SentidosPercepcao')]];

  if(chosen.perigo) acts.push(['perigo', t('SentidosPerigo')]);
  if(chosen.rastrear || chosen.rastrear2) acts.push(['rastrear', t('SentidosRastrear')]);

  const field = (label, input) => `<div class="form-group"><label>${label}</label>${input}</div>`;
  const data = await ask(item.name, [
    field(t('SentidosUso'), `<select name="act">${acts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`),
    field(t('SentidosDistancia'), '<input type="number" name="dist" value="0" min="0">'),
    field(t('SentidosCD'), '<input type="number" name="dc" value="10">'),
    field(t('SentidosModificador'), '<input type="number" name="mod" value="0">'),
  ].join(''));

  if(!data) return;
  if(data.act === 'lista') return say(actor, item.name, [info]);

  const dc = Number(data.dc) || 10;
  const mod = Number(data.mod) || 0;
  const penalty = data.act === 'percepcao' ? distancePenalty(data.dist, chosen.estendido) : 0;
  const roll = await d20((Number(actor.system.competence?.perception?.total) || 0)+penalty+mod);
  const lines = [info];

  if(data.act === 'percepcao') lines.push(t('SentidosResultado', {total:roll.total, distance:Number(data.dist) || 0, penalty:penalty}));
  if(data.act === 'perigo') lines.push(t(`SentidosPerigo${Math.min(2, degreesOf(roll.total, dc))}`, {total:roll.total, dc:dc}));
  if(data.act === 'rastrear') lines.push(t(roll.total >= dc ? 'SentidosRastrearOk' : 'SentidosRastrearFalha', {total:roll.total, dc:dc}));

  await say(actor, item.name, lines, [roll]);
}

function needTarget() {
  const target = targets()[0];

  if(!target) ui.notifications.warn(t('SansCible'));

  return target;
}

async function ask(title, content) {
  return new Promise(resolve => {
    new Dialog({
      title:title,
      content:`<form>${content}</form>`,
      buttons:{ok:{label:t('OK'), callback:html => resolve(Object.fromEntries(html.find('[name]').map((i, el) => [[el.name, el.value]]).get()))}},
      default:'ok',
      close:() => resolve(null),
    }).render(true);
  });
}

const info = key => async (actor, item) => say(actor, item.name, [t(key, {rank:rankOf(item), dc:10+rankOf(item), distance:metres(rankOf(item))})]);

async function summon(actor, item, duplicate) {
  const rank = rankOf(item);

  if(!game.user.can('ACTOR_CREATE')) return ui.notifications.warn(t('SansDroit'));

  const has = id => modValue(item, id) !== null;
  // Capangas Múltiplos: cada aplicação (2 pontos por graduação) dobra a quantidade
  const max = 2**Math.floor((modValue(item, 'multiplosLacaios') ?? 0)/2);
  // Horda invoca todos de uma vez; sem ela, um por uso
  const horde = has('horda') && max > 1;
  const count = horde ? Math.min(max, 16) : 1;
  const statuses = [...(has('ativo') || has('heroico') ? [] : ['dazed']), ...(has('controlados') ? ['controlled'] : [])];
  const lines = [];
  let first = null;

  for(let n = 1;n <= count;n++) {
    const data = duplicate ? actor.toObject() : {type:'personnage', ownership:actor.ownership};

    delete data._id;
    data.name = `${actor.name} (${item.name})${count > 1 ? ` ${n}` : ''}`;

    // La copie n'a pas le pouvoir de duplication.
    if(duplicate) {
      data.items = data.items.filter(i => i._id !== item.id);
      // A duplicata é um capanga (a menos que seja Heróica) e não tem pontos heroicos
      data.flags = {...data.flags, [SCOPE]:{...data.flags?.[SCOPE], capanga:!has('heroico')}};
      data.system = {...data.system, heroisme:0};
    } else {
      data.system = {pp:{base:rank*15}};
      // Heróico: não segue as regras de capangas, é um personagem normal
      data.flags = has('heroico') ? {} : {[SCOPE]:{capanga:true}};
    }

    const created = await Actor.create(data);

    for(const status of statuses) await setStatus(created, status);

    first ??= created;
    lines.push(t('Cree', {name:esc(created.name), points:rank*15, rank:rank}));
  }

  if(statuses.length) lines.push(t('LacaioEstados', {list:statuses.map(s => game.i18n.localize(CONFIG.statusEffects.find(e => e.id === s)?.name ?? s)).join(', ')}));
  if(max > 1) lines.push(t('LacaioMaximo', {max:max}));

  if(horde) {
    const {addStatuses} = await import("./manoeuvres.mjs");
    const combatant = game.combat?.combatants.find(c => c.actor?.id === actor.id);

    await addStatuses(actor, ['vulnerability'], combatant?.uuid);
    lines.push(t('HordaVulneravel'));
  }

  await say(actor, item.name, lines);
  first.sheet.render(true);
}

const ACTIONS = {
  deflexao:async (actor, item) => {
    const rank = rankOf(item);
    const roll = await d20(rank);
    const die = roll.total-rank;
    const total = die <= 10 ? roll.total+10 : roll.total;

    await say(actor, item.name, [t('Deflexao', {total:total})], [roll]);
  },
  leituraMental:async (actor, item) => {
    const target = needTarget();

    if(!target) return;

    const a = await d20(rankOf(item));
    const d = await d20(target.system.defense?.volonte?.total ?? 0);
    let degre = a.total >= d.total ? Math.floor((a.total-d.total)/5)+1 : 0;
    const lines = [`${a.total} / ${d.total} (${esc(target.name)})`];

    // Cumulativo: os graus de sucesso se somam contra o mesmo alvo
    if(modValue(item, 'cumulativo') !== null) {
      const contacts = actor.getFlag(SCOPE, 'leitura') ?? {};

      if(degre) {
        degre += contacts[target.id] ?? 0;
        await actor.setFlag(SCOPE, 'leitura', {...contacts, [target.id]:degre});
        lines.push(t('LeituraSoma', {degre:degre}));
      }
    }

    await say(actor, item.name, [...lines, t(`Lecture${Math.min(degre, 4)}`)], [a, d]);
  },
  nulificar:async (actor, item) => (await import("./effects-extra.mjs")).nullify(actor, item),
  ilusao:async (actor, item) => {
    const list = targets();

    if(!list.length) return ui.notifications.warn(t('SansCible'));

    const dc = 10+rankOf(item);
    const lines = [];
    const rolls = [];

    for(const target of list) {
      // Contra-ataca Ilusão: percebe que não é real, sem teste
      if(sensesOf(target).contraIlusao) {
        lines.push(t('IlusaoContra', {name:esc(target.name)}));
        continue;
      }

      const roll = await d20(target.system.competence?.perspicacite?.total ?? 0);

      rolls.push(roll);
      lines.push(`${esc(target.name)} : ${roll.total} / ${dc} — ${t(roll.total >= dc ? 'Percue' : 'Crue')}`);
    }

    await say(actor, item.name, lines, rolls.length ? rolls : undefined);
  },
  controleSorte:async (actor, item) => {
    const target = needTarget();
    const points = Number(actor.system.heroisme) || 0;

    if(!target) return;
    if(points < 1) return ui.notifications.warn(t('SansPH'));
    if(!target.isOwner && !game.users.activeGM) return ui.notifications.warn(t('SansMJ'));

    await actor.update({'system.heroisme':points-1});

    if(target.isOwner) await target.update({'system.heroisme':(Number(target.system.heroisme) || 0)+1});
    else game.socket.emit(SOCKET, {action:'hero', target:target.uuid});

    await say(actor, item.name, [t('PointDonne', {name:esc(target.name)})]);
  },
  absorcao:async (actor, item) => {
    const options = Object.entries(listTraits()).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    const data = await ask(item.name, `<div class="form-group"><label>${t('Trait')}</label><select name="trait">${options}</select></div>
      <div class="form-group"><label>${t('RangAttaque')}</label><input type="number" name="rang" value="${rankOf(item)}" /></div>`);

    if(!data) return;

    const value = Math.max(0, Math.min(rankOf(item), Number(data.rang) || 0));

    await actor.setFlag(SCOPE, 'absorve', {trait:data.trait, ranks:value});
    await say(actor, item.name, [t('Absorve', {trait:listTraits()[data.trait], value:value})]);
  },
  duplicacao:(actor, item) => summon(actor, item, true),
  invocar:(actor, item) => summon(actor, item, false),
  comunicacao:async (actor, item) => say(actor, item.name, [t('ComunicacaoInfo', {rank:rankOf(item), distance:distanceText(rankOf(item))})]),
  imortalidade:async (actor, item) => {
    const time = Math.max(0, 19-rankOf(item));
    const lines = [t('Retour', {rank:time}), t('ImortalidadeTempo', {time:timeOf(time)})];

    // Morto: oferece voltar à vida (passou o tempo): remove as condições de dano e os pontos heroicos
    if(actor.statuses?.has('dead')) {
      const death = actor.getFlag(SCOPE, 'morte');
      const left = death ? remaining(rankOf(item), death.at, game.time.worldTime) : null;
      const note = left === null ? t('ImortalidadeVoltar', {time:timeOf(time)}) : (left > 0 ? t('ImortalidadeFalta', {time:durationText(left)}) : t('ImortalidadePassou'));
      const back = await Dialog.confirm({title:item.name, content:`<p>${note}</p>`, defaultYes:left === 0});

      if(back) {
        for(const id of ['dead', 'dying', 'neutralized']) if(actor.statuses?.has(id)) await actor.toggleStatusEffect(id, {active:false});

        await actor.update({'system.blessure':0, 'system.blessureNL':0, 'system.heroisme':0});
        await actor.unsetFlag(SCOPE, 'morte');
        lines.push(t('ImortalidadeVoltou'));
      }
    }

    await say(actor, item.name, lines);
  },
  moverObjeto:async (actor, item) => (await import("./effects-extra.mjs")).moveObject(actor, item),
  // Tamanho normal é -2: a graduação do efeito soma a ele na tabela de distâncias
  alongamento:async (actor, item) => {
    const shift = sizeShift(actor);
    const np = Number(actor.system?.puissance) || 0;
    const lines = [t('AlongamentoInfo', {rank:np ? Math.min(rankOf(item), np) : rankOf(item), reach:distanceText(rankOf(item)+shift-2)})];

    if(shift) lines.push(t('AlongamentoTamanho', {shift:`${shift > 0 ? '+' : ''}${shift}`}));

    return say(actor, item.name, lines);
  },
  membrosExtras:async (actor, item) => say(actor, item.name, [t('MembrosInfo', {rank:rankOf(item), bonus:Math.min(rankOf(item), 5)})]),
  morfar:async (actor, item) => {
    const lines = [t('MorfarInfo', {forms:t(`Morfar${Math.max(1, Math.min(4, rankOf(item)))}`)})];

    if(modValue(item, 'metamorfose') !== null) lines.push(t('MorfarMetamorfo', {sets:modValue(item, 'metamorfose') || 1}));
    if(modValue(item, 'ataqueMorfar') !== null) lines.push(t('MorfarAtaque'));
    if(modValue(item, 'resistivel') !== null) lines.push(t('MorfarResistivel'));

    return say(actor, item.name, lines);
  },
  sentidos:async (actor, item) => senses(actor, item),
};

// Lido na hora do clique: os módulos se importam em círculo
const actionOf = id => ACTIONS[id] ?? EFFECT_ACTIONS[id];

const manoeuvre = key => game.i18n.localize(`MM3.MANOEUVRE.${key}`);

// Cura e Regeneração / Enfraquecer fora de combate (antes no menu Manobras)
const healthRows = actor => [
  ...healingPowers(actor).map(item => `<li style="margin-bottom:8px"><b>${esc(item.name)}</b> (${rankOf(item)}) — ${manoeuvre('CuraDesc')}
    <button type="button" data-cure="${item.id}" style="width:auto">${manoeuvre('Soigner')}</button></li>`),
  ...(needsTime(actor) ? [`<li style="margin-bottom:8px"><b>${manoeuvre('minute')}</b> — ${manoeuvre('MinuteDesc')}
    <button type="button" data-minute="1" style="width:auto">${manoeuvre('minute')}</button></li>`] : []),
].join('');

export function openPowers(actor) {
  const rows = known(actor).map(item => {
    const id = presetOf(item);

    return `<li style="margin-bottom:8px"><b>${esc(item.name)}</b> (${rankOf(item)}) — ${t(`${id}.Desc`)}
      <button type="button" data-id="${item.id}" style="width:auto">${t(actionOf(id) ? 'Utiliser' : 'Montrer')}</button></li>`;
  }).join('')+healthRows(actor);

  const dialog = new Dialog({
    title:t('Titre'),
    content:`<ul style="list-style:none;padding:0;max-height:450px;overflow:auto">${rows}</ul>`,
    buttons:{},
    render:html => {
      html.find('button[data-cure]').click(async ev => {
        ev.preventDefault();
        const item = actor.items.get(ev.currentTarget.dataset.cure);
        const {cure} = await import("./manoeuvres.mjs");

        await dialog.close();
        if(item) await cure(actor, item);
      });

      html.find('button[data-minute]').click(async ev => {
        ev.preventDefault();
        await dialog.close();
        await passMinute(actor);
      });

      html.find('button[data-id]').click(async ev => {
        ev.preventDefault();
        const item = actor.items.get(ev.currentTarget.dataset.id);

        await dialog.close();

        if(!item) return;

        const id = presetOf(item);

        if(actionOf(id)) await actionOf(id)(actor, item);
        else await say(actor, item.name, [t(`${id}.Desc`)]);
      });
    },
  }, {width:480});

  dialog.render(true);
}

export function registerPowers() {
  Hooks.on('getActorSheetHeaderButtons', (sheet, buttons) => {
    const actor = sheet.actor;

    if(actor?.type !== 'personnage' || !actor.isOwner || (!known(actor).length && !healingPowers(actor).length && !needsTime(actor))) return;

    buttons.unshift({class:'mm3-powers', icon:'fas fa-bolt', label:t('Titre'), onclick:() => openPowers(actor)});
  });

  // L'énergie absorbée se dissipe d'un rang par tour.
  Hooks.on('updateCombat', async (combat, changed, options) => {
    if(game.users.activeGM?.id !== game.user.id) return;
    if(!('turn' in changed) && !('round' in changed)) return;
    if(options.direction !== 1) return;

    const actor = combat.combatants.get(combat.previous?.combatantId)?.actor;
    const boost = actor?.getFlag(SCOPE, 'absorve');

    if(!boost) return;

    if(boost.ranks <= 1) await actor.unsetFlag(SCOPE, 'absorve');
    else await actor.setFlag(SCOPE, 'absorve', {...boost, ranks:boost.ranks-1});
  });

  Hooks.once('ready', () => {
    game.socket.on(SOCKET, async data => {
      if(game.users.activeGM?.id !== game.user.id || data.action !== 'hero') return;

      const target = await fromUuid(data.target);

      if(target) await target.update({'system.heroisme':(Number(target.system.heroisme) || 0)+1});
    });
  });
}
