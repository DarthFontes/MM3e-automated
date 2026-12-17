/**
 * Attaques automatiques : un pouvoir peut créer sur son personnage une attaque
 * liée, avec une compétence de combat (rang 0) qui porte le même nom.
 */
import { attackData, getConfig, exclusives } from "./afflictions.mjs";
import { modsOf, modOfEntry, modValue } from "./modifiers-list.mjs";

const SCOPE = 'mm3e-automated';

const MODELES = {
  'degats-contact':{type:'combatcontact', isDmg:true, isAffliction:false, label:'MM3.ATKAUTO.DegatsContact'},
  'degats-distance':{type:'combatdistance', isDmg:true, isAffliction:false, label:'MM3.ATKAUTO.DegatsDistance'},
  'affliction-contact':{type:'combatcontact', isDmg:false, isAffliction:true, label:'MM3.ATKAUTO.AfflictionContact'},
  'affliction-distance':{type:'combatdistance', isDmg:false, isAffliction:true, label:'MM3.ATKAUTO.AfflictionDistance'},
  'enfaiblir-contact':{type:'combatcontact', isDmg:false, isAffliction:true, weaken:true, label:'MM3.ATKAUTO.EnfaiblirContact'},
  'enfaiblir-distance':{type:'combatdistance', isDmg:false, isAffliction:true, weaken:true, label:'MM3.ATKAUTO.EnfaiblirDistance'},
  'armadilha':{type:'combatdistance', isDmg:false, isAffliction:true, label:'MM3.POWER.armadilha.Nom', fixed:{save:'esquive', degres:[['slow', 'vulnerability'], ['defenseless', 'stuck'], ['defenseless', 'stuck']], noRecover:true}},
  'sono':{type:'combatdistance', isDmg:false, isAffliction:true, label:'MM3.POWER.sono.Nom', fixed:{save:'vigueur', degres:[['tired'], ['exhausted'], ['sleep']]}},
  'sufocamento':{type:'combatdistance', isDmg:false, isAffliction:true, label:'MM3.POWER.sufocamento.Nom', fixed:{save:'vigueur', degres:[['dazed'], ['stun'], ['neutralized']]}},
  'controle-mental':{type:'combatdistance', isDmg:false, isAffliction:true, label:'MM3.POWER.controleMental.Nom', fixed:{save:'volonte', degres:[['dazed'], ['stun'], ['controlled']]}, noatk:true},
  'pasmar':{type:'combatdistance', isDmg:false, isAffliction:true, label:'MM3.POWER.pasmar.Nom', fixed:{degres:[['decreased'], ['disabled'], ['insensitive']]}},
  'golpe':{type:'combatcontact', isDmg:true, isAffliction:false, label:'MM3.POWER.golpe.Nom', ability:'force'},
  'rajada-mental':{type:'combatdistance', isDmg:true, isAffliction:false, label:'MM3.POWER.rajadaMental.Nom', resist:'volonte', noatk:true},
  'aura':{type:'combatcontact', isDmg:true, isAffliction:false, label:'MM3.POWER.aura.Nom', noatk:true},
  'controle-energia':{type:'combatdistance', isDmg:true, isAffliction:false, label:'MM3.POWER.controleEnergia.Nom'},
  'magia':{type:'combatdistance', isDmg:true, isAffliction:false, label:'MM3.POWER.magia.Nom'},
};

// Distância Aumentada leva um ataque de perto à distância; Alcance Reduzido faz o contrário.
export function modeleOf(item) {
  const key = item.getFlag(SCOPE, 'attaque') ?? '';
  const mods = modsOf(item).map(m => m.id);

  // Mover Objeto com o extra Dano ataca à distância
  if(!key && modValue(item, 'danoso') !== null) return 'degats-distance';

  if(key.endsWith('-contact') && mods.includes('distanciaAumentada')) return key.replace(/-contact$/, '-distance');
  if(key.endsWith('-distance') && mods.includes('alcanceReduzido')) return key.replace(/-distance$/, '-contact');

  return key;
}

