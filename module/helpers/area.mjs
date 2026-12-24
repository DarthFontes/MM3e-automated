/**
 * Efeitos de Área (Livro Básico, extra Área): forma, defesa usada para reduzir o efeito
 * e posicionamento no grid antes de rolar.
 *
 * Tamanhos pela graduação de distância da forma; cada +1 no custo por graduação da
 * Área (acima de +1) sobe a graduação de distância em 1.
 */
import { modOfEntry } from "./modifiers-list.mjs";
import { extrasOf, chooseSelective } from "./attack-extras.mjs";
import { attackRange } from "./alcance.mjs";

const SCOPE = 'mm3e-automated';

// kind : circle (esfera/cilindro), cone, line ou none (alvos escolhidos à mão)
export const FORMAS = {
  explosao:{kind:'circle', rank:0},
  cilindro:{kind:'circle', rank:0},
  nuvem:{kind:'circle', rank:-1},
  cone:{kind:'cone', rank:1},
  linha:{kind:'line', rank:0},
  moldavel:{kind:'none'},
  percepcao:{kind:'none'},
};

export const AREA_DEFESAS = ['esquive', 'vigueur', 'robustesse', 'volonte', 'nenhuma'];

// Graduação de distância -> metros (tabela de medidas do livro)
const METRES = {'-1':4, 0:8, 1:15, 2:30, 3:60, 4:120, 5:250, 6:500, 7:1000, 8:2000, 9:4000, 10:8000};
export const metres = rank => METRES[rank] ?? 8*Math.pow(2, rank);

// Largura da Linha e abertura do Cone (comprimento = largura na ponta)
const LINE_WIDTH = 1.5;
const CONE_ANGLE = 2*Math.atan(0.5)*180/Math.PI;

// Alcance longo de um efeito à distância: graduação x 30 metros (limite da origem da área)
export const maxRange = rank => Math.max(0, Number(rank) || 0)*30;

const loc = key => game.i18n.localize(`MM3.AREA.${key}`);

export function listFormas() {
  return Object.fromEntries(Object.keys(FORMAS).map(id => [id, loc(id)]));
}

export function listAreaDefesas() {
  return Object.fromEntries(AREA_DEFESAS.map(id => [id, id === 'nenhuma' ? loc('Nenhuma') : game.i18n.localize(CONFIG.MM3.defenses[id])]));
}

// Custo por graduação do extra Área do poder (1 quando não há o extra)
function areaValue(item) {
  for(const mod of Object.values(item?.system?.extras ?? {})) {
    if(modOfEntry(mod)?.id === 'area') return Math.max(1, Number(mod.data?.cout?.value) || 1);
  }

  return 1;
}

// Tamanho em metros: {size, width}
export function areaSize(forma, value=1) {
  const def = FORMAS[forma] ?? FORMAS.explosao;

  if(def.kind === 'none') return null;

  return {size:metres(def.rank+Math.max(0, value-1)), width:LINE_WIDTH};
}

// Moldável: 1 m³ (1.000 litros) e dobra a cada +1 no custo por graduação; uma casa de 1,5 m tem 3,375 m³
export const moldableVolume = (value=1) => 2**Math.max(0, Math.max(1, Number(value) || 1)-1);
export const moldableCells = value => Math.max(1, Math.floor(moldableVolume(value)/3.375));

export function areaText(forma, value=1) {
  const size = areaSize(forma, value);

  if(!size) return loc(`${forma}Desc`);

  const kind = FORMAS[forma].kind;

  return game.i18n.format(`MM3.AREA.${kind === 'circle' ? 'Raio' : 'Comprimento'}`, {m:size.size});
}

/**
 * Forma e defesa escolhidas para um ataque: pelo poder ligado ao ataque ou, num
 * ataque sem poder, explosão resistida por Esquiva.
 */
