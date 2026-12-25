/**
 * Botão Poderes: Teleporte, Intangibilidade, Criar, Ambiente, Movimento, Rapidez,
 * Poder de Carga, Sentido Remoto, Transformação e Controle de Elemento.
 */
import { getDices, setStatus, deleteStatus, hasStatus } from "./common.mjs";
import { modsOf } from "./modifiers-list.mjs";
import { addStatuses } from "./manoeuvres.mjs";
import { metres, pxPerMetre, mark } from "./area.mjs";

const SCOPE = 'mm3e-automated';
const SOCKET = 'system.mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.EFEITOS.${key}`, data) : game.i18n.localize(`MM3.EFEITOS.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

const rankOf = item => Number(item.system.cout?.rang) || 0;
const has = (item, id) => modsOf(item).some(m => m.id === id);

/* ---------- Tabela de medidas ---------- */

const MASS = ['1 kg', '2 kg', '4 kg', '8 kg', '15 kg', '30 kg', '60 kg', '120 kg', '250 kg', '500 kg', '1 t', '2 t', '4 t', '8 t', '15 t', '30 t', '60 t', '120 t', '250 t', '500 t', '1.000 t', '2.000 t', '4.000 t', '8.000 t', '15.000 t', '30.000 t'];
export const massOf = rank => MASS[Math.max(0, Math.min(MASS.length-1, rank+5))];
export const timeOf = rank => t('Tempos').split('|')[Math.max(0, Math.min(35, rank+5))];
export const distanceText = rank => {
  const value = metres(rank);

  return value >= 1000 ? `${Math.round(value/1000)} km` : `${value} m`;
};

// Lado, em metros, de um cubo com a graduação de volume (0 = 30 litros)
export const sideOf = volume => Math.cbrt(30*2**volume/1000);

/* ---------- Movimento (poder) ---------- */

export const MOVES = ['adaptacao', 'agua', 'balancar', 'deslizar', 'escalar', 'estabilidade', 'dimensional', 'permear', 'queda', 'semRastros', 'espacial', 'temporal'];

/* ---------- Auxiliares ---------- */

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

const ask = (title, content) => new Promise(resolve => {
  new Dialog({
    title:title,
    content:`<form>${content}</form>`,
    buttons:{ok:{label:t('OK'), callback:html => resolve(Object.fromEntries(html.find('[name]').map((i, el) => [[el.name, el.type === 'checkbox' ? el.checked : el.value]]).get()))}},
    default:'ok',
    close:() => resolve(null),
  }).render(true);
});

const row = (label, field) => `<div class="form-group"><label>${label}</label>${field}</div>`;
const options = list => list.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');

const tokenOf = actor => canvas?.tokens?.placeables.find(tk => tk.actor?.id === actor.id) ?? null;
const combatantOf = actor => game.combat?.combatants.find(c => c.actor?.id === actor.id)?.uuid;

// Clique no mapa; com alcance, mostra o círculo e recusa fora dele. Botão direito cancela.
function pickPoint(origin, range) {
  return new Promise(resolve => {
    const layer = canvas.controls ?? canvas.interface ?? canvas.stage;
    const graphics = layer.addChild(new PIXI.Graphics());
    const stage = canvas.stage;

    if(range) {
      graphics.lineStyle(3, 0x3399ff, 0.9);
      graphics.drawCircle(origin.x, origin.y, range);
    }

    const finish = point => {
      stage.off('pointerdown', down);
      document.removeEventListener('keydown', key, true);
      graphics.destroy();
      resolve(point);
    };

    const down = ev => {
      if(ev.button === 2) return finish(null);
      if(ev.button !== 0) return;

      ev.stopPropagation?.();
      const point = ev.getLocalPosition ? ev.getLocalPosition(stage) : canvas.mousePosition;

      if(range && Math.hypot(point.x-origin.x, point.y-origin.y) > range) return ui.notifications.warn(t('Longe'));

      finish(point);
    };

    const key = ev => {
      if(ev.key !== 'Escape') return;

      ev.stopPropagation();
      finish(null);
    };

    stage.on('pointerdown', down);
    document.addEventListener('keydown', key, true);
    ui.notifications.info(t('Clique'));
  });
}