export function getOptions(item) {
  const options = item.getFlag(SCOPE, 'attaqueOptions') ?? {};

  // O extra Área liga a área do ataque; o custo dele define o tamanho.
  const areaMod = Object.values(item.system?.extras ?? {}).find(m => modOfEntry(m)?.id === 'area');

  return {
    area:options.area === 'oui' || areaMod ? 'oui' : 'non',
    forma:String(options.forma ?? 'explosao'),
    defesa:String(options.defesa ?? 'esquive'),
    areaValue:Math.max(1, Number(areaMod?.data?.cout?.value) || 1),
    modatk:Number(options.modatk) || 0,
    descripteur:String(options.descripteur ?? ''),
  };
}

export function getWeaken(item) {
  return foundry.utils.mergeObject({trait:'caracteristique.force', save:'vigueur'}, item.getFlag(SCOPE, 'enfaiblir') ?? {}, {inplace:false});
}

// Résistance et effets en cas d'échec, selon le modèle
function saveData(item, modele) {
  // Modèles dont les états sont fixés par le livre
  if(modele.fixed) {
    const degres = modele.fixed.degres;

    return {
      save:modele.fixed.save ?? getConfig(item).save,
      weaken:'',
      repeat:[...degres, degres[degres.length-1]].map(status => ({value:0, status:[...status]})),
    };
  }

  if(!modele.weaken) return {...attackData(item), weaken:''};

  const config = getWeaken(item);

  return {save:config.save, weaken:config.trait, repeat:[0, 1, 2, 3].map(() => ({value:0, status:[]}))};
}

// Dados da resistência já com os extras: Resistência por Esquiva troca só o primeiro teste
function afflictionData(item, modele) {
  const data = saveData(item, modele);
  const exc = exclusives(item);

  if(exc.esquiva && data.save !== 'esquive') {
    exc.recuperar = data.save;
    data.save = 'esquive';
  }

  return {...data, exc:exc};
}

// Les créations sont mises à la file pour ne pas écraser les mêmes clés.
let queue = Promise.resolve();

export function listAttaques() {
  return Object.fromEntries(Object.entries(MODELES).map(([id, m]) => [id, game.i18n.localize(m.label)]));
}

const nextKey = obj => Math.max(0, ...Object.keys(obj ?? {}).map(k => Number(k) || 0))+1;

// Supprime l'attaque créée par ce pouvoir, et sa compétence si aucun rang n'y a été mis.
function removeUpdate(actor, itemId) {
  const update = {};

  for(const [key, atk] of Object.entries(actor.system.attaque ?? {})) {
    if(atk.auto !== itemId) continue;

    update[`system.attaque.-=${key}`] = null;

    for(const type of ['combatcontact', 'combatdistance']) {
      for(const [sKey, skill] of Object.entries(actor.system.competence[type].list)) {
        if(skill.auto === itemId && !skill.rang && !skill.autre) update[`system.competence.${type}.list.-=${sKey}`] = null;
      }
    }
  }

  return update;
}

// Armas do equipamento: o dano fica gravado no ataque, somando Força quando for o caso.
async function buildWeapon(item) {
  const actor = item.actor;
  const weapons = item.getFlag(SCOPE, 'arma') ?? [];

  if(Object.values(actor.system.attaque ?? {}).some(a => a.auto === item.id)) return;

  for(const weapon of weapons) {
    const competence = actor.system.competence[weapon.type];
    const skillId = foundry.utils.randomID();
    const label = weapon.suffix ? `${item.name} ${weapon.suffix}` : item.name;
    const skill = foundry.utils.mergeObject(foundry.utils.deepClone(competence.modele), {_id:skillId, label:label, auto:item.id});
    const affliction = !!weapon.degres;
    const atk = foundry.utils.mergeObject(foundry.utils.deepClone(CONFIG.MM3.StdAtk), {
      _id:foundry.utils.randomID(),
      auto:item.id,
      label:label,
      type:weapon.type,
      isDmg:!affliction,
      isAffliction:affliction,
      critique:weapon.crit ?? 20,
      effet:weapon.rank,
      multi:!!weapon.multi,
      links:{skill:skillId, pwr:'', ability:weapon.ability ?? ''},
    });

    // Com Força, o efeito é a Força mais o dano da arma
    atk.mod.atk = weapon.bonus ?? 0;
    if(weapon.ability) atk.mod.eff = weapon.rank;
    atk.save.dmg.effet = weapon.rank;

    if(affliction) {
      atk.save.affliction.type = weapon.save;
      atk.save.affliction.effet = weapon.rank;
      atk.repeat.affliction = [...weapon.degres, weapon.degres[weapon.degres.length-1]].map(status => ({value:0, status:[...status]}));
      if(weapon.noRecover) atk.noRecover = true;
    }

    // Área: não há teste de ataque
    if(weapon.area) {
      atk.area.has = true;
      atk.settings.noatk = true;
    }

    await actor.update({
      [`system.competence.${weapon.type}.list.${nextKey(competence.list)}`]:skill,
      [`system.attaque.${nextKey(actor.system.attaque)}`]:atk,
    });
  }
}

