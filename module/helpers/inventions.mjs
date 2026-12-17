/**
 * Inventor, Artífice e Ritualista (Livro Básico, "Inventando" e "Rituais Mágicos"):
 * projeto, construção, improviso, uso por uma cena e compra como poder.
 */
import { getDices } from "./common.mjs";
import { spendHeroPoint, rollBonus } from "./advantages.mjs";
import { timeOf } from "./power-effects.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.INVENCAO.${key}`, data) : game.i18n.localize(`MM3.INVENCAO.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

// Horas de projeto e de construção por ponto de poder
const KINDS = {
  inventor:{skill:'technologie', design:1, build:4},
  artifice:{skill:'expertise', design:1, build:4},
  ritualista:{skill:'expertise', design:4, build:1/6},
};

const listOf = actor => actor.getFlag(SCOPE, 'invencoes') ?? [];
const save = (actor, list) => actor.setFlag(SCOPE, 'invencoes', list);
const change = (actor, id, data) => save(actor, listOf(actor).map(e => e.id === id ? {...e, ...data} : e));
const drop = (actor, id) => save(actor, listOf(actor).filter(e => e.id !== id));

const say = (actor, title, lines, extra={}) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
  ...extra,
});

const secretly = () => ({whisper:ChatMessage.getWhisperRecipients('GM').map(u => u.id), blind:true});

// Tecnologia, ou uma das especialidades (Magia de saída)
function skillsOf(actor, kind) {
  const what = KINDS[kind].skill;

  if(what !== 'expertise') return [{label:game.i18n.localize(CONFIG.MM3.competences[what]), total:actor.system.competence?.[what]?.total ?? 0}];

  return Object.values(actor.system.competence?.expertise?.list ?? {}).map(s => ({label:s.label, total:s.total ?? 0}));
}

// Cada graduação de tempo a menos vale -5 no teste
function duration(hours, reduced=0) {
  if(reduced) return timeOf(Math.round(Math.log2(hours*3600/6))-reduced);
  if(hours < 1) return t('Minutos', {n:Math.round(hours*60)});

  return t('Horas', {n:Math.round(hours*10)/10});
}

export const degreesOfFailure = (total, dc) => total >= dc ? 0 : Math.floor((dc-total-1)/5)+1;

async function ask(actor, entry, {title, dc, hours, improvised}) {
  const skills = skillsOf(actor, entry.kind);

  if(!skills.length) return ui.notifications.warn(t('SemPericia'));

  const magic = Math.max(0, skills.findIndex(s => /mag/i.test(s.label)));
  const timing = improvised ? `<p>${t('Rodadas', {n:entry.cost})}</p>` : `
    <div class="form-group"><label>${t('Rotina')}</label><input type="checkbox" name="routine"/></div>
    <div class="form-group"><label>${t('Apressar')}</label><select name="faster">${[0, 1, 2, 3, 4, 5].map(n => `<option value="${n}">${duration(hours, n)}${n ? ` (-${n*5})` : ''}</option>`).join('')}</select></div>`;

  return Dialog.prompt({
    title:`${title} — ${entry.name}`,
    content:`<p>${t('CD', {dc:dc})}</p>
      <div class="form-group"><label>${t('Pericia')}</label><select name="skill">${skills.map((s, i) => `<option value="${i}" ${i === magic ? 'selected' : ''}>${esc(s.label)} (${s.total})</option>`).join('')}</select></div>
      <div class="form-group"><label>${t('Modificador')}</label><input type="number" name="mod" value="0"/></div>${timing}`,
    callback:html => ({
      skill:skills[Number(html.find('[name=skill]').val())],
      mod:Number(html.find('[name=mod]').val()) || 0,
      routine:!!html.find('[name=routine]').prop('checked'),
      faster:Number(html.find('[name=faster]').val()) || 0,
    }),
    rejectClose:false,
  });
}

