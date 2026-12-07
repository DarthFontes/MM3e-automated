/**
 * Manœuvres de combat (Livre de base) : jets opposés, états appliqués à la cible
 * et retirés à la fin du prochain tour de l'auteur.
 */
import { getDices, setStatus, deleteStatus, hasStatus } from "./common.mjs";
import { has, aim } from "./advantages.mjs";
import { grabBonus } from "./powers.mjs";
import { heal, rollHealing, healingPowers, needsTime, passMinute } from "./sante.mjs";

const SCOPE = 'mm3e-automated';
const SOCKET = 'system.mm3e-automated';
const t = key => game.i18n.localize(`MM3.MANOEUVRE.${key}`);
const statusName = id => game.i18n.localize(CONFIG.statusEffects.find(s => s.id === id)?.name ?? id);

export const hasTalent = (actor, preset) => actor.items.some(i => i.type === 'talent' && i.getFlag(SCOPE, 'preset') === preset);

// Seuil de critique d'une attaque, réduit par "Critique amélioré" (minimum 16)
export function critThreshold(actor, atk) {
  const base = Number(atk.critique) || 20;
  const ranks = actor.items
    .filter(i => i.type === 'talent' && i.getFlag(SCOPE, 'preset') === 'critique' && i.getFlag(SCOPE, 'critiqueAttaque') === atk._id)
    .reduce((acc, i) => acc+(Number(i.system.rang) || 0), 0);

  return ranks ? Math.max(base-ranks, 16) : base;
}

const skill = (actor, key) => ({label:game.i18n.localize(CONFIG.MM3.competences[key]), score:actor.system.competence?.[key]?.total ?? 0});
const defense = (actor, key) => ({label:game.i18n.localize(CONFIG.MM3.defenses[key]), score:actor.system.defense?.[key]?.total ?? 0});
const best = list => list.reduce((a, b) => b.score > a.score ? b : a);

// "need" : talent requis pour voir la manœuvre
export const OPPOSED = {
  fintar:{skill:'duperie', resist:a => [skill(a, 'duperie'), skill(a, 'perspicacite')], statuses:() => ['vulnerability']},
  assustar:{need:'assustar', skill:'intimidation', resist:a => [skill(a, 'perspicacite'), skill(a, 'intimidation'), defense(a, 'volonte')], statuses:() => ['vulnerability']},
  desmoralizar:{skill:'intimidation', resist:a => [skill(a, 'intimidation'), skill(a, 'perspicacite'), defense(a, 'volonte')], statuses:degre => [degre >= 4 ? 'disabled' : 'decreased']},
  zombar:{need:'zombar', skill:'duperie', resist:a => [skill(a, 'duperie'), skill(a, 'perspicacite'), defense(a, 'volonte')], statuses:degre => [degre >= 4 ? 'disabled' : 'decreased']},
  tontearDuperie:{need:'tontearDuperie', skill:'duperie', resist:a => [skill(a, 'duperie'), skill(a, 'perspicacite'), defense(a, 'volonte')], statuses:() => ['dazed']},
  tontearIntimidation:{need:'tontearIntimidation', skill:'intimidation', resist:a => [skill(a, 'intimidation'), skill(a, 'perspicacite'), defense(a, 'volonte')], statuses:() => ['dazed']},
};

async function roll(score) {
  const dices = getDices();
  const r = new Roll(`${dices.dices} + ${Number(score) || 0}`);
  await r.evaluate();

  return {total:r.total, die:r.total-(Number(score) || 0), critique:Number(dices.critique)};
}

const say = (actor, title, lines) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
});

// Ajoute les états et mémorise ceux qui doivent disparaître tout seuls.
export async function addStatuses(target, statuses, source) {
  const added = [];

  for(const status of statuses) {
    if(hasStatus(target, status)) continue;

    await setStatus(target, status);
    added.push(status);
  }

  if(source && added.length && game.combat?.started) {
    const list = target.getFlag(SCOPE, 'temporaires') ?? [];

    await target.setFlag(SCOPE, 'temporaires', [...list, {statuses:added, source:source, round:game.combat.round}]);
  }
}

// Un joueur ne peut pas modifier un adversaire : le MJ actif le fait pour lui.
export async function applyTo(target, statuses, source) {
  if(target.isOwner) await addStatuses(target, statuses, source);
  else if(game.users.activeGM) game.socket.emit(SOCKET, {target:target.uuid, statuses:statuses, source:source});
  else ui.notifications.warn(t('SansMJ'));
}

export async function removeFrom(target, statuses) {
  if(target.isOwner) {
    for(const status of statuses) await deleteStatus(target, status);
  } else if(game.users.activeGM) game.socket.emit(SOCKET, {action:'remove', target:target.uuid, statuses:statuses});
  else ui.notifications.warn(t('SansMJ'));
}

