/**
 * Afflictions : choix des états sur le pouvoir et test de récupération
 * automatique à la fin du tour de la cible.
 */
import { getDices, setStatus, deleteStatus, hasStatus } from "./common.mjs";
import { modValue } from "./modifiers-list.mjs";
import { applyWeaken, endTurn } from "./sante.mjs";

const SCOPE = 'mm3e-automated';

// États proposés par degré (Livre de base, effet Affliction)
export const ETATS = {
  d1:['dazed', 'enthralled', 'tired', 'slow', 'decreased', 'vulnerability'],
  d2:['eye', 'defenseless', 'disabled', 'exhausted', 'stuck', 'prone', 'stun'],
  d3:['sleep', 'controlled', 'neutralized', 'paralysis', 'transformed', 'insensitive'],
};

export function getConfig(item) {
  return foundry.utils.mergeObject({save:'volonte', d1:'', d2:'', d3:'', d1b:'', d2b:'', d3b:''}, item.getFlag(SCOPE, 'affliction') ?? {}, {inplace:false});
}

/**
 * Extras e falhas da Aflição (e do Enfraquecer Progressivo) que mudam a resolução.
 * cap: grau máximo (Grau Limitado), 0 sem limite.
 */
export function exclusives(item) {
  const has = id => modValue(item, id) !== null;
  const limit = modValue(item, 'grauLimitado');

  return {
    cumulativo:has('cumulativo'),
    progressivo:has('progressivo'),
    instantanea:has('recuperacaoInstantanea'),
    esquiva:has('resistenciaEsquiva'),
    cap:limit === null ? 0 : Math.max(1, 3-Math.max(1, limit)),
    recuperar:'',
  };
}

// Données écrites dans l'attaque. Un 4e degré ou plus reste au 3e.
export function attackData(item) {
  const config = getConfig(item);
  // Condição Extra: uma segunda condição em cada grau
  const extra = modValue(item, 'condicaoExtra') !== null;

  return {
    save:config.save,
    repeat:['d1', 'd2', 'd3', 'd3'].map(key => ({value:0, status:[config[key], extra ? config[`${key}b`] : ''].filter(Boolean)})),
  };
}

export function loadAfflictionContext(item) {
  if(!(item.getFlag(SCOPE, 'attaque') ?? '').startsWith('affliction')) return null;

  const config = getConfig(item);
  const label = id => game.i18n.localize(CONFIG.statusEffects.find(s => s.id === id)?.name ?? id);

  const extra = modValue(item, 'condicaoExtra') !== null;
  const degre = (key, grade, numero) => ({
    key:key,
    numero:numero,
    selected:config[key],
    list:Object.fromEntries(ETATS[grade].map(id => [id, label(id)])),
  });

  return {
    save:config.save,
    saves:{vigueur:game.i18n.localize('MM3.DEFENSE.Vigueur'), volonte:game.i18n.localize('MM3.DEFENSE.Volonte')},
    degres:['d1', 'd2', 'd3'].flatMap((key, i) => [
      degre(key, key, i+1),
      ...(extra ? [degre(`${key}b`, key, `${i+1} (${game.i18n.localize('MM3.AFFLICTION.Extra')})`)] : []),
    ]),
  };
}

/**
 * Condições dos graus abaixo do imposto agora (o livro: condições de graus mais altos
 * substituem as de graus mais baixos). levels: lista de listas de condições por grau.
 */
export function lowerOf(levels, degre) {
  if(!levels?.length || degre < 2) return [];

  const index = Math.min(degre, levels.length)-1;
  const current = new Set(levels[index] ?? []);

  return [...new Set(levels.slice(0, index).flat())].filter(s => !current.has(s));
}

const levelsOf = atk => (atk?.repeat?.affliction ?? []).map(r => r.status ?? []);

// Tira do alvo as condições de grau menor que o grau novo substitui
export async function replaceLower(actor, atk, degre) {
  for(const status of lowerOf(levelsOf(atk), degre)) if(hasStatus(actor, status)) await deleteStatus(actor, status);
}

// Grau que o ataque impõe agora: Cumulativo soma ao anterior, Grau Limitado corta.
export function afflictionDegree(actor, atk, marge) {
  const exc = atk.exc ?? {};
  let degre = marge;

  if(exc.cumulativo) {
    const old = (actor.getFlag(SCOPE, 'afflictions') ?? []).find(a => a.source === atk._id);

    degre += old?.degre ?? 0;
  }

  const cap = exc.cap || (exc.cumulativo ? 3 : 0);

  return cap ? Math.min(degre, cap) : degre;
}

/**
 * Guarda a aflição para o teste de recuperação. Só os estados do 1º e 2º graus
 * terminam com um teste. Um ataque Cumulativo ou Progressivo substitui o próprio
 * registro anterior, levando junto os estados já impostos.
 */