// Canto de um token para que o centro caia na casa clicada
function corner(point, width, height) {
  const size = canvas.grid?.size ?? canvas.dimensions.size;
  const raw = {x:point.x-width*size/2, y:point.y-height*size/2};

  return {x:Math.round(raw.x/size)*size, y:Math.round(raw.y/size)*size};
}

/* ---------- Teleporte ---------- */

async function teleporte(actor, item) {
  const token = tokenOf(actor);

  if(!token) return ui.notifications.warn(t('SemToken'));

  const only = has(item, 'apenasEstendido');
  let extended = only;

  if(has(item, 'estendido') && !only) {
    const data = await ask(item.name, row(t('Estendido'), '<input type="checkbox" name="extended"/>'));

    if(!data) return;

    extended = data.extended;
  }

  const rank = rankOf(item)+(extended ? 8 : 0);
  const point = await pickPoint(token.center, metres(rank)*pxPerMetre());

  if(!point) return;

  await token.document.update(corner(point, token.document.width, token.document.height), {mm3Livre:true, animate:false, teleport:true});

  const lines = [t('Teleportou', {distance:distanceText(rank)})];

  if(extended && !has(item, 'facil')) {
    await addStatuses(actor, ['dazed', 'vulnerability'], combatantOf(actor));
    lines.push(t('Desorientado'));
  }

  await say(actor, item.name, lines);
}

/* ---------- Intangibilidade ---------- */

export const intangibleForm = actor => hasStatus(actor, 'intangivel') ? Number(actor.getFlag(SCOPE, 'intangivel')) || 0 : 0;

async function intangibilidade(actor, item) {
  if(intangibleForm(actor)) {
    await deleteStatus(actor, 'intangivel');
    await actor.unsetFlag(SCOPE, 'intangivel');

    return say(actor, item.name, [t('Solido')]);
  }

  let form = Math.max(1, Math.min(4, rankOf(item)));

  // Progressivo entre formas: pode assumir as menores
  if(form > 1 && has(item, 'progressivoForma')) {
    const list = Array.from({length:form}, (_, i) => [form-i, t(`Forma${form-i}`)]);
    const data = await ask(item.name, row(t('Forma'), `<select name="form">${options(list)}</select>`));

    if(!data) return;

    form = Number(data.form);
  }

  await actor.setFlag(SCOPE, 'intangivel', form);
  await setStatus(actor, 'intangivel');

  // Fluido escapa de qualquer impedimento que não seja hermético
  for(const status of ['restrain', 'tied', 'stuck']) if(hasStatus(actor, status)) await deleteStatus(actor, status);

  await say(actor, item.name, [`<b>${t(`Forma${form}`)}</b>`, t(`Forma${form}Desc`)]);
}

/**
 * Resistência de um alvo intangível contra Dano (ou Aflição resistida por Fortitude/Resistência).
 * Devolve {ignored, vs, note}.
 */
export async function intangibleCheck(target, atk, kind, vs) {
  const form = intangibleForm(target);
  const save = atk?.save?.[kind];
  const none = {ignored:false, vs:vs, note:''};

  if(form < 2 || !['robustesse', 'vigueur'].includes(save?.type)) return none;

  const affects = Number(atk.extras?.intangible) || 0;

  if(affects >= 2) return none;

  if(affects === 1) {
    const base = Number(save.defense) || 0;

    return {ignored:false, vs:base+Math.floor((Number(vs)-base)/2), note:t('MetadeIntangivel')};
  }

  // Gasoso e energético: energia e área ainda afetam
  if(form < 4) {
    if(atk.area?.has) return none;

    const energy = await Dialog.confirm({title:t(`Forma${form}`), content:`<p>${t('EhEnergia')}</p>`, defaultYes:false});

    if(energy) return none;
  }

  return {ignored:true, vs:vs, note:t('Atravessou')};
}

