/**
 * Affaiblir, Guérison, Régénération et Immunité (Livre de base).
 */
import { getDices, setStatus, deleteStatus, hasStatus } from "./common.mjs";
import { modValue } from "./modifiers-list.mjs";
import { has } from "./advantages.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.SANTE.${key}`, data) : game.i18n.localize(`MM3.SANTE.${key}`);

const say = (actor, title, lines) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
});

/* ---------- Affaiblir ---------- */

// Traits qu'on peut affaiblir et leur coût en points de pouvoir par rang
const CARACS = ['force', 'endurance', 'agilite', 'dexterite', 'combativite', 'intelligence', 'sensibilite', 'presence'];
const DEFENSES = ['esquive', 'parade', 'vigueur', 'robustesse', 'volonte'];

const traitLabel = (trait, actor=null) => {
  const [type, key] = trait.split('.');

  // Perícia (competence.x) e poder (pouvoir, ou pouvoir.id de um poder do alvo)
  if(type === 'competence') return game.i18n.localize(CONFIG.MM3.competences[key] ?? key);
  if(type === 'pouvoir') return key ? (actor?.items.get(key)?.name ?? key) : t('PoderQualquer');

  return game.i18n.localize(type === 'defense' ? CONFIG.MM3.defenses[key] : CONFIG.MM3.caracteristiques[key]);
};

export function listTraits() {
  const list = [...CARACS.map(c => `caracteristique.${c}`), ...DEFENSES.map(d => `defense.${d}`)];

  return Object.fromEntries(list.map(trait => [trait, traitLabel(trait)]));
}

// Custo por graduação de um poder do personagem (pelo menos 1)
const powerCost = item => Math.max(1, (Number(item?.system?.cout?.parrang) || 0)+(Number(item?.system?.cout?.modrang) || 0));

// Pontos de poder perdidos viram graduações: característica custa 2 por graduação, perícia 1 por 2 graduações
const ranksLost = (trait, points, actor=null) => {
  if(trait.startsWith('caracteristique.')) return Math.floor(points/2);
  if(trait.startsWith('competence.')) return points*2;
  if(trait.startsWith('pouvoir.')) return Math.floor(points/powerCost(actor?.items.get(trait.split('.')[1])));

  return points;
};

// Traços que o Enfraquecer escolhe: características, defesas, perícias e um poder do alvo
export function listWeakenTraits() {
  const skills = (CONFIG.MM3.LIST?.Competences ?? []).filter(c => c !== 'new').map(c => `competence.${c}`);

  return Object.fromEntries([...Object.entries(listTraits()), ...[...skills, 'pouvoir'].map(trait => [trait, traitLabel(trait)])]);
}

// Perícia enfraquecida: perde 2 graduações por ponto, no máximo as que o personagem tem
export function weakenedSkill(actor, skill, total, ranks) {
  const entry = (actor?.getFlag?.(SCOPE, 'affaibli') ?? []).find(e => e.trait === `competence.${skill}`);

  return entry ? total-Math.min(ranksLost(entry.trait, entry.points), Math.max(0, Number(ranks) || 0)) : total;
}

// Poder enfraquecido: a graduação do poder cai e volta aos poucos
async function syncPower(actor, entry) {
  const item = actor.items.get(entry.trait.split('.')[1]);

  if(!item || entry.base === undefined) return;

  await item.update({'system.cout.rang':Math.max(0, entry.base-Math.min(entry.base, ranksLost(entry.trait, entry.points, actor)))});
}

async function pickPower(actor) {
  const powers = actor.items.filter(i => i.type === 'pouvoir' && i.system.special !== 'dynamique' && Number(i.system.cout?.rang) > 0);

  if(!powers.length) {
    ui.notifications.warn(t('SemPoder', {name:actor.name}));

    return null;
  }

  const id = await Dialog.prompt({
    title:t('Affaiblir'),
    content:`<p><label>${t('PoderEscolher', {name:foundry.utils.escapeHTML(actor.name)})}</label> <select name="power">${powers.map(i => `<option value="${i.id}">${foundry.utils.escapeHTML(i.name)} (${i.system.cout.rang})</option>`).join('')}</select></p>`,
    callback:html => html.find('[name="power"]').val(),
    rejectClose:false,
  });

  return id ? `pouvoir.${id}` : null;
}

