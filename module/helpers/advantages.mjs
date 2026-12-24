/**
 * Talents (Livre de base) : bonus ajoutés aux jets, actions du bouton "Talents"
 * et effets au fil des tours. Les talents narratifs n'affichent qu'un rappel.
 */
import { deleteStatus, setStatus, hasStatus, getDices } from "./common.mjs";
import { isMinion } from "./capangas.mjs";

import { ADVANTAGES } from "./advantages-list.mjs";
import { penalty } from "./conditions.mjs";
import { choosePrecise } from "./cover.mjs";

const SCOPE = 'mm3e-automated';
const SOCKET = 'system.mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.VANTAGE.${key}`, data) : game.i18n.localize(`MM3.VANTAGE.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

export { ADVANTAGES };

// Talents pour lesquels on choisit une compétence dans l'onglet Modificateurs
export const WITH_SKILL = ['maestriaPericia', 'esforcoSupremo', 'fascinar'];

const talents = (actor, preset) => actor?.items?.filter(i => i.type === 'talent' && i.getFlag(SCOPE, 'preset') === preset) ?? [];

export const has = (actor, preset) => talents(actor, preset).length > 0;
export const rankOf = (actor, preset) => talents(actor, preset).reduce((acc, i) => acc+(Number(i.system.rang) || 0), 0);
export const hasForSkill = (actor, preset, skill) => talents(actor, preset).some(i => i.getFlag(SCOPE, 'periciaAlvo') === skill);

const say = (actor, title, lines, rolls) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
  ...(rolls ? {rolls:rolls, sound:CONFIG.sounds.dice} : {}),
});

/* ---------- Bonus ajoutés aux jets ---------- */

// Inspiration reçue : s'applique à tous les jets
// Inspirar e as penalidades de Prejudicado / Desabilitado, em todos os testes
export const rollBonus = actor => (Number(actor?.getFlag?.(SCOPE, 'inspire')?.bonus) || 0)+(Number(actor?.getFlag?.(SCOPE, 'esforcoBonus')) || 0)+(Number(actor?.getFlag?.(SCOPE, 'equipe')) || 0)+penalty(actor);

// Mirar e Ajudar valem para um ataque, mesmo contra vários alvos: os testes feitos juntos dividem o bônus
const ATTACK_BATCH = new Map();
export const ATTACK_BATCH_MS = 2000;

export async function attackBonus(actor, targetId=null) {
  const recent = ATTACK_BATCH.get(actor?.id);
  let aim = 0;
  let aid = 0;

  if(recent && Date.now()-recent.at <= ATTACK_BATCH_MS) {
    aim = recent.aim;
    aid = recent.aid;

    return rollBonus(actor)+aim+aid+favoriteBonus(actor, 'ataque');
  }

  aim = Number(actor?.getFlag?.(SCOPE, 'mira')) || 0;

  const help = actor?.getFlag?.(SCOPE, 'ajuda');

  // Ajudar contra um oponente: só vale no ataque contra ele (os outros alvos não gastam o bônus)
  const wrongFoe = help?.opponent && targetId && help.opponent !== targetId;

  if(help?.kind === 'ataque' && !wrongFoe) aid = Number(help.bonus) || 0;

  if(actor?.id && (aim || aid)) ATTACK_BATCH.set(actor.id, {at:Date.now(), aim:aim, aid:aid});

  // La visée ne sert qu'une fois.
  if(aim) {
    await actor.unsetFlag(SCOPE, 'mira');
    await deleteStatus(actor, 'vulnerability');
  }

  if(help?.kind === 'ataque' && !wrongFoe) await actor.unsetFlag(SCOPE, 'ajuda');

  return rollBonus(actor)+aim+aid+favoriteBonus(actor, 'ataque');
}