export async function recordAffliction(actor, atk, statuses, dc, degre) {
  const exc = atk.exc ?? {};
  const list = actor.getFlag(SCOPE, 'afflictions') ?? [];
  const stacks = exc.cumulativo || exc.progressivo;
  const old = stacks ? list.find(a => a.source === atk._id) : null;
  const others = list.filter(a => a !== old);

  if(!statuses.length && !old) return;

  // Terceiro grau: não há mais teste no fim do turno
  if(degre > 2) {
    if(old) await actor.setFlag(SCOPE, 'afflictions', others);

    return;
  }

  const dropped = lowerOf(levelsOf(atk), degre);
  const entry = {
    statuses:[...new Set([...(old?.statuses ?? []).filter(s => !dropped.includes(s)), ...statuses])],
    dc:Number(dc),
    defense:exc.recuperar || atk.save.affliction.type,
    source:atk._id,
    degre:degre,
  };

  if(exc.instantanea) entry.instantanea = true;

  if(exc.progressivo) {
    entry.progressivo = true;
    entry.cap = exc.cap || 3;
    entry.levels = atk.repeat.affliction.map(r => [...(r.status ?? [])]);
  }

  await actor.setFlag(SCOPE, 'afflictions', [...others, entry]);
}

// Enfraquecer Progressivo: o alvo testa de novo a cada turno até resistir
export async function recordWeaken(actor, atk, dc, max) {
  const list = (actor.getFlag(SCOPE, 'afflictions') ?? []).filter(a => a.source !== atk._id);

  await actor.setFlag(SCOPE, 'afflictions', [...list, {statuses:[], weaken:atk.weaken, dc:Number(dc), max:max, defense:atk.exc?.recuperar || atk.save.affliction.type, source:atk._id}]);
}

const statusName = id => game.i18n.localize(CONFIG.statusEffects.find(e => e.id === id)?.name ?? id);

/**
 * Teste de recuperação de cada aflição. attempts > 1 (fora de combate, passando um minuto):
 * repete o teste, uma vez por rodada, até recuperar.
 */
export async function recoverAfflictions(actor, attempts=1) {
  const list = actor?.getFlag(SCOPE, 'afflictions') ?? [];

  if(!list.length) return;

  const dices = getDices();
  const remaining = [];
  const ended = [];
  const lines = [];

  for(let aff of list) {
    // État déjà retiré à la main : plus rien à tester.
    if(!aff.weaken && !aff.statuses.some(s => hasStatus(actor, s))) continue;

    const names = aff.weaken ? game.i18n.localize('MM3.SANTE.Affaiblir') : aff.statuses.map(statusName).join(', ');
    let keep = true;

    for(let turn = 1; turn <= attempts && keep; turn++) {
      // Recuperação Instantânea: termina sem teste
      if(aff.instantanea) {
        lines.push(`<p><b>${names}</b> — ${game.i18n.localize('MM3.AFFLICTION.Automatica')}</p>`);
        ended.push(...aff.statuses);
        keep = false;
        break;
      }

      const score = actor.system.defense?.[aff.defense]?.total ?? 0;
      const roll = new Roll(`${dices.dices} + ${score}`);
      await roll.evaluate();

      const success = roll.total >= aff.dc;
      const result = game.i18n.localize(success ? 'MM3.AFFLICTION.Reussite' : 'MM3.AFFLICTION.Echec');
      const when = attempts > 1 ? ` (${turn}/${attempts})` : '';

      lines.push(`<p><b>${names}</b>${when} : ${roll.total} / ${aff.dc} (${game.i18n.localize(CONFIG.MM3.defenses[aff.defense])}) — ${result}</p>`);

      if(success) {
        ended.push(...aff.statuses);
        keep = false;
        break;
      }

      if(aff.weaken) await applyWeaken(actor, aff.weaken, aff.dc-roll.total, aff.max);

      // Progressivo: falhar sobe um grau
      if(aff.progressivo && aff.degre < aff.cap) {
        const degre = aff.degre+1;
        const added = aff.levels[degre-1] ?? [];

        for(const status of added) await setStatus(actor, status);

        const dropped = lowerOf(aff.levels, degre);

        for(const status of dropped) if(hasStatus(actor, status)) await deleteStatus(actor, status);

        lines.push(`<p>${game.i18n.format('MM3.AFFLICTION.Piorou', {degre:degre, list:added.map(statusName).join(', ')})}</p>`);

        // No terceiro grau os testes param
        if(degre > 2) {
          keep = false;
          break;
        }

        aff = {...aff, degre:degre, statuses:[...new Set([...aff.statuses.filter(s => !dropped.includes(s)), ...added])]};
      }
    }

    if(keep) remaining.push(aff);
  }

  await actor.setFlag(SCOPE, 'afflictions', remaining);

  // Un état imposé aussi par une autre affliction encore active est conservé.
  for(const status of new Set(ended)) {
    if(!remaining.some(aff => aff.statuses.includes(status))) await deleteStatus(actor, status);
  }

  if(lines.length) {
    await ChatMessage.create({
      speaker:ChatMessage.getSpeaker({actor:actor}),
      content:`<h3>${game.i18n.localize('MM3.AFFLICTION.Recuperation')}</h3>${lines.join('')}`,
    });
  }
}

export function registerRecovery() {
  Hooks.on('updateCombat', async (combat, changed, options) => {
    // Un seul MJ lance les tests, et seulement quand le combat avance.
    if(game.users.activeGM?.id !== game.user.id) return;
    if(!('turn' in changed) && !('round' in changed)) return;
    if(options.direction !== 1) return;

    const previous = combat.combatants.get(combat.previous?.combatantId);

    if(!previous?.actor) return;

    // Em sequência: o Enfraquecer Progressivo e a recuperação mexem nos mesmos valores
    await recoverAfflictions(previous.actor);
    await endTurn(previous.actor);
  });
}
