/**
 * Veículos e quartéis-generais: custo das características, escolha delas na ficha,
 * modelos prontos e pagamento com os pontos de equipamento do personagem.
 */
import { VEHICLES, HEADQUARTERS, FEATURES, MODE_COST, IMPERVIOUS } from "./vehicle-list.mjs";

const SCOPE = 'mm3e-automated';
const ICONS = 'systems/mm3e-automated/assets/icons';
const t = key => game.i18n.localize(`MM3.${key}`);

export const isObject = actor => actor?.type === 'vehicule' || actor?.type === 'qg';

// CD para acertar: veículos têm Defesa; um prédio não se esquiva.
export const objectDefense = actor => actor.type === 'vehicule' ? 10+Number(actor.system.caracteristique.defense.total) : 10;

export const objectToughness = actor => Number(actor.type === 'vehicule' ? actor.system.caracteristique.robustesse.total : actor.system.robustesse);

const picked = actor => actor?.flags?.[SCOPE]?.particularites ?? {};

export function featureCost(actor) {
  const costs = FEATURES[actor?.type] ?? {};

  return Object.entries(picked(actor)).reduce((sum, [id, count]) => sum+(costs[id] ?? 0)*(Number(count) || 0), 0);
}

export function featureList(actor) {
  return Object.entries(picked(actor))
    .filter(([id, count]) => FEATURES[actor.type]?.[id] && Number(count) > 0)
    .map(([id, count]) => ({
      label:`${t(`PARTIC.${id}.Nom`)}${Number(count) > 1 ? ` x${count}` : ''}`,
      desc:t(`PARTIC.${id}.Desc`),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function chooseFeatures(actor) {
  const current = picked(actor);
  const rows = Object.entries(FEATURES[actor.type])
    .map(([id, cost]) => ({id, cost, name:t(`PARTIC.${id}.Nom`), desc:t(`PARTIC.${id}.Desc`)}))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(f => `<label style="display:flex;gap:6px;align-items:center" data-tooltip="${f.desc}">
      <input type="number" name="${f.id}" value="${Number(current[f.id]) || 0}" min="0" style="width:3em"/>
      <span>${f.name} (${f.cost})</span></label>`)
    .join('');

  new Dialog({
    title:t('BASES.Caracteristicas'),
    content:`<p>${t('BASES.Ajuda')}</p><form style="max-height:60vh;overflow-y:auto">${rows}</form>`,
    buttons:{
      ok:{label:t('SaveEdit'), callback:async html => {
        const chosen = {};

        for(const input of html.find('input')) {
          const count = Math.max(0, Math.floor(Number(input.value) || 0));

          // Zera em vez de omitir: o flag é mesclado com o valor anterior.
          if(count || current[input.name]) chosen[input.name] = count;
        }

        await actor.setFlag(SCOPE, 'particularites', chosen);
      }},
    },
    default:'ok',
  }).render(true);
}

// Botão e lista na ficha do veículo ou do quartel-general
export function featureListeners(html, actor) {
  html.find('a.chooseFeatures').click(() => chooseFeatures(actor));
}

// Arrastar um veículo ou QG para a ficha: vira um equipamento com os pontos pagos.
export async function payBase(character, base) {
  if(character.items.some(i => i.getFlag(SCOPE, 'base') === base.uuid)) return ui.notifications.warn(t('BASES.Repetido'));

  const total = Number(base.system.cout.total) || 0;

  new Dialog({
    title:base.name,
    content:`<p>${game.i18n.format('MM3.BASES.Pagar', {total:total})}</p><input type="number" name="points" value="${total}" min="0"/>`,
    buttons:{
      ok:{label:t('BASES.Adicionar'), callback:async html => {
        const points = Math.max(0, Math.floor(Number(html.find('input').val()) || 0));

        await character.createEmbeddedDocuments('Item', [{
          name:base.name,
          type:'equipement',
          img:base.img,
          system:{description:`<p>@UUID[${base.uuid}]{${base.name}}</p>`, cout:points},
          flags:{[SCOPE]:{base:base.uuid}},
        }]);
      }},
    },
    default:'ok',
  }).render(true);
}

async function getFolder(name, parent=null) {
  return game.folders.find(f => f.type === 'Actor' && f.name === name && (f.folder?.id ?? null) === parent)
    ?? await Folder.create({name:name, type:'Actor', folder:parent});
}

function weaponData(weapon) {
  const area = weapon.area ? ` (${t('BASES.Area')} ${weapon.area})` : '';
  const notes = [];

  if(weapon.multi) notes.push(t('BASES.Multiataque'));
  if(weapon.homing) notes.push(`${t('BASES.Teleguiado')} ${weapon.homing}`);

  const atk = foundry.utils.mergeObject(foundry.utils.deepClone(CONFIG.MM3.StdAtk), {
    _id:foundry.utils.randomID(),
    label:`${t(`ARMAVEICULO.${weapon.id}`)} ${weapon.rank}${area}`,
    type:'combatdistance',
    isDmg:true,
    isAffliction:false,
    attaque:0,
    critique:20,
    effet:weapon.rank,
    multi:!!weapon.multi,
    text:notes.join(', '),
    links:{skill:'', pwr:'', ability:''},
  });

  atk.save.dmg.effet = weapon.rank;

  // Área: sem teste de ataque; a CD da Esquiva é 10 + graduação da Área
  if(weapon.area) {
    atk.area.has = true;
    atk.area.esquive = weapon.area-weapon.rank;
    atk.settings.noatk = true;
  }

  return atk;
}

const SIZES = {intermediaire:[0, 5, 0, 0], grand:[4, 7, -2, 1], enorme:[8, 9, -4, 2], gigantesque:[12, 11, -6, 3], colossal:[16, 13, -8, 4], titanesque:[20, 15, -10, 5]};

export const vehicleSize = taille => {
  const [force, robustesse, defense, cout] = SIZES[taille] ?? SIZES.intermediaire;

  return {force, robustesse, defense, cout};
};

export function vehicleData(entry) {
  const size = vehicleSize(entry.taille);
  const ranks = {force:entry.str-size.force, robustesse:entry.tough-size.robustesse, defense:entry.def-10-size.defense};
  const speedCost = entry.spd*MODE_COST[entry.mode];
  const computed = size.cout+ranks.force+ranks.robustesse+ranks.defense+speedCost;
  const attaque = Object.fromEntries((entry.weapons ?? []).map((weapon, i) => [i+1, weaponData(weapon)]));

  return {
    taille:entry.taille,
    description:`<p>${t(`VEICULO.cat.${entry.cat}`)}</p>`,
    caracteristique:Object.fromEntries(Object.entries(ranks).map(([key, rang]) => [key, {rang:rang}])),
    // Vale o preço impresso: a sobra são armas e extras; poucos saem abaixo da soma (negativo).
    cout:{vitesse:speedCost, divers:entry.cost-computed},
    vitesse:{list:{base:{autotrade:false, label:t(`VEICULO.mode.${entry.mode}`), rang:entry.spd, round:0, kmh:0, selected:true}}},
    attaque:attaque,
  };
}

export function headquartersData(entry) {
  return {taille:entry.taille, robustesse:entry.tough};
}

async function createActor(name, type, folder, system, flags) {
  if(game.actors.some(a => a.folder?.id === folder.id && a.name === name)) return 0;

  await Actor.create({name:name, type:type, img:`${ICONS}/${type}.svg`, folder:folder.id, system:system, flags:{[SCOPE]:flags}});

  return 1;
}

export async function createBases() {
  const root = await getFolder(t('BIBLIOTHEQUE.Dossier'));
  const vehicles = await getFolder(t('VEICULO.Dossier'), root.id);
  const headquarters = await getFolder(t('QGPRONTO.Dossier'), root.id);
  const categories = {};
  let total = 0;

  for(const entry of VEHICLES) {
    categories[entry.cat] ??= await getFolder(t(`VEICULO.cat.${entry.cat}`), vehicles.id);
    total += await createActor(t(`VEICULO.${entry.id}`), 'vehicule', categories[entry.cat], vehicleData(entry), IMPERVIOUS[entry.id] ? {impenetravel:IMPERVIOUS[entry.id]} : {});
  }

  for(const entry of HEADQUARTERS) {
    const system = headquartersData(entry);
    const flags = {particularites:entry.features};
    const sizeCost = {intermediaire:1, grand:2, enorme:3, gigantesque:4, colossal:5, titanesque:6}[entry.taille];
    const computed = sizeCost+Math.ceil((entry.tough-6)/2)+featureCost({type:'qg', flags:{[SCOPE]:flags}});

    system.cout = {divers:entry.cost-computed};
    total += await createActor(t(`QGPRONTO.${entry.id}`), 'qg', headquarters, system, flags);
  }

  return total;
}