// Ajudar em defesa contra um oponente: o bônus de Esquiva e Aparar vale só contra o ataque dele
export function defenseAidAgainst(target, attacker) {
  const help = target?.getFlag?.(SCOPE, 'ajuda');

  if(help?.kind !== 'defesa' || !help.opponent) return 0;

  const foe = canvas?.scene?.tokens?.get?.(help.opponent)?.actor;

  return foe && attacker && foe.uuid === attacker.uuid ? Number(help.bonus) || 0 : 0;
}

// Ambiente Favorito: +2 de circunstância no ataque ou nas defesas ativas, conforme a escolha do turno
export const favoriteBonus = (actor, where) => actor?.getFlag?.(SCOPE, 'ambienteFavorito') === where ? 2 : 0;

// Évasion : bonus aux jets d'Esquive contre les effets de zone
export const areaBonus = actor => {
  const rank = rankOf(actor, 'evasao');

  return rank >= 2 ? 5 : (rank === 1 ? 2 : 0);
};

export async function aim(actor, close) {
  const improved = has(actor, 'miraAprimorada');
  const bonus = close ? (improved ? 10 : 5) : (improved ? 5 : 2);
  const vulnerable = hasStatus(actor, 'vulnerability');

  await actor.setFlag(SCOPE, 'mira', bonus);
  if(!vulnerable) await setStatus(actor, 'vulnerability');
  await say(actor, t('Mirar'), [t('MirarBonus', {value:bonus})]);
}

/* ---------- Points héroïques ---------- */

export async function spendHeroPoint(actor) {
  // Capangas não têm pontos heroicos
  if(isMinion(actor)) {
    ui.notifications.warn(game.i18n.localize('MM3.CAPANGA.SemPH'));
    return false;
  }

  const points = Number(actor.system.heroisme) || 0;

  if(points < 1) {
    ui.notifications.warn(t('SansPH'));
    return false;
  }

  await actor.update({'system.heroisme':points-1});
  return true;
}

// Rejoue les dés du dernier message de ce personnage
// Ameaça de cada Segunda Chance: o que o nome do talento traz depois de "Segunda Chance" (ex.: "Segunda Chance (Queda)")
const plain = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/<[^>]+>/g, ' ').toLowerCase();