async function test(actor, choice) {
  const bonus = choice.skill.total+choice.mod-choice.faster*5+rollBonus(actor);
  const dices = getDices();
  const roll = new Roll(`${choice.routine ? 10 : dices.dices} + ${bonus}`);
  await roll.evaluate();

  return {total:roll.total, natural:choice.routine ? 10 : roll.total-bonus, roll:roll, label:choice.skill.label};
}

async function design(actor, entry) {
  const dc = 10+entry.cost;
  const hours = entry.cost*KINDS[entry.kind].design;
  const choice = await ask(actor, entry, {title:t('Projetar'), dc:dc, hours:hours});

  if(!choice) return;

  const result = await test(actor, choice);
  const failed = degreesOfFailure(result.total, dc);
  // Três graus de falha: o projeto parece certo, mas não vai funcionar
  const flawed = failed >= 3;
  const ready = !failed || flawed;
  const lines = [`${esc(result.label)}: <b>${result.total}</b> / ${dc}`];

  if(flawed) lines.push(t('ProjetoFalso'));
  if(result.natural === 1) lines.push(t('Defeito'));

  // O teste de projeto é secreto
  await say(actor, `${t('Projetar')} — ${esc(entry.name)}`, lines, {...secretly(), rolls:[result.roll], sound:CONFIG.sounds.dice});
  await say(actor, esc(entry.name), [t(ready ? 'ProjetoPronto' : 'ProjetoFalhou', {time:duration(hours, choice.faster)})]);

  if(ready) await change(actor, entry.id, {stage:'construir', flawed:flawed});
}

async function build(actor, entry, improvised=false) {
  // Improvisado: sem projeto, CD +5, uma rodada por ponto
  const dc = 10+entry.cost+(improvised ? 5 : 0);
  const hours = entry.cost*KINDS[entry.kind].build;
  const choice = await ask(actor, entry, {title:t(improvised ? 'Improvisar' : 'Construir'), dc:dc, hours:hours, improvised:improvised});

  if(!choice) return;
  if(improvised && !await spendHeroPoint(actor)) return;

  const result = await test(actor, choice);
  const failed = degreesOfFailure(result.total, dc);
  const lines = [`${esc(result.label)}: <b>${result.total}</b> / ${dc}`];

  lines.push(t(failed ? 'Falhou' : 'Pronta', {time:improvised ? t('Rodadas', {n:entry.cost}) : duration(hours, choice.faster)}));
  if(failed >= 3 || result.natural === 1) lines.push(t('Defeito'));

  await say(actor, `${t(improvised ? 'Improvisar' : 'Construir')} — ${esc(entry.name)}`, lines, {rolls:[result.roll], sound:CONFIG.sounds.dice});
  await change(actor, entry.id, {stage:failed ? 'falhou' : 'pronta', flawed:improvised ? false : entry.flawed});
}

// O poder escolhido como modelo entra na ficha só enquanto a cena dura, sem custar pontos
async function addPower(actor, entry) {
  if(!entry.model) return null;

  const model = await fromUuid(entry.model);

  if(!model) return null;

  const data = model.toObject();

  delete data._id;
  foundry.utils.setProperty(data, `flags.${SCOPE}.invencao`, entry.id);

  const [item] = await actor.createEmbeddedDocuments('Item', [data]);

  return item.id;
}

async function use(actor, entry) {
  // O primeiro uso vem com a construção; os outros custam um ponto heroico
  if(entry.uses && !await spendHeroPoint(actor)) return;

  if(entry.flawed) {
    await change(actor, entry.id, {stage:'falhou'});
    return say(actor, esc(entry.name), [t('NaoFunciona')]);
  }

  const itemId = await addPower(actor, entry);

  await change(actor, entry.id, {stage:'uso', uses:(entry.uses ?? 0)+1, item:itemId});
  await say(actor, esc(entry.name), [t('Usando')]);
}

async function removePower(actor, entry) {
  if(entry.item && actor.items.get(entry.item)) await actor.deleteEmbeddedDocuments('Item', [entry.item]);
}