export function areaSettings(actor, atk) {
  const item = atk?.links?.pwr ? actor?.items?.get(atk.links.pwr) : null;
  const options = item?.getFlag(SCOPE, 'attaqueOptions') ?? {};
  const forma = FORMAS[options.forma] ? options.forma : 'explosao';
  const defesa = AREA_DEFESAS.includes(options.defesa) ? options.defesa : 'esquive';

  return {
    forma:forma,
    defesa:defesa,
    value:areaValue(item),
    close:item?.system?.portee === 'contact',
    rank:Number(item?.system?.cout?.rang) || 0,
  };
}

/* ---------- Grid ---------- */

// Pixels por metro, conforme a unidade da cena
export function pxPerMetre() {
  const dims = canvas.dimensions;
  const perUnit = dims.distancePixels ?? (dims.size/dims.distance);
  const units = String(canvas.scene?.grid?.units ?? canvas.scene?.gridUnits ?? 'm').toLowerCase();

  return /ft|feet|pés|pes/.test(units) ? perUnit*3.2808 : perUnit;
}

const centerOf = token => token?.center ?? {x:token.x+token.w/2, y:token.y+token.h/2};

function snap(point) {
  try {
    const modes = CONST.GRID_SNAPPING_MODES;

    if(canvas.grid?.getSnappedPoint && modes) return canvas.grid.getSnappedPoint(point, {mode:modes.CENTER | modes.VERTEX});
  } catch(err) { /* grade sem encaixe */ }

  return point;
}

// Forma em pixels: {kind, x, y, r} ou {kind, points, origin, angle, length}
function buildShape(kind, origin, toward, metresSize) {
  const ppm = pxPerMetre();
  const length = metresSize.size*ppm;

  if(kind === 'circle') return {kind:kind, x:origin.x, y:origin.y, r:length};

  const angle = Math.atan2(toward.y-origin.y, toward.x-origin.x);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const half = kind === 'cone' ? length/2 : metresSize.width*ppm/2;
  const end = {x:origin.x+dx*length, y:origin.y+dy*length};
  const points = kind === 'cone'
    ? [origin.x, origin.y, end.x-dy*half, end.y+dx*half, end.x+dy*half, end.y-dx*half]
    : [origin.x-dy*half, origin.y+dx*half, end.x-dy*half, end.y+dx*half, end.x+dy*half, end.y-dx*half, origin.x+dy*half, origin.y-dx*half];

  return {kind:kind, points:points, origin:origin, angle:angle*180/Math.PI, length:length, width:half*2};
}

function contains(shape, point) {
  if(shape.kind === 'circle') return Math.hypot(point.x-shape.x, point.y-shape.y) <= shape.r+1;

  return new PIXI.Polygon(shape.points).contains(point.x, point.y);
}

// Um token está na área quando o centro de alguma das casas que ocupa está dentro dela.
function tokenInside(shape, token) {
  const size = canvas.grid?.size ?? canvas.dimensions.size;
  const w = Math.max(1, Math.round(Number(token.document.width) || 1));
  const h = Math.max(1, Math.round(Number(token.document.height) || 1));

  if(contains(shape, centerOf(token))) return true;

  for(let i = 0; i < w; i++) {
    for(let j = 0; j < h; j++) {
      if(contains(shape, {x:token.x+(i+0.5)*size, y:token.y+(j+0.5)*size})) return true;
    }
  }

  return false;
}

function tokensIn(shape, exclude) {
  return canvas.tokens.placeables
    .filter(t => t.actor && t !== exclude && t.document.id !== exclude?.document?.id)
    .filter(t => !t.document.hidden || game.user.isGM)
    .filter(t => tokenInside(shape, t))
    .map(t => t.document.id);
}

function setTargets(ids) {
  for(const token of [...game.user.targets]) token.setTarget(false, {releaseOthers:false, groupSelection:true});

  for(const id of ids) canvas.tokens.get(id)?.setTarget(true, {releaseOthers:false, groupSelection:true});

  game.user.broadcastActivity?.({targets:ids});
}