export function threatsOf(names, base) {
  const cut = plain(base);

  return names.map(name => plain(name).replace(cut, '').replace(/[()\[\]:\-–—]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// O teste parece ser contra alguma das ameaças? (alguma palavra de 4 letras ou mais aparece no teste)
export function matchesThreat(threats, text) {
  const body = plain(text);

  return threats.some(threat => threat.split(' ').filter(w => w.length >= 4).some(w => body.includes(w.replace(/(es|s)$/, ''))) || body.includes(threat));
}

async function reroll(actor, keepBest, addTen) {
  const message = [...game.messages].reverse().find(m => m.speaker?.actor === actor.id && m.rolls?.length);

  if(!message) {
    ui.notifications.warn(t('SansJet'));
    return false;
  }

  // Segunda Chance: só uma nova rolagem para cada teste
  if(keepBest && message.getFlag(SCOPE, 'segundaChance')) {
    ui.notifications.warn(t('SegundaUsada'));
    return false;
  }

  // Segunda Chance vale só para a ameaça escolhida: avisa quando o teste não parece ser dela
  if(keepBest) {
    const threats = threatsOf(talents(actor, 'segundaChance').map(i => i.name), t('segundaChance.Nom'));

    if(threats.length && !matchesThreat(threats, `${message.flavor ?? ''} ${message.content ?? ''}`)) {
      const ok = await Dialog.confirm({title:t('segundaChance.Nom'), content:`<p>${t('SegundaAmeaca', {threats:esc(threats.join(', '))})}</p>`, defaultYes:false});

      if(!ok) return false;
    }
  }

  // Segunda Chance é para testes que falharam: avisa quando o teste (ataque que acertou ou salvamento passado) deu certo
  if(keepBest) {
    const result = message.flags?.[SCOPE];
    const succeeded = result?.resultado?.success === true || result?.ataque?.hit === true;

    if(succeeded && !await Dialog.confirm({title:t('segundaChance.Nom'), content:`<p>${t('SegundaSucesso')}</p>`, defaultYes:false})) return false;
  }

  const old = message.rolls[0];
  const roll = await old.reroll();
  const die = roll.dice[0]?.total ?? 20;
  const bonus = addTen && die <= 10 ? 10 : 0;
  const total = roll.total+bonus;
  const lines = [`${t('Avant')} : ${old.total}`, `${t('Apres')} : <b>${total}</b>${bonus ? ' (+10)' : ''}`];

  if(keepBest) {
    lines.push(`${t('Garde')} : <b>${Math.max(old.total, total)}</b>`);

    try { await message.setFlag(SCOPE, 'segundaChance', true); } catch(err) { console.warn(err); }
  }

  lines.push(t('Reappliquer'));

  // A nova rolagem herda a marca: a Segunda Chance não vale de novo sobre ela
  const posted = await say(actor, t('Relance'), lines, [roll]);

  if(keepBest) {
    try { await posted?.setFlag?.(SCOPE, 'segundaChance', true); } catch(err) { console.warn(err); }
  }

  return true;
}

/* ---------- Actions du bouton "Talents" ---------- */

const targets = actor => [...game.user.targets].map(token => token.actor).filter(a => a && a.type === 'personnage' && a !== actor);

async function setInspired(target, data) {
  if(target.isOwner) await target.setFlag(SCOPE, 'inspire', data);
  else if(game.users.activeGM) game.socket.emit(SOCKET, {action:'inspire', target:target.uuid, data:data});
}

// Capanga e Parceiro: um personagem independente, criado uma vez e atualizado quando a graduação muda
async function companion(actor, preset, multiplier) {
  const rank = rankOf(actor, preset);
  const points = rank*multiplier;
  const rule = t(preset === 'capanga' ? 'CapangaRegra' : 'ParceiroRegra');
  const data = {rank:rank, mult:multiplier, points:points};
  const existing = game.actors.get(actor.getFlag(SCOPE, 'seguidores')?.[preset]);

  if(existing) {
    await existing.update({'system.pp.base':points});
    await say(actor, t(`${preset}.Nom`), [t('SeguidorAtualizado', {...data, name:esc(existing.name)}), rule]);
    existing.sheet.render(true);

    return;
  }

  if(!game.user.can('ACTOR_CREATE')) return ui.notifications.warn(t('SeguidorSem'));

  const created = await Actor.create({name:`${actor.name} (${t(`${preset}.Nom`)})`, type:'personnage', ownership:actor.ownership, system:{pp:{base:points}}, flags:{[SCOPE]:{capanga:preset === 'capanga'}}});

  await actor.setFlag(SCOPE, 'seguidores', {...(actor.getFlag(SCOPE, 'seguidores') ?? {}), [preset]:created.id});
  await say(actor, t(`${preset}.Nom`), [t('SeguidorCriado', {...data, name:esc(created.name)}), rule]);
  created.sheet.render(true);
}

const ACTIONS = {
  inspirar:async actor => {
    const allies = targets(actor);

    if(!allies.length) return ui.notifications.warn(t('SansCible'));
    if(!await spendHeroPoint(actor)) return;

    const bonus = Math.min(rankOf(actor, 'inspirar'), 5);

    for(const ally of allies) await setInspired(ally, {bonus:bonus, source:actor.uuid});

    await say(actor, t('inspirar.Nom'), [t('InspirarBonus', {value:bonus, names:allies.map(a => esc(a.name)).join(', ')})]);
  },
  lideranca:async actor => {
    const ally = targets(actor)[0];
    const {removeFrom} = await import("./manoeuvres.mjs");

    if(!ally) return ui.notifications.warn(t('SansCible'));

    const status = ['stun', 'dazed', 'tired'].find(s => hasStatus(ally, s));

    if(!status) return ui.notifications.warn(t('RienARetirer'));
    if(!await spendHeroPoint(actor)) return;

    await removeFrom(ally, [status]);
    await say(actor, t('lideranca.Nom'), [`${esc(ally.name)} : -${game.i18n.localize(CONFIG.statusEffects.find(e => e.id === status)?.name ?? status)}`]);
  },
  sorte:async actor => {
    const used = Number(actor.getFlag(SCOPE, 'sorteUsada')) || 0;
    const max = rankOf(actor, 'sorte');

    if(used >= max) {
      // Les usages reviennent à chaque nouvelle aventure.
      const reset = await Dialog.confirm({title:t('sorte.Nom'), content:`<p>${t('SorteFinie')}</p>`});

      if(reset) await actor.setFlag(SCOPE, 'sorteUsada', 0);
      return;
    }

    if(await reroll(actor, false, true)) await actor.setFlag(SCOPE, 'sorteUsada', used+1);
  },
  segundaChance:async actor => reroll(actor, true, false),
  tomarIniciativa:async actor => {
    const combatant = game.combat?.combatants.find(c => c.actor?.uuid === actor.uuid);

    if(!combatant) return ui.notifications.warn(t('SansCombat'));
    if(!await spendHeroPoint(actor)) return;

    const highest = Math.max(0, ...game.combat.combatants.map(c => c.initiative ?? 0));

    await combatant.update({initiative:highest+1});
  },
  esforcoExtraordinario:async actor => {
    const {openExtraEffort} = await import("./extra-effort.mjs");

    await openExtraEffort(actor);
  },
  dePe:async actor => deleteStatus(actor, 'prone'),
inventor:async actor => (await import("./inventions.mjs")).openInventions(actor, 'inventor'),
  artifice:async actor => (await import("./inventions.mjs")).openInventions(actor, 'artifice'),
  ritualista:async actor => (await import("./inventions.mjs")).openInventions(actor, 'ritualista'),
  ambienteFavorito:async actor => chooseFavorite(actor),
  armaImprovisada:async actor => (await import("./talents-combat.mjs")).improvisedWeapon(actor),
  arremesso:async actor => (await import("./talents-combat.mjs")).improvisedThrow(actor),
  capanga:async actor => companion(actor, 'capanga', 15),
  ataquePreciso:async actor => choosePrecise(actor, rankOf(actor, 'ataquePreciso')),
  equipamento:async actor => say(actor, t('equipamento.Nom'), [t('PontosEquip', {value:rankOf(actor, 'equipamento')*5})]),
  parceiro:async actor => companion(actor, 'parceiro', 5),
  idiomas:async actor => say(actor, t('idiomas.Nom'), [t('Langues', {value:2**Math.max(0, rankOf(actor, 'idiomas')-1)})]),
};

// Ambiente Favorito: a cada turno escolhe onde o +2 vale (ataque ou defesas ativas)
async function chooseFavorite(actor) {
  const current = actor.getFlag(SCOPE, 'ambienteFavorito') || '';
  const choice = await new Promise(resolve => {
    const pick = value => () => resolve(value);

    new Dialog({
      title:t('ambienteFavorito.Nom'),
      content:`<p>${t('AmbienteEscolha')}</p>`,
      buttons:{
        ataque:{label:t('AmbienteAtaque'), callback:pick('ataque')},
        defesa:{label:t('AmbienteDefesa'), callback:pick('defesa')},
        nenhum:{label:t('AmbienteNenhum'), callback:pick('')},
      },
      default:current || 'ataque',
      close:() => resolve(null),
    }).render(true);
  });

  if(choice === null) return;

  if(choice) await actor.setFlag(SCOPE, 'ambienteFavorito', choice);
  else await actor.unsetFlag(SCOPE, 'ambienteFavorito');

  await say(actor, t('ambienteFavorito.Nom'), [choice === 'ataque' ? t('AmbienteAtivoAtaque') : (choice === 'defesa' ? t('AmbienteAtivoDefesa') : t('AmbienteDesligado'))]);
}

// Defesa Aprimorada vem da biblioteca do sistema original, fora da lista do Livro Básico.
const hasDefend = actor => has(actor, 'defesaAprimorada');
const manoeuvre = key => game.i18n.localize(`MM3.MANOEUVRE.${key}`);

export function openAdvantages(actor) {
  const owned = ADVANTAGES.filter(id => has(actor, id));
  let rows = owned.map(id => `<li style="margin-bottom:8px">
    <b>${t(`${id}.Nom`)}</b> — ${t(`${id}.Desc`)}
    <button type="button" data-id="${id}" style="width:auto">${t(ACTIONS[id] ? 'Utiliser' : 'Montrer')}</button>
  </li>`).join('');

  if(hasDefend(actor)) rows += `<li style="margin-bottom:8px">
    <b>${manoeuvre('defesa')}</b> — ${manoeuvre('DefesaActive')}
    <button type="button" data-id="defesa" style="width:auto">${t('Utiliser')}</button>
  </li>`;

  const dialog = new Dialog({
    title:t('Titre'),
    content:`<ul style="list-style:none;padding:0;max-height:450px;overflow:auto">${rows}</ul>`,
    buttons:{},
    render:html => {
      html.find('button[data-id]').click(async ev => {
        ev.preventDefault();
        const id = ev.currentTarget.dataset.id;

        await dialog.close();

        if(id === 'defesa') {
          const {defend} = await import("./manoeuvres.mjs");

          return defend(actor);
        }

        if(ACTIONS[id]) await ACTIONS[id](actor);
        else await say(actor, t(`${id}.Nom`), [t(`${id}.Desc`)]);
      });
    },
  }, {width:480});

  dialog.render(true);
}

/* ---------- Tours de combat ---------- */

async function onTurn(combat, changed, options) {
  if(game.users.activeGM?.id !== game.user.id) return;
  if(!('turn' in changed) && !('round' in changed)) return;
  if(options.direction !== 1) return;

  // Ajudar: o bônus acaba no fim do turno do ajudado (na rodada combinada)
  const previous = combat.combatants.get(combat.previous?.combatantId)?.actor;
  const help = previous?.getFlag(SCOPE, 'ajuda');

  if(help && help.until && combat.previous.round >= help.until) await previous.unsetFlag(SCOPE, 'ajuda');

  const current = combat.combatant?.actor;

  if(!current) return;

  // L'inspiration dure jusqu'au prochain tour de celui qui l'a donnée.
  for(const combatant of combat.combatants) {
    if(combatant.actor?.getFlag(SCOPE, 'inspire')?.source === current.uuid) await combatant.actor.unsetFlag(SCOPE, 'inspire');
  }

  // O Ambiente Favorito é escolhido de novo a cada turno
  if(current.getFlag(SCOPE, 'ambienteFavorito')) await current.unsetFlag(SCOPE, 'ambienteFavorito');

  if(has(current, 'duroDeMatar') && hasStatus(current, 'dying')) {
    await deleteStatus(current, 'dying');
    await say(current, t('duroDeMatar.Nom'), [t('Stabilise')]);
  }

  if(current.getFlag(SCOPE, 'esforco')) {
    const {payExtraEffort} = await import("./extra-effort.mjs");

    await payExtraEffort(current);
  }
}

export function registerAdvantages() {
  Hooks.on('getActorSheetHeaderButtons', (sheet, buttons) => {
    const actor = sheet.actor;

    if(actor?.type !== 'personnage' || !actor.isOwner || (!ADVANTAGES.some(id => has(actor, id)) && !hasDefend(actor))) return;

    buttons.unshift({class:'mm3-advantages', icon:'fas fa-star', label:t('Titre'), onclick:() => openAdvantages(actor)});
  });

  Hooks.on('updateCombat', onTurn);

  Hooks.once('ready', () => {
    game.socket.on(SOCKET, async data => {
      if(game.users.activeGM?.id !== game.user.id || !['inspire', 'ajuda'].includes(data.action)) return;

      const target = await fromUuid(data.target);

      if(target) await target.setFlag(SCOPE, data.action, data.data);
    });
  });
}