// Valeur après affaiblissement : -5 au plus bas pour une caractéristique, 0 pour une défense
export function weakened(actor, trait, total) {
  // Absorption d'énergie : bonus temporaire sur le trait choisi
  const boost = actor?.getFlag(SCOPE, 'absorve');

  if(boost?.trait === trait) total += boost.ranks;

  // Esforço extra: +1 de Força até o próximo turno
  if(trait === 'caracteristique.force') total += Number(actor?.getFlag(SCOPE, 'esforco')?.forca) || 0;

  const entry = (actor?.getFlag(SCOPE, 'affaibli') ?? []).find(e => e.trait === trait);

  if(!entry) return total;

  const floor = trait.startsWith('caracteristique.') ? -5 : 0;

  return Math.max(total-ranksLost(trait, entry.points), Math.min(total, floor));
}

// La différence entre le DD et le jet donne les points perdus, cumulés jusqu'au rang.
export async function applyWeaken(actor, trait, difference, max) {
  // Enfraquecer um poder: quem aplica escolhe qual poder do alvo perde graduações
  if(trait === 'pouvoir') {
    trait = await pickPower(actor);

    if(!trait) return;
  }

  const list = foundry.utils.deepClone(actor.getFlag(SCOPE, 'affaibli') ?? []);
  let entry = list.find(e => e.trait === trait);

  if(!entry) {
    entry = {trait:trait, points:0};

    // Guarda a graduação de antes para devolvê-la
    if(trait.startsWith('pouvoir.')) entry.base = Number(actor.items.get(trait.split('.')[1])?.system.cout.rang) || 0;

    list.push(entry);
  }

  entry.points = Math.max(entry.points, Math.min(entry.points+Math.min(difference, max), max));

  await actor.setFlag(SCOPE, 'affaibli', list);

  if(trait.startsWith('pouvoir.')) await syncPower(actor, entry);

  await say(actor, t('Affaiblir'), [t('Perte', {trait:traitLabel(trait, actor), points:entry.points})]);
}

export async function restoreWeaken(actor, points) {
  const list = actor.getFlag(SCOPE, 'affaibli') ?? [];

  if(!list.length) return;

  // Enquanto um Enfraquecer Progressivo continua, o traço não volta
  const held = (actor.getFlag(SCOPE, 'afflictions') ?? []).map(a => a.weaken).filter(Boolean);
  const next = list.map(e => ({...e, points:held.includes(e.trait) ? e.points : e.points-points})).filter(e => e.points > 0);

  await actor.setFlag(SCOPE, 'affaibli', next);

  // Poderes: a graduação volta junto com os pontos (inteira quando acaba)
  for(const e of list.filter(e => e.trait.startsWith('pouvoir.'))) {
    const left = next.find(n => n.trait === e.trait);

    await syncPower(actor, left ?? {...e, points:0});
  }

  if(!next.length) await say(actor, t('Affaiblir'), [t('Recupere')]);
}

/* ---------- Guérison et Régénération ---------- */

// Du plus grave au moins grave
const ETATS = ['dying', 'neutralized', 'chanceling', 'dazed'];

const statusName = id => game.i18n.localize(CONFIG.statusEffects.find(s => s.id === id)?.name ?? id);

// Retire une condition de dégâts ; renvoie {name, status}, ou null s'il n'y en a plus
async function removeWorst(actor) {
  const status = ETATS.find(s => hasStatus(actor, s));

  if(status) {
    await deleteStatus(actor, status);

    return {name:statusName(status), status:status};
  }

  return removePenalty(actor);
}

async function removePenalty(actor) {
  for(const key of ['blessure', 'blessureNL']) {
    const value = Number(actor.system[key]) || 0;

    if(value > 0) {
      await actor.update({[`system.${key}`]:value-1});

      return {name:t('Penalite'), status:null};
    }
  }

  return null;
}

/**
 * Extras e falhas da Cura que mudam o resultado, lidos do poder.
 * O objeto viaja pelo socket quando o mestre aplica a cura.
 */
