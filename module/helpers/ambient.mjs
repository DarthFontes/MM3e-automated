/**
 * Efeito Ambiente ligado: o que vale para quem está dentro da área.
 * A área acompanha o token de quem usa o efeito (flag "ambiente" no personagem).
 */
import { pxPerMetre } from "./area.mjs";

const SCOPE = 'mm3e-automated';

const center = doc => {
  const size = canvas.grid?.size ?? canvas.dimensions.size;

  return {x:doc.x+(Number(doc.width) || 1)*size/2, y:doc.y+(Number(doc.height) || 1)*size/2};
};

// Ambientes a que o personagem se adaptou (efeito Movimento, Adaptação ao Ambiente): um por graduação
export function adaptedKinds(actor) {
  const kinds = new Set();

  for(const item of actor?.items ?? []) {
    if(item.type !== 'pouvoir' || item.getFlag?.(SCOPE, 'preset') !== 'movimento' || !item.system?.activate) continue;

    const rank = Number(item.getFlag(SCOPE, 'movimentos')?.adaptacao) || 0;
    const chosen = item.getFlag(SCOPE, 'adaptacao') ?? {};

    ['movimento', 'visibilidade'].filter(kind => chosen[kind]).slice(0, rank).forEach(kind => kinds.add(kind));
  }

  return kinds;
}

/**
 * Soma dos ambientes que alcançam o personagem.
 *  slow: graduações de velocidade a menos; perception: penalidade; light: 1 ou 2.
 */
export function ambientFor(actor) {
  const result = {slow:0, perception:0, light:0};
  const tokens = globalThis.canvas?.scene?.tokens;

  if(!tokens || !actor) return result;

  const own = [...tokens].find(tk => tk.actor?.id === actor.id);

  if(!own) return result;

  const point = center(own);
  const adapted = adaptedKinds(actor);

  for(const source of tokens) {
    const data = source.actor?.flags?.[SCOPE]?.ambiente;

    if(!data || data.scene !== canvas.scene.id) continue;

    const from = center(source);

    if(Math.hypot(point.x-from.x, point.y-from.y) > data.radius*pxPerMetre()+1) continue;

    // A luz ajuda a todos; o resto não atinge quem criou (nem os aliados, se Seletivo).
    if(data.kind === 'luz') result.light = Math.max(result.light, data.level);
    if(source.actor.id === actor.id || (data.selective && source.disposition === own.disposition)) continue;

    if(data.kind === 'movimento' && !adapted.has('movimento')) result.slow = Math.max(result.slow, data.level);
    if(data.kind === 'visibilidade' && !adapted.has('visibilidade')) result.perception = Math.min(result.perception, data.level >= 2 ? -5 : -2);
  }

  return result;
}
