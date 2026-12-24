/**
 * Regras básicas do Livro Básico no botão "Regras" da ficha:
 * queda, teste de equipe e contra-ataque.
 */
import { moveRank } from "./power-effects.mjs";
import { getDices } from "./common.mjs";
import { has, rollBonus, spendHeroPoint } from "./advantages.mjs";

const SCOPE = 'mm3e-automated';
const SOCKET = 'system.mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.REGRAS.${key}`, data) : game.i18n.localize(`MM3.REGRAS.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

const say = (actor, title, lines, rolls) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
  ...(rolls ? {rolls:rolls, sound:CONFIG.sounds.dice} : {}),
});

const prompt = (title, content, callback) => Dialog.prompt({title:title, content:content, callback:callback, rejectClose:false});

/* ---------- Queda ---------- */

// Dano 4 mais o dobro da graduação de distância, no máximo 16, menos a Força de quem pegou.
export const fallDamage = (rank, caught=0) => Math.max(0, Math.min(16, 4+2*rank)-caught);

async function fall(actor) {
  const picked = await prompt(t('Queda'),
    `<p><label>${t('Distancia')}</label> <input type="number" name="rank" value="0"/></p>
    <p><label>${t('Pego')}</label> <input type="number" name="caught" value="0" min="0"/></p>`,
    html => ({rank:Number(html.find('[name="rank"]').val()) || 0, caught:Number(html.find('[name="caught"]').val()) || 0}));

  if(!picked) return;

  // Queda Segura (efeito Movimento)
  const damage = moveRank(actor, 'queda') ? 0 : fallDamage(picked.rank, picked.caught);

  if(!damage) return say(actor, t('Queda'), [t('SemDano')]);

  return damageCard(actor, t('Queda'), damage, t('DanoCD', {damage:damage, dd:15+damage}));
}

// Cartão de dano com o botão de salvamento de Resistência (queda, fogo e outros perigos)
export async function damageCard(actor, title, damage, flavor) {
  const token = actor.token ?? actor.getActiveTokens(false, true)[0];
  // Os mesmos dados que um ataque de Dano leva para o botão de salvamento
  const atk = {
    isDmg:true, isAffliction:false, descripteur:'', links:{pwr:'', ability:''},
    repeat:{
      dmg:[[], ['dazed'], ['chanceling'], ['neutralized']].map(status => ({value:1, status:status})),
      affliction:[0, 1, 2, 3].map(() => ({value:0, status:[]})),
    },
    save:{dmg:{type:'robustesse', defense:15, effet:damage}},
  };

  if(!token) return say(actor, title, [flavor]);

  await ChatMessage.create({
    speaker:ChatMessage.getSpeaker({actor:actor}),
    content:await renderTemplate('systems/mm3e-automated/templates/roll/std.html', {
      flavor:flavor,
      isCombat:true,
      isSuccess:true,
      tgtName:token.name,
      dataAtk:JSON.stringify(atk),
      dataStr:JSON.stringify({attaque:0, effet:0}),
      btn:[{typeAtk:'dmg', target:token.id, saveType:'robustesse', vs:15+damage}],
    }),
  });
}

/* ---------- Teste de equipe ---------- */

export const degreesAgainst = (total, dd) => total >= dd ? Math.floor((total-dd)/5)+1 : -(Math.floor((dd-total-1)/5)+1);

// +5 com três ou mais graus, +2 com um ou dois, -2 com dois ou mais graus de falha
export const teamModifier = degrees => degrees >= 3 ? 5 : (degrees >= 1 ? 2 : (degrees <= -2 ? -2 : 0));

async function team(actor) {
  const helpers = [...game.user.targets].map(tk => tk.actor).filter(a => a && a.uuid !== actor.uuid && a.type === 'personnage');

  if(!helpers.length) return ui.notifications.warn(t('SemAjudantes'));

  const options = Object.entries(CONFIG.MM3.competences)
    .filter(([k]) => !['new', 'combatcontact', 'combatdistance'].includes(k))
    .map(([k, v]) => `<option value="${k}">${game.i18n.localize(v)}</option>`).join('');
  const skill = await prompt(t('Equipe'), `<p><label>${t('Pericia')}</label> <select name="skill">${options}</select></p>`,
    html => html.find('[name="skill"]').val());

  if(!skill) return;

  const rolls = [];
  const lines = [];
  let sum = 0;

  for(const helper of helpers) {
    const bonus = (Number(helper.system.competence?.[skill]?.total) || 0)+rollBonus(helper)+(has(helper, 'trabalhoEquipe') ? 5 : 0);
    const roll = new Roll(`${getDices().dices} + ${bonus}`);

    await roll.evaluate();

    const degrees = degreesAgainst(roll.total, 10);

    rolls.push(roll);
    sum += degrees;
    lines.push(`${esc(helper.name)}: <b>${roll.total}</b> / 10 (${degrees > 0 ? '+' : ''}${degrees})`);
  }

  const mod = teamModifier(sum);

  lines.push(t('Resultado', {degrees:sum, mod:mod > 0 ? `+${mod}` : mod}));
  // Sem as rolagens como "do líder", para não gastar o bônus antes da hora
  await say(null, t('Equipe'), lines, rolls);

  if(mod) await actor.setFlag(SCOPE, 'equipe', mod);
  else await actor.unsetFlag(SCOPE, 'equipe');
}