export function healOptions(healer, item) {
  const has = id => modValue(item, id) !== null;

  return {
    healer:healer.uuid,
    estabilizar:has('estabilizar'),
    energizante:has('energizante'),
    ressurreicao:has('ressurreicao'),
    empatico:has('empatico'),
    restaurador:has('restaurador') ? Number(item.system.cout?.rang) || 0 : 0,
  };
}

// Quem cura fica com a condição (Empático; Energizante sempre passa a fadiga)
async function takeOver(healer, removed) {
  for(const {status} of removed) {
    if(status) await setStatus(healer, status);
    else await healer.update({'system.blessure':(Number(healer.system.blessure) || 0)+1});
  }
}

export async function heal(actor, degres, options={}) {
  const healer = options.healer ? await fromUuid(options.healer) : null;
  const other = healer && healer.uuid !== actor.uuid ? healer : null;
  const lines = [];
  const removed = [];
  const fatigue = [];

  // Ressurreição: CD 20, e o morto volta incapacitado
  if(options.ressurreicao && hasStatus(actor, 'dead')) {
    if(options.total >= 20) {
      await deleteStatus(actor, 'dead');
      await setStatus(actor, 'neutralized');
      lines.push(t('Ressuscitado'));
    } else lines.push(t('RessurreicaoFalhou'));

    return say(actor, t('Guerison'), lines);
  }

  // Estabilizar: sucesso automático em quem está morrendo
  if(options.estabilizar && hasStatus(actor, 'dying')) {
    await deleteStatus(actor, 'dying');
    lines.push(t('Estabilizado'));
  }

  for(let n = 0;n < degres;n++) {
    const found = await removeWorst(actor);

    if(!found) break;

    removed.push(found);
  }

  // Energizante: um grau tira fatigado, dois tiram exausto
  if(options.energizante) {
    const status = hasStatus(actor, 'exhausted') && degres >= 2 ? 'exhausted' : (hasStatus(actor, 'tired') && degres >= 1 ? 'tired' : null);

    if(status) {
      await deleteStatus(actor, status);
      fatigue.push({name:statusName(status), status:status});
    }
  }

  const all = [...removed, ...fatigue];

  if(all.length) lines.push(t('Retire', {list:all.map(r => r.name).join(', ')}));

  if(other) {
    const taken = [...(options.empatico ? removed : []), ...fatigue];

    if(taken.length) {
      await takeOver(other, taken);
      lines.push(t('Empatico', {name:other.name, list:taken.map(r => r.name).join(', ')}));
    }
  }

  // Restaurador: devolve pontos tirados por Enfraquecer
  if(options.restaurador && degres > 0 && (actor.getFlag(SCOPE, 'affaibli') ?? []).length) {
    await restoreWeaken(actor, options.restaurador);
    lines.push(t('Restaurado', {points:options.restaurador}));
  }

  await say(actor, t('Guerison'), lines.length ? lines : [t('Rien')]);
}

// Jet de Guérison : DD 10, une condition par degré de réussite
export async function rollHealing(actor, item, target) {
  const rang = Number(item.system.cout?.rang) || 0;
  const roll = new Roll(`${getDices().dices} + ${rang}`);
  await roll.evaluate();

  const degres = roll.total >= 10 ? Math.floor((roll.total-10)/5)+1 : 0;

  await say(actor, `${item.name} → ${target.name}`, [`<b>${roll.total}</b> / 10`]);

  return {degres:degres, total:roll.total};
}

const powersWith = (actor, preset) => actor.items.filter(i => i.type === 'pouvoir' && i.getFlag(SCOPE, 'preset') === preset);

// Le modèle de données tient les pouvoirs permanents pour activés.
const isOn = item => !!item.system.activate;

export const healingPowers = actor => powersWith(actor, 'guerison');

export const regeneration = actor => powersWith(actor, 'regeneration')
  .filter(isOn)
  .reduce((max, i) => Math.max(max, Number(i.system.cout?.rang) || 0), 0);

const injured = actor => ETATS.some(s => hasStatus(actor, s)) || Number(actor.system.blessure) > 0 || Number(actor.system.blessureNL) > 0;