/* ---------- Criar ---------- */

async function makeObject(data) {
  const scene = game.scenes.get(data.scene);
  const created = await Actor.create({
    name:data.name,
    type:'qg',
    img:'systems/mm3e-automated/assets/icons/qg.svg',
    ownership:data.ownership,
    system:{robustesse:data.rank},
    flags:{[SCOPE]:{criado:data.source, ...(data.impervious ? {impenetravel:data.rank} : {})}},
    prototypeToken:{width:data.squares, height:data.squares, actorLink:true},
  });

  await scene.createEmbeddedDocuments('Token', [(await created.getTokenDocument({x:data.x, y:data.y})).toObject()]);
}

async function dismiss(source) {
  const list = game.actors.filter(a => a.getFlag(SCOPE, 'criado') === source);

  for(const scene of game.scenes) {
    const ids = scene.tokens.filter(tk => list.some(a => a.id === tk.actorId)).map(tk => tk.id);

    if(ids.length) await scene.deleteEmbeddedDocuments('Token', ids);
  }

  for(const object of list) await object.delete();
}

const byGM = async (actor, action, data) => {
  if(!game.users.activeGM) return ui.notifications.warn(t('SansMJ'));

  game.socket.emit(SOCKET, {action:action, target:actor.uuid, data:data});
};

async function criar(actor, item) {
  const rank = rankOf(item);
  const existing = game.actors.filter(a => a.getFlag(SCOPE, 'criado') === item.uuid);
  const list = Array.from({length:rank+1}, (_, i) => [rank-i, `${rank-i} (${t('Lado', {side:sideOf(rank-i).toFixed(1)})})`]);
  const data = await ask(item.name, row(t('Volume'), `<select name="volume">${options(list)}</select>`)
    +row(t('Casas'), '<input type="number" name="squares" value="1" min="1"/>')
    +(existing.length ? row(t('Desfazer', {count:existing.length}), '<input type="checkbox" name="dismiss"/>') : ''));

  if(!data) return;

  if(data.dismiss) {
    if(game.user.isGM) await dismiss(item.uuid);
    else return byGM(actor, 'dismissObjects', item.uuid);

    return say(actor, item.name, [t('Desfeitos')]);
  }

  if(!canvas?.scene) return ui.notifications.warn(t('SemToken'));

  const squares = Math.max(1, Number(data.squares) || 1);
  const point = await pickPoint(null, 0);

  if(!point) return;

  const object = {
    name:`${item.name} (${actor.name})`, scene:canvas.scene.id, ownership:actor.ownership, rank:rank,
    source:item.uuid, impervious:has(item, 'impenetravel'), squares:squares, ...corner(point, squares, squares),
  };

  if(game.user.can('ACTOR_CREATE') && game.user.can('TOKEN_CREATE')) await makeObject(object);
  else await byGM(actor, 'createObject', object);

  await say(actor, item.name, [t('Criado', {volume:data.volume, rank:rank})]);
}

/* ---------- Ambiente ---------- */

const circle = (token, radius) => ({kind:'circle', x:token.center.x, y:token.center.y, r:radius*pxPerMetre()});

async function clearMark(actor, key) {
  const scene = canvas.scene;

  for(const [type, collection] of [['Region', scene.regions], ['MeasuredTemplate', scene.templates]]) {
    const ids = (collection?.contents ?? []).filter(d => d.getFlag?.(SCOPE, key) === actor.id && d.isOwner).map(d => d.id);

    if(ids.length) await scene.deleteEmbeddedDocuments(type, ids);
  }
}

const KINDS = ['movimento', 'visibilidade', 'luz', 'calor', 'frio'];