/* ---------- Ajudar (ação padrão) ---------- */

// Teste de ataque contra CD 10: um grau dá +2 e três ou mais dão +5 (nunca penalidade)
export const aidBonus = degrees => Math.max(0, teamModifier(degrees));

const combatSkills = actor => [['combatcontact', 'combativite'], ['combatdistance', 'dexterite']].flatMap(([type, base]) => [
  ...Object.values(actor.system.competence?.[type]?.list ?? {}).map(s => ({label:s.label, total:Number(s.total) || 0})),
  {label:game.i18n.localize(CONFIG.MM3.competences[base]), total:Number(actor.system.competence?.[base]?.total) || 0},
]);

// Rodada em que o ajudado termina o próximo turno dele (null fora de combate)
function aidUntil(ally) {
  const combat = game.combat;
  const index = combat?.started ? combat.turns.findIndex(c => c.actor?.uuid === ally.uuid) : -1;

  if(index < 0) return null;

  return index > combat.turn ? combat.round : combat.round+1;
}

async function aid(actor) {
  const ally = [...game.user.targets].map(tk => tk.actor).find(a => a && a.uuid !== actor.uuid && a.type === 'personnage');

  if(!ally) return ui.notifications.warn(t('SemAliado'));

  const skills = combatSkills(actor);
  // Oponente do aliado: o bônus de ataque só vale contra ele (o livro exige o mesmo oponente)
  const markedFoe = [...game.user.targets].find(tk => tk.actor && tk.actor.uuid !== ally.uuid && tk.actor.uuid !== actor.uuid);
  const foes = (canvas.scene?.tokens?.contents ?? []).filter(tk => tk.actor && tk.actor.uuid !== ally.uuid && tk.actor.uuid !== actor.uuid);
  const picked = await prompt(t('Ajudar'),
    `<p><label>${t('AjudarPericia')}</label> <select name="skill">${skills.map((s, i) => `<option value="${i}">${esc(s.label)} (${s.total >= 0 ? '+' : ''}${s.total})</option>`).join('')}</select></p>
    <p><label>${t('AjudarTipo')}</label> <select name="kind"><option value="ataque">${t('AjudarAtaque')}</option><option value="defesa">${t('AjudarDefesa')}</option></select></p>
    <p><label>${t('AjudarOponente')}</label> <select name="foe"><option value="">—</option>${foes.map(tk => `<option value="${tk.id}" ${markedFoe?.document?.id === tk.id ? 'selected' : ''}>${esc(tk.name)}</option>`).join('')}</select></p>`,
    html => ({skill:skills[Number(html.find('[name="skill"]').val())], kind:html.find('[name="kind"]').val(), foe:html.find('[name="foe"]').val() || ''}));

  if(!picked?.skill) return;

  const team = has(actor, 'trabalhoEquipe') ? 5 : 0;
  const roll = new Roll(`${getDices().dices} + ${picked.skill.total+rollBonus(actor)+team}`);

  await roll.evaluate();

  const degrees = degreesAgainst(roll.total, 10);
  const bonus = aidBonus(degrees);
  const lines = [`${esc(actor.name)}: <b>${roll.total}</b> / 10${team ? ` (${t('TrabalhoEquipe', {value:team})})` : ''}`];

  if(bonus) {
    const data = {kind:picked.kind, bonus:bonus, until:aidUntil(ally), source:actor.name, ...(picked.kind === 'ataque' && picked.foe ? {opponent:picked.foe} : {})};

    if(ally.isOwner) await ally.setFlag(SCOPE, 'ajuda', data);
    else if(game.users.activeGM) game.socket.emit(SOCKET, {action:'ajuda', target:ally.uuid, data:data});

    lines.push(t(picked.kind === 'ataque' ? 'AjudaAtaque' : 'AjudaDefesa', {name:esc(ally.name), bonus:bonus}));
  } else lines.push(t('AjudaFalhou'));

  await say(actor, t('Ajudar'), lines, [roll]);
}

/* ---------- Contra-atacar ---------- */