// rang/10 pénalité par round : les pénalités d'abord, puis les autres conditions
async function regenerate(actor, rounds) {
  const rang = regeneration(actor);

  if(!rang) return;

  if(!injured(actor)) {
    if(actor.getFlag(SCOPE, 'regen')) await actor.unsetFlag(SCOPE, 'regen');

    return;
  }

  let total = (actor.getFlag(SCOPE, 'regen') ?? 0)+rang*rounds;
  const removed = [];

  while(total >= 10) {
    const found = await removePenalty(actor) ?? await removeWorst(actor);

    if(!found) break;

    removed.push(found.name);
    total -= 10;
  }

  await actor.setFlag(SCOPE, 'regen', total%10);

  if(removed.length) await say(actor, t('Regeneration'), [t('Retire', {list:removed.join(', ')})]);
}

// Fin du tour d'un combattant
export async function endTurn(actor) {
  await restoreWeaken(actor, 1);
  await regenerate(actor, 1);
}

// Hors combat : une minute vaut dix rounds. Aflições (doença, veneno): um teste por rodada, até recuperar.
export async function passMinute(actor) {
  await restoreWeaken(actor, 10);
  await regenerate(actor, 10);

  if((actor.getFlag(SCOPE, 'afflictions') ?? []).length) await (await import("./afflictions.mjs")).recoverAfflictions(actor, 10);
}

export const needsTime = actor => !!(actor.getFlag(SCOPE, 'affaibli') ?? []).length || !!(actor.getFlag(SCOPE, 'afflictions') ?? []).length || (regeneration(actor) > 0 && injured(actor));

/* ---------- Immunité ---------- */

// Exemplos do Livro Básico: custo em graduações e o que o sistema confere (null fica com a mesa)
export const IMUNIDADES = {
  envelhecimento:[1, null], doenca:[1, null], veneno:[1, null], frioAmbiente:[1, null], calorAmbiente:[1, null], pressao:[1, null],
  radiacaoAmbiente:[1, null], vacuo:[1, null], sufocamentoUm:[1, null], inanicao:[1, null], sono:[1, null], descritorRaro:[1, 'descripteurTout'],
  criticos:[2, 'critiques'], sufocamento:[2, null], descritorIncomum:[2, 'descripteurTout'],
  alteracao:[5, null], aflicaoSensorial:[5, null], emocao:[5, null], armadilha:[5, null], fadiga:[5, null], interacao:[5, null], danoDescritor:[5, 'descripteurDegats'],
  descritorComum:[10, 'descripteurTout'], suporteVital:[10, null], descritorAmplo:[20, 'descripteurTout'],
  fortitude:[30, 'vigueur'], vontade:[30, 'volonte'], resistencia:[80, 'robustesse'],
};

// Imunidades que valem para os efeitos com estes descritores (sem acento, em minúsculas)
const WORDS = {
  veneno:['veneno', 'toxina', 'peconha'], doenca:['doenca', 'doente', 'praga', 'infeccao'], envelhecimento:['envelhecimento'],
  sufocamento:['sufocamento', 'asfixia'], sufocamentoUm:['sufocamento', 'asfixia'],
  suporteVital:['veneno', 'toxina', 'peconha', 'doenca', 'doente', 'praga', 'infeccao', 'sufocamento', 'asfixia'],
};

// Imunidades que pedem um descritor
export const needsDescriptor = id => ['descripteurTout', 'descripteurDegats'].includes(IMUNIDADES[id]?.[1]);

// Escolha única de versões anteriores
const OLD = {critiques:'criticos', vigueur:'fortitude', volonte:'vontade', robustesse:'resistencia', descripteurDegats:'danoDescritor', descripteurTout:'descritorComum'};

export function imunidadesOf(item) {
  const list = item.getFlag(SCOPE, 'imunidades');

  if(list) return Object.values(list).filter(e => IMUNIDADES[e.id]);

  const old = item.getFlag(SCOPE, 'immunite');

  return OLD[old?.type] ? [{id:OLD[old.type], descripteur:old.descripteur ?? ''}] : [];
}