async function build(item) {
  const actor = item.actor;

  if(!actor || actor.type !== 'personnage') return;
  if(item.type === 'equipement') return buildWeapon(item);

  // Un pouvoir d'effet Variable n'a son attaque que lorsqu'il est allumé.
  const off = item.getFlag(SCOPE, 'variable')?.parent && !item.system.activate;
  const modele = off ? undefined : MODELES[modeleOf(item)];
  const existing = Object.values(actor.system.attaque ?? {}).find(a => a.auto === item.id);

  if(existing && modele && existing.modele === modeleOf(item)) {
    await updateExisting(item, modele);
    return;
  }

  const removal = removeUpdate(actor, item.id);

  if(!foundry.utils.isEmpty(removal)) await actor.update(removal);
  if(!modele) return;

  const competence = actor.system.competence[modele.type];
  const skillId = foundry.utils.randomID();
  const skill = foundry.utils.mergeObject(foundry.utils.deepClone(competence.modele), {_id:skillId, label:item.name, auto:item.id});
  const atk = foundry.utils.mergeObject(foundry.utils.deepClone(CONFIG.MM3.StdAtk), {
    _id:foundry.utils.randomID(),
    auto:item.id,
    modele:modeleOf(item),
    label:item.name,
    type:modele.type,
    isDmg:modele.isDmg,
    isAffliction:modele.isAffliction,
    links:{skill:skillId, pwr:item.id, ability:modele.ability ?? ''},
  });

  const options = getOptions(item);

  atk.area.has = options.area === 'oui';
  atk.mod.atk = options.modatk;
  atk.descripteur = options.descripteur;
  if(modele.noatk) atk.settings.noatk = true;
  if(modele.resist) atk.save.dmg.type = modele.resist;
  if(modele.fixed?.noRecover) atk.noRecover = true;

  if(modele.isAffliction) {
    const data = afflictionData(item, modele);

    atk.save.affliction.type = data.save;
    atk.repeat.affliction = data.repeat;
    atk.weaken = data.weaken;
    atk.exc = data.exc;
  }

  await actor.update({
    [`system.competence.${modele.type}.list.${nextKey(competence.list)}`]:skill,
    [`system.attaque.${nextKey(actor.system.attaque)}`]:atk,
  });
}

// Reporte sur l'attaque les choix faits sur le pouvoir.
async function updateExisting(item, modele) {
  const key = Object.entries(item.actor.system.attaque ?? {}).find(([k, atk]) => atk.auto === item.id)?.[0];

  if(key === undefined) return;

  const options = getOptions(item);
  const update = {
    [`system.attaque.${key}.area.has`]:options.area === 'oui',
    [`system.attaque.${key}.mod.atk`]:options.modatk,
    [`system.attaque.${key}.descripteur`]:options.descripteur,
  };

  if(modele.isAffliction) {
    const data = afflictionData(item, modele);

    update[`system.attaque.${key}.exc`] = data.exc;
    update[`system.attaque.${key}.weaken`] = data.weaken;
    update[`system.attaque.${key}.save.affliction.type`] = data.save;
    update[`system.attaque.${key}.repeat.affliction`] = data.repeat;
  }

  await item.actor.update(update);
}

const hasAttack = item => item.type === 'pouvoir' || (item.type === 'equipement' && !!item.getFlag(SCOPE, 'arma'));

export function syncAttaque(item) {
  if(!hasAttack(item)) return queue;

  queue = queue.then(() => build(item)).catch(err => console.error(err));

  return queue;
}

export function removeAttaque(item) {
  const actor = item.parent;

  if(!hasAttack(item) || actor?.type !== 'personnage') return queue;

  queue = queue.then(async () => {
    const update = removeUpdate(actor, item.id);

    if(!foundry.utils.isEmpty(update)) await actor.update(update);
  }).catch(err => console.error(err));

  return queue;
}
