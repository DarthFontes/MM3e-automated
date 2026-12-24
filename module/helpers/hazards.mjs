/**
 * Ameaças ambientais do Livro Básico (capítulo 8): calor e frio, fome e sede, sufocamento,
 * vácuo, doença, veneno, radiação e fogo. O botão "Perigos" do menu Regras rola o teste de
 * Vigor com a CD certa e aplica a fadiga ou a condição do livro.
 */
import { getDices, setStatus, deleteStatus, hasStatus } from "./common.mjs";
import { hasImmunity, applyWeaken, listWeakenTraits } from "./sante.mjs";
import { ETATS, recordAffliction } from "./afflictions.mjs";
import { has } from "./advantages.mjs";
import { degreesAgainst, damageCard } from "./rules.mjs";

const t = (key, data) => data ? game.i18n.format(`MM3.PERIGOS.${key}`, data) : game.i18n.localize(`MM3.PERIGOS.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));
const statusName = id => game.i18n.localize(CONFIG.statusEffects.find(s => s.id === id)?.name ?? id);

// Escada de fadiga do livro: fatigado, exausto, incapacitado e, por fim, moribundo
const LADDER = ['tired', 'exhausted', 'neutralized', 'dying'];

// type: fadiga (cada falha desce um degrau), sufoca, vacuo, doenca (só o teste) ou dano
export const HAZARDS = {
  calor:{type:'fadiga', base:10, immune:['calorAmbiente', 'fadiga', 'suporteVital'], freq:true},
  frio:{type:'fadiga', base:10, immune:['frioAmbiente', 'fadiga', 'suporteVital'], freq:true},
  fome:{type:'fadiga', base:10, immune:['inanicao', 'fadiga', 'suporteVital']},
  sufocamento:{type:'sufoca', base:10, immune:['sufocamento', 'sufocamentoUm', 'suporteVital']},
  vacuo:{type:'vacuo', base:20, immune:['vacuo', 'suporteVital']},
  doenca:{type:'doenca', base:10, rank:true, immune:['doenca', 'suporteVital']},
  veneno:{type:'doenca', base:10, rank:true, immune:['veneno', 'suporteVital']},
  radiacao:{type:'doenca', base:10, rank:true, immune:['radiacaoAmbiente', 'suporteVital']},
  fogo:{type:'dano', rank:true, immune:[]},
};

// Tolerância Maior: +5 contra fadiga, fôlego, fome, calor e frio
const TOLERANCE = ['calor', 'frio', 'fome', 'sufocamento'];

export const holdBreath = stamina => 10+2*Math.max(0, Number(stamina) || 0);

// Pior degrau de fadiga: o novo degrau substitui o anterior
export const nextRung = current => Math.min(current+1, LADDER.length-1);
const currentRung = actor => LADDER.reduce((acc, id, i) => hasStatus(actor, id) ? i : acc, -1);

async function worsen(actor) {
  const current = currentRung(actor);
  const next = nextRung(current);

  if(next === current) return LADDER[next];

  for(const id of LADDER.slice(0, next)) if(hasStatus(actor, id)) await deleteStatus(actor, id);

  await setStatus(actor, LADDER[next]);

  return LADDER[next];
}

const say = (actor, title, lines, rolls) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
  ...(rolls?.length ? {rolls:rolls, sound:CONFIG.sounds.dice} : {}),
});

/**
 * options: bonus (Tratamento ou outro), effect ('aflicao' ou 'enfraquecer'), trait e
 * states (as condições do 1º, 2º e 3º grau de falha) para doença, veneno e radiação.
 */
export async function runHazard(actor, kind, prior, rank, options={}) {
  const hazard = HAZARDS[kind];
  const title = t(`Tipo_${kind}`);

  if(hazard.immune.length && hasImmunity(actor, ...hazard.immune)) return say(actor, title, [t('Imune', {name:esc(actor.name)})]);

  // Transe (vantagem): veneno e doença ficam suspensos; no sufocamento vale a melhor entre Fortitude e Vontade
  const trance = actor.getFlag?.('mm3e-automated', 'transe') && hasStatus(actor, 'enthralled') ? actor.getFlag('mm3e-automated', 'transe') : null;

  if(trance && hazard.type === 'doenca') return say(actor, title, [t('TranseSuspenso', {name:esc(actor.name)})]);

  if(hazard.type === 'dano') {
    return damageCard(actor, title, Math.max(0, rank), t('DanoCD', {kind:title, damage:Math.max(0, rank), dd:15+Math.max(0, rank)}));
  }

  const dd = hazard.type === 'vacuo' ? hazard.base : hazard.base+(hazard.rank ? Math.max(0, rank) : Math.max(0, prior));
  const tolerance = TOLERANCE.includes(kind) && has(actor, 'toleranciaMaior') ? 5 : 0;
  const bonus = (Number(options.bonus) || 0)+tolerance;
  const roll = new Roll(`${getDices().dices} + ${Math.max(Number(actor.system.defense?.vigueur?.total) || 0, trance && ['sufoca', 'vacuo'].includes(hazard.type) ? Number(actor.system.defense?.volonte?.total) || 0 : 0)+bonus}`);

  await roll.evaluate();

  const degrees = degreesAgainst(roll.total, dd);
  const lines = [];

  if(hazard.type === 'sufoca') {
    const stamina = Number(actor.system.caracteristique?.endurance?.total ?? actor.system.caracteristique?.endurance?.value ?? 0);

    lines.push(t('Folego', {rounds:holdBreath(stamina+(trance ? Number(trance.awareness) || 0 : 0))}));
  }

  if(bonus) lines.push(t('BonusLinha', {value:bonus > 0 ? `+${bonus}` : bonus}));

  lines.push(t('Teste', {total:roll.total, dd:dd}));

  if(degrees > 0) lines.push(t('Resistiu'));
  else if(hazard.type === 'fadiga') lines.push(t('Fica', {condition:statusName(await worsen(actor))}));
  else if(hazard.type === 'sufoca') {
    // Incapacitado na primeira falha; moribundo na rodada seguinte
    const id = hasStatus(actor, 'neutralized') ? 'dying' : 'neutralized';

    if(id === 'dying' && hasStatus(actor, 'neutralized')) await deleteStatus(actor, 'neutralized');

    await setStatus(actor, id);
    lines.push(t('Fica', {condition:statusName(id)}));
  } else if(hazard.type === 'vacuo') {
    // Aeroembolismo: atordoado; dois ou mais graus de falha, incapacitado
    const id = degrees <= -2 ? 'neutralized' : 'stun';

    await setStatus(actor, id);
    lines.push(t('Aeroembolismo'), t('Fica', {condition:statusName(id)}));
  } else await sicken(actor, lines, {title, kind, dd, degrees, difference:dd-roll.total, rank, options});

  if(hazard.freq) lines.push(t('Frequencia'));

  await say(actor, title, lines, [roll]);
}

// O alvo já tem a condição de um grau maior que o novo? (a de grau menor não a substitui)
export function higherApplied(actor, states, level, chosen) {
  return states.some((s, i) => s && s !== chosen && i+1 > level && hasStatus(actor, s));
}

// Doença, veneno e radiação: Aflição (condições por grau de falha) ou Enfraquecer (pontos perdidos)
async function sicken(actor, lines, {title, kind, dd, degrees, difference, rank, options}) {
  if(options.effect === 'enfraquecer' && options.trait) {
    await applyWeaken(actor, options.trait, Math.max(1, difference), Math.max(1, rank));
    lines.push(t('Enfraqueceu', {kind:title.toLowerCase()}));

    return;
  }

  const states = (options.states ?? []).filter(Boolean).length ? options.states : [];

  if(!states.length) return lines.push(t('Efeito', {kind:title.toLowerCase(), degrees:Math.abs(degrees)}));

  // O grau de falha escolhe a condição; as dos graus menores saem, e um grau maior já aplicado fica
  const level = Math.min(Math.abs(degrees), 3);
  const chosen = states[level-1] || [...states.slice(0, level)].reverse().find(Boolean);

  if(higherApplied(actor, states, level, chosen)) return lines.push(t('GrauMaiorMantido'));

  for(const id of states.filter(s => s && s !== chosen)) if(hasStatus(actor, id)) await deleteStatus(actor, id);

  if(chosen) {
    await setStatus(actor, chosen);
    lines.push(t('Fica', {condition:statusName(chosen)}));

    // O alvo testa Vigor de novo no fim de cada turno (ou a cada minuto, fora de combate) até se recuperar
    await recordAffliction(actor, {_id:`perigo-${kind}`, exc:{cumulativo:true}, save:{affliction:{type:'vigueur'}}}, [chosen], dd, level);
    lines.push(t('Recuperacao'));
  }
}

export async function openHazards(actor) {
  const stateOptions = level => `<option value="">—</option>${ETATS[`d${level}`].map(id => `<option value="${id}">${statusName(id)}</option>`).join('')}`;
  const traits = Object.entries(listWeakenTraits()).map(([id, label]) => `<option value="${id}">${label}</option>`).join('');
  const options = Object.keys(HAZARDS).map(id => `<option value="${id}">${t(`Tipo_${id}`)}</option>`).join('');
  const picked = await Dialog.prompt({
    title:t('Titre'),
    content:`<p><label>${t('Tipo')}</label> <select name="kind">${options}</select></p>
      <p><label>${t('Anteriores')}</label> <input type="number" name="prior" value="0" min="0"/></p>
      <p><label>${t('Graduacao')}</label> <input type="number" name="rank" value="0" min="0"/></p>
      <p><label>${t('Bonus')}</label> <input type="number" name="bonus" value="0"/></p>
      <fieldset><legend>${t('DoencaLegenda')}</legend>
        <p><label>${t('EfeitoTipo')}</label> <select name="effect"><option value="aflicao">${t('Aflicao')}</option><option value="enfraquecer">${t('Enfraquecer')}</option></select></p>
        <p><label>${t('Grau')} 1</label> <select name="d1">${stateOptions(1)}</select></p>
        <p><label>${t('Grau')} 2</label> <select name="d2">${stateOptions(2)}</select></p>
        <p><label>${t('Grau')} 3</label> <select name="d3">${stateOptions(3)}</select></p>
        <p><label>${t('Trait')}</label> <select name="trait">${traits}</select></p>
      </fieldset>`,
    callback:html => ({kind:html.find('[name="kind"]').val(), prior:Number(html.find('[name="prior"]').val()) || 0, rank:Number(html.find('[name="rank"]').val()) || 0,
      options:{bonus:Number(html.find('[name="bonus"]').val()) || 0, effect:html.find('[name="effect"]').val(), trait:html.find('[name="trait"]').val(),
        states:['d1', 'd2', 'd3'].map(k => html.find(`[name="${k}"]`).val())}}),
    rejectClose:false,
  });

  if(picked) await runHazard(actor, picked.kind, picked.prior, picked.rank, picked.options);
}