async function ambiente(actor, item) {
  const current = actor.getFlag(SCOPE, 'ambiente');

  if(current?.item === item.id) {
    await actor.unsetFlag(SCOPE, 'ambiente');
    await clearMark(actor, 'ambiente');

    return say(actor, item.name, [t('Desligado')]);
  }

  const token = tokenOf(actor);

  if(!token) return ui.notifications.warn(t('SemToken'));

  const data = await ask(item.name, row(t('Tipo'), `<select name="kind">${options(KINDS.map(k => [k, t(`Ambiente_${k}`)]))}</select>`)
    +row(t('Intensidade'), `<select name="level">${options([[1, 1], [2, 2]])}</select>`));

  if(!data) return;

  // 1 graduação = 8 metros; cada uma a mais sobe na tabela de distância
  const radius = metres(Math.max(0, rankOf(item)-1));
  const level = Number(data.level);

  await actor.setFlag(SCOPE, 'ambiente', {item:item.id, scene:canvas.scene.id, kind:data.kind, level:level, radius:radius, selective:has(item, 'seletivo')});
  await mark(circle(token, radius), actor, 'explosao', 'ambiente');
  await say(actor, item.name, [t(`Ambiente_${data.kind}`), t(`Ambiente_${data.kind}${level}`), t('Raio', {m:radius})]);
}

/* ---------- Movimento, Rapidez, Carga ---------- */

const groundRank = actor => Number(actor.system.vitesse?.list?.base?.rang) || 0;

export const moveRank = (actor, id) => Math.max(0, ...[...actor?.items ?? []]
  .filter(i => i.type === 'pouvoir' && i.getFlag(SCOPE, 'preset') === 'movimento' && i.system.activate)
  .map(i => Number(i.getFlag(SCOPE, 'movimentos')?.[id]) || 0));

async function movimento(actor, item) {
  const chosen = item.getFlag(SCOPE, 'movimentos') ?? {};
  const lines = MOVES.filter(id => Number(chosen[id]) > 0).map(id => {
    const n = Number(chosen[id]);
    let extra = '';

    if(id === 'escalar') extra = ` ${distanceText(groundRank(actor)-(n >= 2 ? 0 : 1))}${n >= 2 ? '' : ` (${t('Vulneravel')})`}`;
    if(id === 'permear') extra = ` ${distanceText(groundRank(actor)-Math.max(0, 3-n))}`;

    return `<b>${t(`Mov_${id}`)} ${n}</b> — ${t(`Mov_${id}Desc`)}${extra}`;
  });

  // Salto: a distância máxima é a graduação do efeito menos 2 (livro, efeito Salto)
  if(item.getFlag(SCOPE, 'deplacement') === 'saut') {
    const distance = rankOf(item)-2;
    const air = distance > 7 ? ` ${t('SaltoAr', {time:timeOf(distance-7)})}` : '';

    lines.unshift(t('SaltoInfo', {rank:rankOf(item), distance:distanceText(distance), speed:Math.min(distance, 7)})+air);
  }

  await say(actor, item.name, lines.length ? lines : [t('SemEscolha')]);
}

async function rapidez(actor, item) {
  const times = t('Tempos').split('|').map((label, i) => [i-5, label]);
  const data = await ask(item.name, row(t('TempoNormal'), `<select name="time">${options(times)}</select>`));

  if(!data) return;

  const result = Number(data.time)-rankOf(item);

  await say(actor, item.name, [t('TempoCom', {normal:timeOf(Number(data.time)), fast:timeOf(result)}), ...(result <= -3 ? [t('AcaoLivre')] : [])]);
}

async function poderCarga(actor, item) {
  const force = Number(actor.system.caracteristique?.force?.total) || 0;
  const total = force+rankOf(item);

  await say(actor, item.name, [t('Carga', {force:force, bonus:rankOf(item), mass:massOf(total)})]);
}