export async function opposed(actor, target, id, mod=0) {
  const manoeuvre = OPPOSED[id];
  // Intrépide : insensible à la peur
  if(manoeuvre.skill === 'intimidation' && has(target, 'destemido')) {
    return say(actor, t(id), [`${target.name} : ${game.i18n.localize('MM3.VANTAGE.destemido.Nom')}`]);
  }

  // Feinte agile : l'Acrobatie peut remplacer la Duperie
  const agile = id === 'fintar' && has(actor, 'fintaAgil');
  const attack = agile ? best([skill(actor, manoeuvre.skill), skill(actor, 'acrobaties')]) : skill(actor, manoeuvre.skill);
  const resist = best(agile ? [skill(target, 'acrobaties'), skill(target, 'perspicacite')] : manoeuvre.resist(target));
  const a = await roll(attack.score+mod);
  const d = await roll(resist.score);
  const success = a.total >= d.total;
  const degre = success ? Math.floor((a.total-d.total)/5)+1 : 0;
  const lines = [
    `${actor.name} (${attack.label}) : <b>${a.total}</b>`,
    `${target.name} (${resist.label}) : <b>${d.total}</b>`,
  ];

  if(success) {
    const statuses = manoeuvre.statuses(degre);

    await applyTo(target, statuses, actor.uuid);
    lines.push(`${t('Reussite')} : ${statuses.map(statusName).join(', ')}`);
  } else lines.push(t('Echec'));

  await say(actor, t(id), lines);
}

async function grab(actor, target, bonus) {
  const parade = 10+(target.system.defense?.parade?.total ?? 0);
  const hit = await roll(bonus);
  const touche = hit.die !== 1 && (hit.die >= hit.critique || hit.total >= parade);
  const lines = [`${actor.name} : <b>${hit.total}</b> / ${parade}`];

  if(!touche) lines.push(t('Echec'));
  else {
    // Prise précise : la Dextérité remplace la Force
    const carac = actor.system.caracteristique[hasTalent(actor, 'agarrarPreciso') ? 'dexterite' : 'force'].total;
    const resist = best([
      {label:game.i18n.localize(CONFIG.MM3.caracteristiques.force), score:target.system.caracteristique?.force?.total ?? 0},
      defense(target, 'esquive'),
    ]);
    const save = await roll(resist.score);
    const dc = 10+carac;

    lines.push(`${target.name} (${resist.label}) : <b>${save.total}</b> / ${dc}`);

    if(save.total >= dc) lines.push(t('Echec'));
    else {
      const statuses = [Math.ceil((dc-save.total)/5) >= 2 ? 'tied' : 'restrain'];

      await applyTo(target, statuses, null);
      // Celui qui agrippe est gêné, et vulnérable sans "Saisie améliorée"
      await addStatuses(actor, hasTalent(actor, 'agarrarAprimorado') ? ['decreased'] : ['decreased', 'vulnerability'], null);
      lines.push(`${t('Reussite')} : ${statuses.map(statusName).join(', ')}`);
    }
  }

  await say(actor, t('agarrar'), lines);
}

async function cure(actor, item) {
  const target = game.user.targets.first()?.actor ?? actor;

  if(target.type !== 'personnage') return ui.notifications.warn(t('SansCible'));

  const degres = await rollHealing(actor, item, target);

  if(!degres) return;
  if(target.isOwner) await heal(target, degres);
  else if(game.users.activeGM) game.socket.emit(SOCKET, {action:'heal', target:target.uuid, degres:degres});
  else ui.notifications.warn(t('SansMJ'));
}

// Jet d'attaque contre la Parade ; false si raté
async function strike(actor, target, bonus, lines) {
  const parade = 10+(target.system.defense?.parade?.total ?? 0);
  const hit = await roll(bonus);
  const touche = hit.die !== 1 && (hit.die >= hit.critique || hit.total >= parade);

  lines.push(`${actor.name} : <b>${hit.total}</b> / ${parade}`);
  if(!touche) lines.push(t('Echec'));

  return touche;
}

async function trip(actor, target, bonus) {
  const improved = has(actor, 'derrubar');
  const lines = [];

  if(await strike(actor, target, bonus-(improved ? 0 : 2), lines)) {
    const mine = best([skill(actor, 'acrobaties'), skill(actor, 'athletisme')]);
    const theirs = [skill(target, 'acrobaties'), skill(target, 'athletisme')];
    // Croc-en-jambe amélioré : l'attaquant choisit ce que l'adversaire utilise
    const resist = improved ? theirs.reduce((a, b) => b.score < a.score ? b : a) : best(theirs);
    const a = await roll(mine.score);
    const d = await roll(resist.score);

    lines.push(`${mine.label} <b>${a.total}</b> / ${resist.label} <b>${d.total}</b>`);

    if(a.total >= d.total) {
      await applyTo(target, ['prone'], null);
      lines.push(`${t('Reussite')} : ${statusName('prone')}`);
    } else lines.push(t('Echec'));
  }

  await say(actor, t('derrubar'), lines);
}

async function disarm(actor, target, bonus, damage) {
  const lines = [];

  if(await strike(actor, target, bonus-(has(actor, 'desarmar') ? 0 : 2), lines)) {
    const a = await roll(damage);
    const d = await roll(target.system.caracteristique?.force?.total ?? 0);

    lines.push(`<b>${a.total}</b> / <b>${d.total}</b>`);
    lines.push(a.total >= d.total ? t('Desarme') : t('Echec'));
  }

  await say(actor, t('desarmar'), lines);
}

