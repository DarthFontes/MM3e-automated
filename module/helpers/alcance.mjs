/**
 * Alcance de ataques à distância (Livro Básico): curto = graduação x 7,5 m sem penalidade,
 * médio = graduação x 15 m com -2, longo = graduação x 30 m com -5. Além disso, fora de alcance.
 */
import { pxPerMetre } from "./area.mjs";
import { tokenMetres } from "./talents-combat.mjs";
import { rangeBand } from "./alcance-regra.mjs";

const t = (key, data) => data ? game.i18n.format(`MM3.ALCANCE.${key}`, data) : game.i18n.localize(`MM3.ALCANCE.${key}`);

export { rangeBand };

// Distância em metros entre as bordas dos tokens do atacante e do alvo (null se não der para medir)
function metresBetween(actor, targetDoc) {
  if(!canvas?.ready || !targetDoc) return null;

  const from = canvas.tokens.controlled.find(tk => tk.actor === actor)?.document ?? canvas.scene.tokens.find(tk => tk.actor === actor);

  if(!from || from === targetDoc) return null;

  return tokenMetres(from, targetDoc, canvas.grid.size, pxPerMetre());
}

/**
 * Penalidade de alcance de um ataque à distância contra um alvo.
 * Retorna {mod, note} ou null se o ataque não pode ser feito (fora de alcance e não confirmado).
 */
export async function attackRange(actor, atk, targetDoc, roll=true) {
  const none = {mod:0, note:''};

  if(atk?.type !== 'combatdistance' || !atk?.links?.pwr) return none;

  const rank = Number(actor?.items?.get(atk.links.pwr)?.system?.cout?.rang) || 0;
  const metres = metresBetween(actor, targetDoc);

  if(!rank || metres === null) return none;

  const result = rangeBand(rank, metres);

  if(result.out) {
    const name = foundry.utils.escapeHTML(targetDoc?.name ?? '');
    const msg = t('Fora', {name:name, m:Math.round(metres), max:result.max});

    if(!game.user.isGM) {
      ui.notifications.warn(msg.replace(/<[^>]+>/g, ''));
      return null;
    }

    const ok = await Dialog.confirm({title:t('Titre'), content:`<p>${msg}</p><p>${t(roll ? 'GMContinuar' : 'GMContinuarSem')}</p>`, defaultYes:false});

    if(ok !== true) return null;

    return roll ? {mod:-5, note:` (${t('Longo')} -5)`} : none;
  }

  // Sem teste de ataque não há penalidade, só o limite do alcance longo
  if(!result.mod || !roll) return none;

  return {mod:result.mod, note:` (${t(result.band === 'medio' ? 'Medio' : 'Longo')} ${result.mod})`};
}