/* ---------- Sentido Remoto ---------- */

// Olho remoto: um token temporário com visão no ponto remoto, que revela o mapa ao redor dele
async function removeEye(actor) {
  const ids = (canvas.scene?.tokens?.contents ?? []).filter(tk => tk.getFlag(SCOPE, 'visaoRemota') === actor.id).map(tk => tk.id);

  if(ids.length) await canvas.scene.deleteEmbeddedDocuments('Token', ids);
}

async function createEye(actor, point) {
  try {
    const proto = actor.prototypeToken.toObject();
    const data = {
      ...proto,
      name:`${actor.name} (${t('VisaoRemota')})`,
      actorId:actor.id,
      ...corner(point, proto.width || 1, proto.height || 1),
      sight:{...(proto.sight ?? {}), enabled:true},
      hidden:false,
      flags:{...(proto.flags ?? {}), [SCOPE]:{visaoRemota:actor.id}},
    };

    await removeEye(actor);
    await canvas.scene.createEmbeddedDocuments('Token', [data]);

    return true;
  } catch(err) {
    console.warn('MM3 | olho remoto', err);
    ui.notifications.warn(t('VisaoRemotaFalhou'));

    return false;
  }
}

async function sentidoRemoto(actor, item) {
  const current = actor.getFlag(SCOPE, 'sentidoRemoto');

  if(current?.item === item.id) {
    if(current.added) await deleteStatus(actor, 'vulnerability');

    await actor.unsetFlag(SCOPE, 'sentidoRemoto');
    await clearMark(actor, 'remoto');
    await removeEye(actor).catch(err => console.warn(err));

    // A câmera volta para o personagem
    const own = tokenOf(actor);

    if(own && canvas.animatePan) canvas.animatePan({x:own.center.x, y:own.center.y, duration:600});

    return say(actor, item.name, [t('Desligado')]);
  }

  const token = tokenOf(actor);

  if(!token) return ui.notifications.warn(t('SemToken'));

  const rank = rankOf(item);
  const point = await pickPoint(token.center, metres(rank)*pxPerMetre());

  if(!point) return;

  const vulnerable = !has(item, 'sentidosSimultaneos') && !hasStatus(actor, 'vulnerability');

  if(vulnerable) await setStatus(actor, 'vulnerability');

  await actor.setFlag(SCOPE, 'sentidoRemoto', {item:item.id, added:vulnerable, x:point.x, y:point.y});
  await mark({kind:'circle', x:point.x, y:point.y, r:2*pxPerMetre()}, actor, 'explosao', 'remoto');

  // Visão remota de verdade (opcional): cria o token com visão no ponto
  const eye = await Dialog.confirm({title:item.name, content:`<p>${t('VisaoRemotaPergunta')}</p>`, defaultYes:false});

  if(eye) await createEye(actor, point);

  const dc = 10+rank;
  const rolls = [];
  const lines = [t('Percebe', {distance:distanceText(rank), dc:dc})];

  // Quem é observado: os alvos marcados ou, sem alvos, quem está perto do ponto remoto (até 3 m)
  const marked = [...game.user.targets].map(tk => tk.actor);
  const near = canvas.tokens.placeables
    .filter(tk => tk.actor && tk.actor !== actor && !tk.document.hidden && Math.hypot(tk.center.x-point.x, tk.center.y-point.y) <= 3*pxPerMetre())
    .map(tk => tk.actor);

  // O que o ponto remoto enxerga (até 10 m) e a câmera vai para lá
  const seen = canvas.tokens.placeables
    .filter(tk => tk.actor && tk.actor !== actor && !tk.document.hidden && Math.hypot(tk.center.x-point.x, tk.center.y-point.y) <= 10*pxPerMetre())
    .map(tk => esc(tk.name));

  if(seen.length) lines.push(t('PontoVe', {names:seen.join(', ')}));
  if(canvas.animatePan) canvas.animatePan({x:point.x, y:point.y, duration:600});
  try { canvas.ping?.(point, {style:'pulse'}); } catch(err) { /* sem sinal no mapa */ }

  lines.push(t('PontoDistancia', {distance:Math.round(Math.hypot(token.center.x-point.x, token.center.y-point.y)/pxPerMetre())}));

  for(const target of (marked.length ? marked : near).filter(a => a?.type === 'personnage')) {
    const roll = await d20(target.system.competence?.perspicacite?.total ?? 0);

    rolls.push(roll);
    lines.push(`${esc(target.name)}: ${roll.total} / ${dc} — ${t(roll.total >= dc ? 'Notou' : 'NaoNotou')}`);
  }

  await say(actor, item.name, lines, rolls.length ? rolls : undefined);
}