function draw(graphics, shape, limit=null, invalid=false) {
  const color = invalid ? 0xcc0000 : (Number(game.user.color ?? 0xff6400) || 0xff6400);

  graphics.clear();

  // Alcance máximo da origem da área
  if(limit) {
    graphics.lineStyle(2, 0xffffff, 0.5);
    graphics.drawCircle(limit.center.x, limit.center.y, limit.px);
  }

  graphics.lineStyle(3, color, 0.9);
  graphics.beginFill(color, 0.2);

  if(shape.kind === 'circle') graphics.drawCircle(shape.x, shape.y, shape.r);
  else graphics.drawPolygon(shape.points);

  graphics.endFill();
}

/**
 * Prévia que segue o mouse. Retorna a forma escolhida ou null (botão direito / Esc).
 * anchor : ponto de origem fixo (área Perto, ou o primeiro clique de cone/linha).
 */
function placeShape(kind, metresSize, anchor, limit=null) {
  return new Promise(resolve => {
    const layer = canvas.controls ?? canvas.interface ?? canvas.stage;
    const graphics = layer.addChild(new PIXI.Graphics());
    const stage = canvas.stage;
    let origin = kind === 'circle' ? null : anchor;
    let last = canvas.mousePosition ?? {x:0, y:0};

    const inRange = point => !limit || Math.hypot(point.x-limit.center.x, point.y-limit.center.y) <= limit.px+1;
    const invalid = () => !inRange(kind === 'circle' || !origin ? snap(last) : origin);

    const current = () => {
      if(kind === 'circle') return buildShape(kind, snap(last), null, metresSize);

      const from = origin ?? snap(last);
      const to = origin ? last : {x:from.x+1, y:from.y};

      return buildShape(kind, from, to, metresSize);
    };

    const finish = shape => {
      stage.off('pointermove', move);
      stage.off('pointerdown', down);
      document.removeEventListener('keydown', key, true);
      graphics.destroy();
      resolve(shape);
    };

    const move = ev => {
      last = ev?.getLocalPosition ? ev.getLocalPosition(stage) : (canvas.mousePosition ?? last);
      draw(graphics, current(), limit, invalid());
    };

    const down = ev => {
      if(ev.button === 2) return finish(null);
      if(ev.button !== 0) return;

      ev.stopPropagation?.();
      last = ev?.getLocalPosition ? ev.getLocalPosition(stage) : (canvas.mousePosition ?? last);

      // A origem da área precisa estar dentro do alcance do efeito.
      if((kind === 'circle' || !origin) && !inRange(snap(last))) {
        ui.notifications.warn(game.i18n.format('MM3.AREA.ForaDeAlcance', {m:Math.round(limit.metres)}));
        return;
      }

      // Cone e linha à distância: primeiro clique é a origem, o segundo a direção.
      if(kind !== 'circle' && !origin) {
        origin = snap(last);
        ui.notifications.info(loc('Direcao'));
        return;
      }

      finish(current());
    };

    const key = ev => {
      if(ev.key !== 'Escape') return;

      ev.stopPropagation();
      finish(null);
    };

    stage.on('pointermove', move);
    stage.on('pointerdown', down);
    document.addEventListener('keydown', key, true);
    draw(graphics, current(), limit, invalid());
    ui.notifications.info(loc(kind === 'circle' ? 'Posicionar' : (origin ? 'Direcao' : 'Origem')));
  });
}

// Mostra a forma por alguns segundos quando a marcação no mapa não pôde ser criada.
function flash(shape) {
  const layer = canvas.controls ?? canvas.interface ?? canvas.stage;
  const graphics = layer.addChild(new PIXI.Graphics());

  draw(graphics, shape);
  setTimeout(() => graphics.destroy(), 4000);
}