async function defend(actor) {
  // Choisir de nouveau la manoeuvre retire le bonus (utile hors combat)
  if(actor.getFlag(SCOPE, 'defesaAprimorada')) return actor.unsetFlag(SCOPE, 'defesaAprimorada');

  await actor.setFlag(SCOPE, 'defesaAprimorada', true);
  await say(actor, t('defesa'), [t('DefesaActive')]);
}

export async function openManoeuvres(actor) {
  const options = ['fintar', 'assustar', 'desmoralizar', 'zombar', 'tontearDuperie', 'tontearIntimidation']
    .filter(id => !OPPOSED[id].need || hasTalent(actor, OPPOSED[id].need));

  options.push('agarrar', 'derrubar', 'desarmar', 'mirarPerto', 'mirarLonge');

  if(hasTalent(actor, 'defesaAprimorada')) options.push('defesa');

  for(const item of healingPowers(actor)) options.push(`soin:${item.id}`);
  if(needsTime(actor)) options.push('minute');

  const label = id => id.startsWith('soin:') ? `${t('Soigner')} : ${foundry.utils.escapeHTML(actor.items.get(id.slice(5)).name)}` : t(id);

  const contact = Object.values(actor.system.competence.combatcontact.list).map(s => s.total);
  const bonus = Math.max(actor.system.caracteristique.combativite.total, ...contact);

  new Dialog({
    title:t('Titre'),
    content:`<form>
      <div class="form-group"><label>${t('Titre')}</label>
        <select name="manoeuvre">${options.map(id => `<option value="${id}">${label(id)}</option>`).join('')}</select>
      </div>
      <div class="form-group"><label>${t('BonusSaisie')}</label>
        <input type="number" name="bonus" value="${bonus}" />
      </div>
      <div class="form-group"><label>${t('BonusDegats')}</label>
        <input type="number" name="degats" value="${actor.system.caracteristique.force.total}" />
      </div>
    </form>`,
    buttons:{
      ok:{label:t('Lancer'), callback:async html => {
        const id = html.find('[name="manoeuvre"]').val();

        if(id === 'defesa') return defend(actor);
        if(id === 'minute') return passMinute(actor);
        if(id.startsWith('mirar')) return aim(actor, id === 'mirarPerto');
        if(id.startsWith('soin:')) return cure(actor, actor.items.get(id.slice(5)));

        const target = game.user.targets.first()?.actor;

        if(!target || target.type !== 'personnage') return ui.notifications.warn(t('SansCible'));

        const attack = Number(html.find('[name="bonus"]').val()) || 0;

        if(id === 'agarrar') return grab(actor, target, attack+grabBonus(actor));
        if(id === 'derrubar') return trip(actor, target, attack);
        if(id === 'desarmar') return disarm(actor, target, attack, Number(html.find('[name="degats"]').val()) || 0);

        return opposed(actor, target, id);
      }},
    },
    default:'ok',
  }).render(true);
}

async function onCombatTurn(combat, changed, options) {
  if(game.users.activeGM?.id !== game.user.id) return;
  if(!('turn' in changed) && !('round' in changed)) return;
  if(options.direction !== 1) return;

  const previous = combat.combatants.get(combat.previous?.combatantId)?.actor;
  const current = combat.combatant?.actor;

  // La défense améliorée dure jusqu'au prochain tour du personnage.
  if(current?.getFlag(SCOPE, 'defesaAprimorada')) await current.unsetFlag(SCOPE, 'defesaAprimorada');

  if(!previous) return;

  for(const combatant of combat.combatants) {
    const actor = combatant.actor;
    const list = actor?.getFlag(SCOPE, 'temporaires') ?? [];

    if(!list.length) continue;

    // Fin du tour de l'auteur, à un round postérieur à celui de la manœuvre
    const ended = list.filter(e => e.source === previous.uuid && combat.previous.round > e.round);

    if(!ended.length) continue;

    await actor.setFlag(SCOPE, 'temporaires', list.filter(e => !ended.includes(e)));

    for(const status of ended.flatMap(e => e.statuses)) await deleteStatus(actor, status);
  }
}

export function registerManoeuvres() {
  Hooks.on('getActorSheetHeaderButtons', (sheet, buttons) => {
    if(sheet.actor?.type !== 'personnage' || !sheet.actor.isOwner) return;

    buttons.unshift({class:'mm3-manoeuvres', icon:'fas fa-hand-fist', label:t('Titre'), onclick:() => openManoeuvres(sheet.actor)});
  });

  Hooks.on('updateCombat', onCombatTurn);

  Hooks.once('ready', () => {
    game.socket.on(SOCKET, async data => {
      if(game.users.activeGM?.id !== game.user.id) return;

      const target = await fromUuid(data.target);

      if(!target) return;
      if(data.action === 'heal') await heal(target, data.degres);
      else if(data.action === 'remove') await removeFrom(target, data.statuses);
      else if(data.statuses) await addStatuses(target, data.statuses, data.source);
    });
  });
}