/* ---------- Transformação e Controle de Elemento ---------- */

async function transformacao(actor, item) {
  const rank = rankOf(item);
  const max = Math.min(19, rank-6);
  const masses = Array.from({length:max+6}, (_, i) => [max-i, massOf(max-i)]);
  const data = await ask(item.name, row(t('Massa'), `<select name="mass">${options(masses)}</select>`)
    +row(t('Segurado'), '<input type="checkbox" name="held"/>')
    +row(t('Portatil'), '<input type="checkbox" name="small"/>'));

  if(!data) return;

  const lines = [t('Transforma', {mass:massOf(Number(data.mass))})];

  if(!data.held) return say(actor, item.name, [...lines, t('Automatico')]);

  const target = [...game.user.targets][0]?.actor;

  if(!target) return ui.notifications.warn(t('Marque'));

  const dc = 10+rank;
  const roll = await d20((target.system.defense?.esquive?.total ?? 0)+(data.small ? 5 : 0));

  lines.push(t('PrecisaAtaque'), `${esc(target.name)}: ${roll.total} / ${dc} — ${t(roll.total >= dc ? 'Resistiu' : 'Transformado')}`);
  await say(actor, item.name, lines, [roll]);
}

async function controleElemento(actor, item) {
  const rank = rankOf(item);
  const lines = [t('Elemento', {rank:rank, mass:massOf(rank), distance:distanceText(rank)})];
  const target = [...game.user.targets][0]?.actor;

  if(!target || target.type !== 'personnage') return say(actor, item.name, lines);

  const a = await d20(rank);
  const d = await d20(target.system.caracteristique?.force?.total ?? 0);

  lines.push(`${a.total} / ${d.total} (${esc(target.name)}) — ${t(a.total >= d.total ? 'Moveu' : 'Segurou')}`);
  await say(actor, item.name, lines, [a, d]);
}

export const EFFECT_ACTIONS = {teleporte, intangibilidade, criar, ambiente, movimento, rapidez, supervelocidade:rapidez, poderCarga, sentidoRemoto, transformacao, controleElemento};

export function registerPowerEffects() {
  Hooks.once('ready', () => game.socket.on(SOCKET, async data => {
    if(game.users.activeGM?.id !== game.user.id) return;
    if(data.action === 'createObject') await makeObject(data.data);
    else if(data.action === 'dismissObjects') await dismiss(data.data);
  }));

  // A marca do Ambiente acompanha o token
  Hooks.on('updateToken', async (doc, changes, options, userId) => {
    if(userId !== game.user.id || !('x' in changes || 'y' in changes) || doc.parent?.id !== canvas.scene?.id) return;

    const data = doc.actor?.getFlag(SCOPE, 'ambiente');

    if(!data) return;

    const size = canvas.grid?.size ?? canvas.dimensions.size;
    const center = {x:(changes.x ?? doc.x)+doc.width*size/2, y:(changes.y ?? doc.y)+doc.height*size/2};

    await mark(circle({center:center}, data.radius), doc.actor, 'explosao', 'ambiente');
  });
}
