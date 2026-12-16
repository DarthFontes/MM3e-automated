/**
 * Bonus automatiques : chaque préréglage écrit dans l'effet "e0" de l'objet
 * le même type de modificateur "par rang" que l'on peut configurer à la main.
 */
import { ADVANTAGES } from "./advantages-list.mjs";
import { POWERS } from "./powers-list.mjs";
import { modValue } from "./modifiers-list.mjs";

const SCOPE = 'mm3e-automated';

const FIXED = {
  campoForca:{type:'pouvoir', path:'system.defense.robustesse', value:1, label:'MM3.POWER.campoForca.Nom'},
  supervelocidade:{type:'pouvoir', path:'system.initiative', value:4, label:'MM3.POWER.supervelocidade.Nom'},
  protection:{type:'pouvoir', path:'system.defense.robustesse', value:1, label:'MM3.PRESET.Protection'},
  initiative:{type:'talent', path:'system.initiative', value:4, label:'MM3.PRESET.Initiative'},
  roulade:{type:'talent', path:'system.defense.robustesse', value:1, label:'MM3.PRESET.Roulade'},
  attaquecontact:{type:'talent', path:'system.competence.combatcontact', value:1, label:'MM3.PRESET.AttaqueContact'},
  attaquedistance:{type:'talent', path:'system.competence.combatdistance', value:1, label:'MM3.PRESET.AttaqueDistance'},
};

// Effets qui modifient plusieurs traits (Livre de base). r = rang de l'effet
const marque = (label, type='talent') => ({type:type, label:`MM3.PRESET.${label}`, mods:() => ({})});
const manoeuvre = (label, mods) => ({type:'talent', label:`MM3.PRESET.${label}`, mods:() => mods});

const COMPOSES = {
  // Limite des manœuvres portée de 2 à 5
  acurado:manoeuvre('Acurado', {'system.strategie.limite.attaqueprecision.atk':3, 'system.strategie.limite.attaqueprecision.eff':-3}),
  poderoso:manoeuvre('Poderoso', {'system.strategie.limite.attaquepuissance.atk':-3, 'system.strategie.limite.attaquepuissance.eff':3}),
  defensivo:manoeuvre('Defensivo', {'system.strategie.limite.attaquedefensive.atk':-3, 'system.strategie.limite.attaquedefensive.def':3}),
  imprudente:manoeuvre('Imprudente', {'system.strategie.limite.attaqueoutrance.atk':3, 'system.strategie.limite.attaqueoutrance.def':-3}),
  critique:marque('Critique'),
  defesaAprimorada:marque('DefesaAprimorada'),
  assustar:marque('Assustar'),
  zombar:marque('Zombar'),
  tontearDuperie:marque('TontearDuperie'),
  tontearIntimidation:marque('TontearIntimidation'),
  agarrarAprimorado:marque('AgarrarAprimorado'),
  agarrarPreciso:marque('AgarrarPreciso'),
  guerison:marque('Guerison', 'pouvoir'),
  regeneration:marque('Regeneration', 'pouvoir'),
  immunite:marque('Immunite', 'pouvoir'),
  variavel:marque('Variavel', 'pouvoir'),
  croissance:{type:'pouvoir', label:'MM3.PRESET.Croissance', mods:r => ({
    'system.caracteristique.force':r,
    'system.caracteristique.endurance':r,
    'system.competence.intimidation':Math.floor(r/2),
    'system.competence.discretion':-r,
    'system.defense.esquive':-Math.ceil(r/2),
    'system.defense.parade':-Math.ceil(r/2),
  })},
  ...Object.fromEntries(ADVANTAGES.map(id => [id, {type:'talent', label:`MM3.VANTAGE.${id}.Nom`, mods:() => ({})}])),
  ...Object.fromEntries(POWERS.map(id => [id, {type:'pouvoir', label:`MM3.POWER.${id}.Nom`, mods:() => ({})}])),
  retrecissement:{type:'pouvoir', label:'MM3.PRESET.Retrecissement', mods:r => ({
    'system.caracteristique.force':-Math.floor(r/4),
    'system.competence.intimidation':-Math.floor(r/2),
    'system.competence.discretion':r,
    'system.defense.esquive':Math.floor(r/2),
    'system.defense.parade':Math.floor(r/2),
  })},
};

function composeChanges(item, id) {
  const compose = COMPOSES[id];

  if(!compose || item.type !== compose.type) return [];

  const keeps = id === 'retrecissement' && modValue(item, 'forcaNormal') !== null ? ['system.caracteristique.force', 'system.competence.intimidation'] : [];

  return Object.entries(compose.mods(Number(item.system.cout?.rang) || 0))
    .filter(([path, value]) => value !== 0 && !keeps.includes(path))
    .map(([path, value]) => ({key:`${path}.bonuses`, mode:2, priority:null, value:String(value)}));
}

