/**
 * Déplacements automatiques : un pouvoir actif ajoute sa propre ligne de vitesse
 * au personnage, retirée quand il est désactivé ou supprimé.
 */
import { speedCalc } from "./common.mjs";
import { modValue } from "./modifiers-list.mjs";

const SCOPE = 'mm3e-automated';

// Rang de vitesse obtenu à partir du rang de l'effet (Livre de base)
const MODES = {
  vitesse:{label:'MM3.DEPLACEMENT.Vitesse', rang:r => r},
  vol:{label:'MM3.DEPLACEMENT.Vol', rang:r => r},
  natation:{label:'MM3.DEPLACEMENT.Natation', rang:r => r-2},
  saut:{label:'MM3.DEPLACEMENT.Saut', rang:r => Math.min(r-2, 7)},
  fouissement:{label:'MM3.DEPLACEMENT.Fouissement', rang:r => r-5},
};

export function listDeplacements() {
  return Object.fromEntries(Object.entries(MODES).map(([id, m]) => [id, game.i18n.localize(m.label)]));
}

export async function syncDeplacement(item, removed=false) {
  const actor = item.parent;

  if(item.type !== 'pouvoir' || actor?.type !== 'personnage') return;

  // La Super-vitesse donne aussi la vitesse terrestre correspondante.
  const id = item.getFlag(SCOPE, 'deplacement') || (item.getFlag(SCOPE, 'preset') === 'supervelocidade' ? 'vitesse' : '');
  const rank = Number(item.system.cout?.rang) || 0;
  const mode = MODES[id];
  const aquatic = id === 'vol' && modValue(item, 'aquatico') !== null;

  await syncLine(item, `pwr${item.id}`, mode, rank, removed);
  await syncLine(item, `pwr${item.id}aq`, aquatic ? MODES.natation : null, rank, removed);
}

async function syncLine(item, key, mode, rank, removed) {
  const actor = item.parent;
  const current = actor.system.vitesse.list[key];

  if(removed || !mode || !item.system.activate) {
    if(!current) return;

    const update = {[`system.vitesse.list.-=${key}`]:null};

    if(current.selected) update['system.vitesse.list.base.selected'] = true;

    await actor.update(update);
    return;
  }

  const rang = mode.rang(rank);
  const label = `${item.name} (${game.i18n.localize(mode.label)})`;

  if(current && current.rang === rang && current.label === label) return;

  const divide = game.settings.get(SCOPE, 'measuresystem') === 'metric' ? 1000 : 5280;

  await actor.update({[`system.vitesse.list.${key}`]:{
    label:label,
    rang:rang,
    // Utilisés seulement quand le calcul automatique des vitesses est désactivé
    round:speedCalc(rang) || 0,
    kmh:(speedCalc(rang+9) || 0)/divide,
    selected:current?.selected ?? false,
    canDel:false,
  }});
}