async function end(actor, entry) {
  await removePower(actor, entry);
  await change(actor, entry.id, {stage:'pronta', item:null});
  await say(actor, esc(entry.name), [t('Encerrada')]);
}

// Vira um poder comum, pago com pontos de poder
async function buy(actor, entry) {
  if(entry.flawed) return say(actor, esc(entry.name), [t('NaoFunciona')]);

  const id = entry.item && actor.items.get(entry.item) ? entry.item : await addPower(actor, entry);

  if(id) await actor.items.get(id).unsetFlag(SCOPE, 'invencao');

  await drop(actor, entry.id);
  await say(actor, esc(entry.name), [t('Comprada', {cost:entry.cost})]);
}

async function discard(actor, entry) {
  await removePower(actor, entry);
  await drop(actor, entry.id);
}

const costOf = item => Number(item.system.cout?.total) || Number(item.system.cout?.totalTheorique) || 0;

async function create(actor, kind) {
  const models = game.items.filter(i => i.type === 'pouvoir' && i.visible);
  const options = models.map(i => `<option value="${i.uuid}">${esc(i.name)} (${costOf(i)})</option>`).join('');
  const data = await Dialog.prompt({
    title:t('Nova'),
    content:`<div class="form-group"><label>${t('Nome')}</label><input type="text" name="name"/></div>
      <div class="form-group"><label>${t('Modelo')}</label><select name="model"><option value="">—</option>${options}</select></div>
      <div class="form-group"><label>${t('Custo')}</label><input type="number" name="cost" min="1" placeholder="${t('CustoModelo')}"/></div>
      <p class="notes">${t('Aviso')}</p>`,
    callback:html => ({name:html.find('[name=name]').val().trim(), model:html.find('[name=model]').val(), cost:Number(html.find('[name=cost]').val()) || 0}),
    rejectClose:false,
  });

  if(!data) return;

  const model = models.find(i => i.uuid === data.model);
  const cost = data.cost || (model ? costOf(model) : 0);
  const name = data.name || model?.name;

  if(!name || cost < 1) return ui.notifications.warn(t('Faltam'));

  await save(actor, [...listOf(actor), {id:foundry.utils.randomID(), kind:kind, name:name, cost:cost, model:data.model, stage:'projeto', uses:0}]);
  await openInventions(actor, kind);
}

const ACTIONS = {
  projeto:[['Projetar', design], ['Improvisar', (actor, entry) => build(actor, entry, true)]],
  construir:[['Construir', build]],
  pronta:[['Usar', use], ['Comprar', buy]],
  uso:[['Encerrar', end], ['Comprar', buy]],
  falhou:[],
};

export async function openInventions(actor, kind) {
  const list = listOf(actor).filter(e => e.kind === kind);
  const rows = list.map(e => `<li style="margin-bottom:8px"><b>${esc(e.name)}</b> (${e.cost}) — ${t(`Fase_${e.stage}`)}<br/>
    ${[...ACTIONS[e.stage], ['Descartar', discard]].map(([key]) => `<button type="button" data-id="${e.id}" data-key="${key}" style="width:auto">${t(key)}</button>`).join(' ')}</li>`).join('');

  const dialog = new Dialog({
    title:game.i18n.localize(`MM3.VANTAGE.${kind}.Nom`),
    content:`<ul style="list-style:none;padding:0;max-height:450px;overflow:auto">${rows}</ul>`,
    buttons:{nova:{label:t('Nova'), callback:() => create(actor, kind)}},
    render:html => {
      html.find('button[data-key]').click(async ev => {
        ev.preventDefault();

        const {id, key} = ev.currentTarget.dataset;
        const entry = listOf(actor).find(e => e.id === id);

        await dialog.close();
        if(!entry) return;

        const action = [...ACTIONS[entry.stage], ['Descartar', discard]].find(([k]) => k === key)?.[1];

        if(action) await action(actor, entry);
      });
    },
  }, {width:520});

  dialog.render(true);
}