// Recalcule les valeurs quand le rang du pouvoir change
export async function syncCompose(item) {
  const id = item.getFlag(SCOPE, 'preset') ?? '';

  if(!COMPOSES[id]) return;

  const simple = list => JSON.stringify(list.map(c => [c.key, String(c.value)]));

  if(simple(composeChanges(item, id)) !== simple(item.getFlag(SCOPE, 'compose') ?? [])) await applyPreset(item, id);
}

// Traits proposés pour "Caractéristique augmentée"
export function enhancedPaths() {
  return Object.keys(CONFIG.MM3.listmods).filter(path =>
    path.startsWith('system.caracteristique.') ||
    path.startsWith('system.defense.') ||
    (path.startsWith('system.competence.') && !/(combatcontact|combatdistance|expertise)$/.test(path)));
}

function getPreset(id) {
  if(FIXED[id]) return FIXED[id];

  if(id.startsWith('augmente:')) {
    const path = id.slice('augmente:'.length);

    if(enhancedPaths().includes(path)) return {type:'pouvoir', path:path, value:1};
  }

  return null;
}

export function listPresets(item) {
  const list = {};

  for(const [id, preset] of Object.entries(FIXED)) {
    if(preset.type === item.type) list[id] = game.i18n.localize(preset.label);
  }

  for(const [id, compose] of Object.entries(COMPOSES)) {
    if(compose.type === item.type) list[id] = game.i18n.localize(compose.label);
  }

  if(item.type === 'pouvoir') {
    for(const path of enhancedPaths()) {
      list[`augmente:${path}`] = `${game.i18n.localize('MM3.PRESET.Augmente')} : ${game.i18n.localize(CONFIG.MM3.listmods[path])}`;
    }
  }

  return list;
}

/**
 * Remplace le modificateur du préréglage précédent par le nouveau.
 * Les modificateurs ajoutés à la main sont conservés.
 */
export async function applyPreset(item, id) {
  const previous = getPreset(item.getFlag(SCOPE, 'preset') ?? '');
  const preset = getPreset(id);
  const effect = item.effects.find(e => e.getFlag(SCOPE, 'variante') === 'e0');
  let changes = foundry.utils.deepClone(effect?.changes ?? []);

  if(previous) {
    const index = changes.findIndex(c => c.key === `${previous.path}.ranks.${item.id}` && Number(c.value) === previous.value);

    if(index !== -1) changes.splice(index, 1);
  }

  // Retire les valeurs écrites par un effet composé
  for(const old of item.getFlag(SCOPE, 'compose') ?? []) {
    const index = changes.findIndex(c => c.key === old.key && String(c.value) === String(old.value));

    if(index !== -1) changes.splice(index, 1);
  }

  const composed = composeChanges(item, id);
  const active = !!preset || !!COMPOSES[id];

  changes.push(...composed);

  // Característica Aumentada é somada direto pela ficha do personagem.
  if(preset && !id.startsWith('augmente:')) changes.push({key:`${preset.path}.ranks.${item.id}`, mode:2, priority:null, value:String(preset.value)});

  if(effect) await item.updateEmbeddedDocuments('ActiveEffect', [{_id:effect.id, changes:changes}]);
  else if(active) {
    await item.createEmbeddedDocuments('ActiveEffect', [{
      name:item.name,
      img:item.img,
      changes:changes,
      // Un pouvoir ne donne son bonus que lorsqu'il est activé.
      disabled:item.type === 'pouvoir' ? !item.system.activate : false,
      flags:{[SCOPE]:{variante:'e0'}},
    }]);
  }

  const update = {[`flags.${SCOPE}.preset`]:active ? id : '', [`flags.${SCOPE}.compose`]:composed};

  // A vantagem Equipamento concede os pontos de equipamento da ficha
  if(item.type === 'talent') {
    if(id === 'equipamento') update['system.equipement'] = true;
    else if(item.getFlag(SCOPE, 'preset') === 'equipamento') update['system.equipement'] = false;
  }

  if(item.type === 'pouvoir' && active && !item.system.listEffectsVariantes?.e0) {
    update['system.listEffectsVariantes.e0'] = item.name;
  }

  await item.update(update);
}

/**
 * Les bonus par rang désignent l'objet par son id, qui change quand on le copie
 * (glisser-déposer sur un personnage). On remet le bon id à la création.
 */
export async function relinkRanks(item) {
  for(const effect of item.effects) {
    let changed = false;
    const changes = foundry.utils.deepClone(effect.changes).map(change => {
      const split = change.key.split('.');
      const type = split[split.length-2];

      if((type === 'ranks' || type === 'surchargeranks') && split[split.length-1] !== item.id) {
        split[split.length-1] = item.id;
        change.key = split.join('.');
        changed = true;
      }

      return change;
    });

    if(changed) await item.updateEmbeddedDocuments('ActiveEffect', [{_id:effect.id, changes:changes}]);
  }
}