export const imunidadeCost = list => list.reduce((acc, e) => acc+IMUNIDADES[e.id][0], 0);

export const hasImmunity = (actor, ...ids) => immunities(actor).some(i => ids.includes(i.id) && !i.half);

const normalise = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// Descritores do ataque: o campo do ataque e a lista do poder
export const descriptorsOf = atk => [atk?.descripteur, atk?.extras?.descriptors].filter(Boolean).join('; ');

const terms = text => String(text ?? '').split(/[,;/]/).map(normalise).filter(Boolean);
const sameTerm = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a)));
const touches = (list, wanted) => list.some(a => wanted.some(b => sameTerm(a, b)));

const immunities = actor => actor?.items ? powersWith(actor, 'immunite').filter(isOn).flatMap(item => imunidadesOf(item).map(e => ({
  id:e.id, type:IMUNIDADES[e.id][1], descripteur:e.descripteur, half:modValue(item, 'metadeEfeito') !== null,
  reflect:modValue(item, 'refletir') !== null, redirect:modValue(item, 'redirecionar') !== null,
}))) : [];

// Tolerância Maior: +5 nos testes de tolerância (fadiga, fôlego, fome, sede, calor e frio)
const TOLERANCE_WORDS = ['fadiga', 'cansaco', 'exaustao', 'folego', 'sufocamento', 'asfixia', 'fome', 'sede', 'inanicao', 'calor', 'frio', 'gelo', 'congelante', 'escaldante'];

export const toleranceBonus = (actor, atk) => has(actor, 'toleranciaMaior') && touches(terms(descriptorsOf(atk)), TOLERANCE_WORDS) ? 5 : 0;

export const immuneCritical = actor => immunities(actor).some(i => i.type === 'critiques');

// typeAtk : 'dmg' ou 'affliction' ; save : défense utilisée pour résister
export const isImmune = (actor, typeAtk, save, descripteur) => matching(actor, typeAtk, save, descripteur).some(i => !i.half);

// Limitado à Metade do Efeito: a graduação cai pela metade antes de calcular a CD
export const isHalfImmune = (actor, typeAtk, save, descripteur) => matching(actor, typeAtk, save, descripteur).some(i => i.half);

function matching(actor, typeAtk, save, descripteur) {
  const wanted = terms(descripteur);

  return immunities(actor).filter(i => {
    if(['vigueur', 'volonte', 'robustesse'].includes(i.type)) return i.type === save;
    if(WORDS[i.id]) return touches(WORDS[i.id], wanted);

    if(!wanted.length || !touches(terms(i.descripteur), wanted)) return false;

    return i.type === 'descripteurTout' || (i.type === 'descripteurDegats' && typeAtk === 'dmg');
  });
}

// Reflexão e Redirecionar das imunidades que valem contra o ataque
export function immuneNotes(actor, typeAtk, save, descripteur) {
  const hits = matching(actor, typeAtk, save, descripteur).filter(i => !i.half);
  const notes = [];

  if(hits.some(i => i.reflect)) notes.push(t('Reflexao'));
  if(hits.some(i => i.redirect)) notes.push(t('Redirecionar'));

  return notes;
}

// Imunidade com Reflexão (e Redirecionar) contra o ataque: o que pode ser oferecido ao jogador
export function reflection(actor, typeAtk, save, descripteur) {
  const hits = matching(actor, typeAtk, save, descripteur).filter(i => !i.half);

  return {reflect:hits.some(i => i.reflect), redirect:hits.some(i => i.redirect)};
}

export async function sayHalf(actor) {
  await say(actor, t('Immunite'), [t('Metade', {name:actor.name})]);
}

// offer: {from, atk, str, redirect} do ataque, para o botão Refletir da mensagem
export async function sayImmune(actor, notes = [], offer = null) {
  const lines = [t('Immunise', {name:actor.name}), ...notes];

  await ChatMessage.create({
    speaker:ChatMessage.getSpeaker({actor:actor}),
    content:`<h3>${t('Immunite')}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
    ...(offer ? {flags:{[SCOPE]:{refletir:{actor:actor.uuid, ...offer}}}} : {}),
  });
}