async function turnOff(uuid) {
  const item = await fromUuid(uuid);

  if(!item) return;
  if(item.isOwner) await item.update({'system.activate':false});
  else if(game.users.activeGM) game.socket.emit(SOCKET, {action:'counter', target:uuid});
}

async function counter(actor) {
  const mine = [...actor.items].filter(i => i.type === 'pouvoir');

  if(!mine.length) return ui.notifications.warn(t('SemPoder'));

  const target = [...game.user.targets][0]?.actor;
  // Poderes permanentes não podem ser desligados: ficam fora da lista
  const theirs = target ? [...target.items].filter(i => i.type === 'pouvoir' && i.system.duree !== 'permanent') : [];
  const option = i => `<option value="${i.id}">${esc(i.name)} (${i.system.cout.rang})</option>`;

  const picked = await prompt(t('Contra'),
    `<p><label>${t('MeuEfeito')}</label> <select name="mine">${mine.map(option).join('')}</select></p>
    <p><label>${t('EfeitoAlvo')}</label> <select name="theirs"><option value="">${t('Manual')}</option>${theirs.map(option).join('')}</select></p>
    <p><label>${t('Graduacao')}</label> <input type="number" name="rank" value="0"/></p>
    <p><label><input type="checkbox" name="instant"/> ${t('Instantaneo')}</label></p>`,
    html => ({
      mine:html.find('[name="mine"]').val(),
      theirs:html.find('[name="theirs"]').val(),
      rank:Number(html.find('[name="rank"]').val()) || 0,
      instant:html.find('[name="instant"]').prop('checked'),
    }));

  if(!picked) return;
  if(picked.instant && !await spendHeroPoint(actor)) return;

  const item = actor.items.get(picked.mine);
  const other = theirs.find(i => i.id === picked.theirs);
  const rolls = [
    new Roll(`${getDices().dices} + ${(Number(item.system.cout.rang) || 0)+rollBonus(actor)}`),
    new Roll(`${getDices().dices} + ${(other ? Number(other.system.cout.rang) || 0 : picked.rank)+(target ? rollBonus(target) : 0)}`),
  ];

  for(const roll of rolls) await roll.evaluate();

  const won = rolls[0].total > rolls[1].total;
  const lines = [
    `${esc(actor.name)} — ${esc(item.name)}: <b>${rolls[0].total}</b>`,
    `${esc(target?.name ?? '?')} — ${esc(other?.name ?? t('Manual'))}: <b>${rolls[1].total}</b>`,
    won ? t('Venceu') : t('Falhou'),
  ];

  await say(actor, t('Contra'), lines, rolls);

  // Efeito em andamento: desliga o poder do alvo
  if(won && other && other.system.activate) await turnOff(other.uuid);
}

/* ---------- Trocar de Efeito Alternativo ---------- */

// Uma troca por turno em cada arranjo, só durante o combate
export async function canSwitchArray(actor, item) {
  const combat = game.combat;
  const special = item.system.special;
  const inArray = special === 'alternatif' || [...actor.items].some(i => i.system.link === item.id && i.system.special === 'alternatif');

  if(!combat?.started || special === 'dynamique' || !inArray) return true;

  const group = item.system.link || item.id;
  const stamp = `${combat.id}.${combat.round}.${combat.turn}`;
  const switches = actor.getFlag(SCOPE, 'arranjo') ?? {};

  if(switches[group] === stamp && await Dialog.confirm({title:t('Arranjo'), content:`<p>${t('JaTrocou')}</p>`, defaultYes:false}) !== true) return false;

  await actor.setFlag(SCOPE, 'arranjo', {...switches, [group]:stamp});

  return true;
}

/* ---------- Botão da ficha ---------- */

const ACTIONS = {Queda:fall, Equipe:team, Ajudar:aid, EquipeAtaque:async actor => (await import("./equipe-ataque.mjs")).teamAttack(actor), Contra:counter, Perigos:async actor => (await import("./hazards.mjs")).openHazards(actor)};

export function openRules(actor) {
  new Dialog({
    title:t('Titre'),
    content:'',
    buttons:Object.fromEntries(Object.entries(ACTIONS).map(([key, action]) => [key, {label:t(key), callback:() => action(actor)}])),
  }).render(true);
}

export function registerRules() {
  Hooks.on('getActorSheetHeaderButtons', (sheet, buttons) => {
    const actor = sheet.actor;

    if(actor?.type !== 'personnage' || !actor.isOwner) return;

    buttons.unshift({class:'mm3-rules', icon:'fas fa-book', label:t('Titre'), onclick:() => openRules(actor)});
  });

  Hooks.once('ready', () => {
    game.socket.on(SOCKET, async data => {
      if(data.action !== 'counter' || game.users.activeGM?.id !== game.user.id) return;

      await (await fromUuid(data.target))?.update({'system.activate':false});
    });
  });
}