// Marcação no mapa: Região (v14) ou modelo de medida (v13). A anterior do mesmo ator é apagada.
export async function mark(shape, actor, forma, key='area') {
  const scene = canvas.scene;
  const useRegion = (game.release?.generation ?? 13) >= 14 || !CONFIG.MeasuredTemplate;
  const type = useRegion ? 'Region' : 'MeasuredTemplate';
  const collection = useRegion ? scene.regions : scene.templates;
  const flags = {[SCOPE]:{[key]:actor.id}};
  const name = `${actor.name} — ${loc(forma)}`;

  try {
    const old = (collection?.contents ?? []).filter(d => d.getFlag?.(SCOPE, key) === actor.id && d.isOwner).map(d => d.id);

    if(old.length) await scene.deleteEmbeddedDocuments(type, old);
  } catch(err) { console.warn(err); }

  const color = game.user.color?.css ?? String(game.user.color ?? '#ff6400');
  let data;

  if(useRegion) {
    data = {
      name:name,
      color:color,
      shapes:[shape.kind === 'circle' ? {type:'circle', x:shape.x, y:shape.y, radius:shape.r} : {type:'polygon', points:shape.points}],
      visibility:CONST.REGION_VISIBILITY?.ALWAYS ?? 2,
      flags:flags,
    };
  } else {
    const perUnit = canvas.dimensions.distancePixels ?? (canvas.dimensions.size/canvas.dimensions.distance);
    const toUnits = px => px/perUnit;

    data = shape.kind === 'circle'
      ? {t:'circle', x:shape.x, y:shape.y, distance:toUnits(shape.r), fillColor:color, flags:flags}
      : {t:shape.kind === 'cone' ? 'cone' : 'ray', x:shape.origin.x, y:shape.origin.y, direction:shape.angle, distance:toUnits(shape.length), angle:CONE_ANGLE, width:toUnits(shape.width), fillColor:color, flags:flags};
  }

  try {
    await scene.createEmbeddedDocuments(type, [data]);
  } catch(err) {
    console.warn('MM3 | área sem marcação no mapa', err);
    flash(shape);
  }
}

/**
 * Antes de rolar um ataque de área: posiciona a área e escolhe os alvos dentro dela.
 * Retorna {atk, targets} (atk com a forma e a defesa) ou null se o jogador cancelar.
 */
export async function prepareArea(actor, atk, token) {
  const settings = areaSettings(actor, atk);
  const data = foundry.utils.deepClone(atk);

  data.area = {...(data.area ?? {}), forma:settings.forma, defesa:settings.defesa};

  const kind = FORMAS[settings.forma].kind;

  // Moldável e Percepção: os alvos são os marcados à mão.
  if(kind === 'none' || !canvas?.ready || !canvas.scene) {
    let ids = [...game.user.targets].map(t => t.document.id);

    if(settings.forma === 'moldavel' && canvas?.ready) {
      ui.notifications.info(game.i18n.format('MM3.AREA.MoldavelInfo', {m3:moldableVolume(settings.value), cells:moldableCells(settings.value)}));

      // Moldável à distância: os alvos marcados precisam estar dentro do alcance do efeito
      const kept = [];

      for(const id of ids) {
        if(await attackRange(actor, data, canvas.scene.tokens.get(id), false)) kept.push(id);
      }

      ids = kept;
    }

    return {atk:data, targets:ids};
  }

  const size = areaSize(settings.forma, settings.value);
  const own = token ?? canvas.tokens.placeables.find(t => t.actor?.id === actor.id) ?? null;
  const anchor = settings.close && own ? centerOf(own) : null;
  let shape;

  // Explosão Perto: centrada no usuário, sem escolha.
  if(kind === 'circle' && anchor) shape = buildShape(kind, anchor, null, size);
  else {
    // Área à distância: a origem fica a no máximo graduação x 30 m do usuário.
    const metresMax = maxRange(settings.rank);
    const limit = !anchor && own && metresMax ? {center:centerOf(own), px:metresMax*pxPerMetre(), metres:metresMax} : null;

    shape = await placeShape(kind, size, kind === 'circle' ? null : anchor, limit);
  }

  if(!shape) return null;

  // A área Perto (e o cone/linha que sai do usuário) não afeta o próprio usuário.
  const exclude = anchor ? own : null;
  let targets = tokensIn(shape, exclude);

  if(extrasOf(actor, atk).selective) {
    targets = await chooseSelective(targets, own);

    if(!targets) return null;
  }

  setTargets(targets);
  await mark(shape, actor, settings.forma);

  return {atk:data, targets:targets};
}
