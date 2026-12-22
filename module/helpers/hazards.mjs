/**
 * Ameaças ambientais do Livro Básico (capítulo 8): calor e frio, fome e sede, sufocamento,
 * vácuo, doença, veneno, radiação e fogo. O botão "Perigos" do menu Regras rola o teste de
 * Vigor com a CD certa e aplica a fadiga ou a condição do livro.
 */
import { getDices, setStatus, deleteStatus, hasStatus } from "./common.mjs";
import { hasImmunity } from "./sante.mjs";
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

export async function runHazard(actor, kind, prior, rank) {
  const hazard = HAZARDS[kind];
  const title = t(`Tipo_${kind}`);

  if(hazard.immune.length && hasImmunity(actor, ...hazard.immune)) return say(actor, title, [t('Imune', {name:esc(actor.name)})]);

  if(hazard.type === 'dano') {
    return damageCard(actor, title, Math.max(0, rank), t('DanoCD', {kind:title, damage:Math.max(0, rank), dd:15+Math.max(0, rank)}));
  }

  const dd = hazard.type === 'vacuo' ? hazard.base : hazard.base+(hazard.rank ? Math.max(0, rank) : Math.max(0, prior));
  const roll = new Roll(`${getDices().dices} + ${Number(actor.system.defense?.vigueur?.total) || 0}`);

  await roll.evaluate();

  const degrees = degreesAgainst(roll.total, dd);
  const lines = [];

  if(hazard.type === 'sufoca') {
    const stamina = Number(actor.system.caracteristique?.endurance?.total ?? actor.system.caracteristique?.endurance?.value ?? 0);

    lines.push(t('Folego', {rounds:holdBreath(stamina)}));
  }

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
  } else lines.push(t('Efeito', {kind:title.toLowerCase(), degrees:Math.abs(degrees)}));

  if(hazard.freq) lines.push(t('Frequencia'));

  await say(actor, title, lines, [roll]);
}

export async function openHazards(actor) {
  const options = Object.keys(HAZARDS).map(id => `<option value="${id}">${t(`Tipo_${id}`)}</option>`).join('');
  const picked = await Dialog.prompt({
    title:t('Titre'),
    content:`<p><label>${t('Tipo')}</label> <select name="kind">${options}</select></p>
      <p><label>${t('Anteriores')}</label> <input type="number" name="prior" value="0" min="0"/></p>
      <p><label>${t('Graduacao')}</label> <input type="number" name="rank" value="0" min="0"/></p>`,
    callback:html => ({kind:html.find('[name="kind"]').val(), prior:Number(html.find('[name="prior"]').val()) || 0, rank:Number(html.find('[name="rank"]').val()) || 0}),
    rejectClose:false,
  });

  if(picked) await runHazard(actor, picked.kind, picked.prior, picked.rank);
}
