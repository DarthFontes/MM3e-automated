/**
 * Bibliothèque : crée dans le monde des pouvoirs et talents déjà configurés.
 */
import { applyPreset } from "./presets.mjs";
import { ADVANTAGES } from "./advantages.mjs";
import { createModifiers } from "./modifiers.mjs";
import { EQUIPMENT } from "./equipment-list.mjs";
import { createBases } from "./bases.mjs";

const SCOPE = 'mm3e-automated';
const ICONS = 'systems/mm3e-automated/assets/icons';

const permanent = {action:'aucune', portee:'personnelle', duree:'permanent'};
const active = {action:'libre', portee:'personnelle', duree:'prolonge'};

// cout = points par rang (Livre de base)
export const POUVOIRS = [
  {id:'Protection', type:'defense', cout:1, params:permanent, preset:'protection'},
  {id:'Augmente', type:'generaux', cout:2, params:active},
  {id:'Degats', type:'attaque', cout:1, params:{action:'simple', portee:'contact', duree:'instantane'}, attaque:'degats-contact'},
  {id:'Rayon', type:'attaque', cout:2, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'degats-distance'},
  {id:'Affliction', type:'attaque', cout:1, params:{action:'simple', portee:'contact', duree:'instantane'}, attaque:'affliction-contact'},
  {id:'Vitesse', type:'mouvement', cout:1, params:active, deplacement:'vitesse'},
  {id:'Vol', type:'mouvement', cout:2, params:active, deplacement:'vol'},
  {id:'Natation', type:'mouvement', cout:1, params:active, deplacement:'natation'},
  {id:'Saut', type:'mouvement', cout:1, params:{action:'libre', portee:'personnelle', duree:'instantane'}, deplacement:'saut'},
  {id:'Fouissement', type:'mouvement', cout:1, params:active, deplacement:'fouissement'},
  {id:'Enfaiblir', type:'attaque', cout:1, params:{action:'simple', portee:'contact', duree:'instantane'}, attaque:'enfaiblir-contact'},
  {id:'Guerison', type:'generaux', cout:2, params:{action:'simple', portee:'contact', duree:'instantane'}, preset:'guerison'},
  {id:'Regeneration', type:'defense', cout:1, params:permanent, preset:'regeneration'},
  {id:'Variavel', type:'generaux', cout:7, params:{action:'simple', portee:'personnelle', duree:'prolonge'}, preset:'variavel'},
  {id:'absorcao', type:'generaux', cout:2, params:active, preset:'absorcao'},
  {id:'alongamento', type:'generaux', cout:1, params:active, preset:'alongamento'},
  {id:'ambiente', type:'generaux', cout:1, params:active, preset:'ambiente'},
  {id:'camuflagem', type:'generaux', cout:2, params:active, preset:'camuflagem'},
  {id:'caracteristica', type:'generaux', cout:1, params:active, preset:'caracteristica'},
  {id:'compreender', type:'generaux', cout:2, params:active, preset:'compreender'},
  {id:'comunicacao', type:'generaux', cout:4, params:active, preset:'comunicacao'},
  {id:'controleSorte', type:'generaux', cout:3, params:active, preset:'controleSorte'},
  {id:'controleElemento', type:'generaux', cout:2, params:active, preset:'controleElemento'},
  {id:'criar', type:'generaux', cout:2, params:active, preset:'criar'},
  {id:'deflexao', type:'generaux', cout:1, params:active, preset:'deflexao'},
  {id:'duplicacao', type:'generaux', cout:3, params:active, preset:'duplicacao'},
  {id:'formaAlternativa', type:'generaux', cout:1, params:active, preset:'formaAlternativa'},
  {id:'ilusao', type:'generaux', cout:2, params:active, preset:'ilusao'},
  {id:'imitar', type:'generaux', cout:8, params:active, preset:'imitar'},
  {id:'imortalidade', type:'generaux', cout:2, params:active, preset:'imortalidade'},
  {id:'intangibilidade', type:'generaux', cout:5, params:active, preset:'intangibilidade'},
  {id:'invisibilidade', type:'generaux', cout:4, params:active, preset:'invisibilidade'},
  {id:'invocar', type:'generaux', cout:2, params:active, preset:'invocar'},
  {id:'leituraMental', type:'generaux', cout:2, params:active, preset:'leituraMental'},
  {id:'membrosExtras', type:'generaux', cout:1, params:active, preset:'membrosExtras'},
  {id:'metamorfo', type:'generaux', cout:5, params:active, preset:'metamorfo'},
  {id:'morfar', type:'generaux', cout:5, params:active, preset:'morfar'},
  {id:'moverObjeto', type:'generaux', cout:2, params:active, preset:'moverObjeto'},
  {id:'movimento', type:'generaux', cout:2, params:active, preset:'movimento'},
  {id:'nulificar', type:'generaux', cout:1, params:active, preset:'nulificar'},
  {id:'poderCarga', type:'generaux', cout:1, params:active, preset:'poderCarga'},
  {id:'rapidez', type:'generaux', cout:1, params:active, preset:'rapidez'},
  {id:'sentidos', type:'generaux', cout:1, params:permanent, preset:'sentidos'},
  {id:'sentidoRemoto', type:'generaux', cout:1, params:active, preset:'sentidoRemoto'},
  {id:'teleporte', type:'generaux', cout:2, params:active, preset:'teleporte'},
  {id:'transformacao', type:'generaux', cout:2, params:active, preset:'transformacao'},
  {id:'campoForca', type:'generaux', cout:1, params:active, preset:'campoForca'},
  {id:'supervelocidade', type:'generaux', cout:3, params:active, preset:'supervelocidade'},
  {id:'armadilha', type:'attaque', cout:3, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'armadilha'},
  {id:'sono', type:'attaque', cout:2, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'sono'},
  {id:'sufocamento', type:'attaque', cout:4, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'sufocamento'},
  {id:'controleMental', type:'attaque', cout:4, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'controle-mental'},
  {id:'pasmar', type:'attaque', cout:2, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'pasmar'},
  {id:'golpe', type:'attaque', cout:1, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'golpe'},
  {id:'rajadaMental', type:'attaque', cout:4, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'rajada-mental'},
  {id:'aura', type:'attaque', cout:4, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'aura'},
  {id:'controleEnergia', type:'attaque', cout:2, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'controle-energia'},
  {id:'magia', type:'attaque', cout:2, params:{action:'simple', portee:'distance', duree:'instantane'}, attaque:'magia'},
  {id:'Immunite', type:'defense', cout:1, params:permanent, preset:'immunite'},
  {id:'Croissance', type:'generaux', cout:2, params:active, preset:'croissance'},
  {id:'Retrecissement', type:'generaux', cout:2, params:active, preset:'retrecissement'},
];

export const TALENTS = [
  {id:'Initiative', preset:'initiative'},
  {id:'Roulade', preset:'roulade'},
  {id:'AttaqueContact', preset:'attaquecontact'},
  {id:'AttaqueDistance', preset:'attaquedistance'},
  {id:'Acurado', preset:'acurado'},
  {id:'Poderoso', preset:'poderoso'},
  {id:'Defensivo', preset:'defensivo'},
  {id:'Imprudente', preset:'imprudente'},
  {id:'Critique', preset:'critique'},
  {id:'DefesaAprimorada', preset:'defesaAprimorada'},
  {id:'Assustar', preset:'assustar'},
  {id:'Zombar', preset:'zombar'},
  {id:'TontearDuperie', preset:'tontearDuperie'},
  {id:'TontearIntimidation', preset:'tontearIntimidation'},
  {id:'AgarrarAprimorado', preset:'agarrarAprimorado'},
  {id:'AgarrarPreciso', preset:'agarrarPreciso'},
];

export const effectLabel = id => text(id, 'Nom');
export const effectDesc = id => text(id, 'Desc');

// Les talents de advantages.mjs portent leurs textes avec eux
const text = (id, key) => {
  const root = ADVANTAGES.includes(id) ? 'VANTAGE' : (/^[a-z]/.test(id) ? 'POWER' : 'BIBLIOTHEQUE');

  return game.i18n.localize(`MM3.${root}.${id}.${key}`);
};

async function getFolder(name, parent=null) {
  return game.folders.find(f => f.type === 'Item' && f.name === name && (f.folder?.id ?? null) === parent)
    ?? await Folder.create({name:name, type:'Item', folder:parent});
}

async function createEntry(entry, type, folder) {
  const name = text(entry.id, 'Nom');

  // Un objet déjà présent n'est ni dupliqué ni écrasé.
  if(game.items.some(i => i.folder?.id === folder.id && i.name === name)) return 0;

  const description = `<p>${text(entry.id, 'Desc')}</p>`;
  const flags = {};

  if(entry.attaque) flags.attaque = entry.attaque;
  if(entry.deplacement) flags.deplacement = entry.deplacement;

  const system = type === 'talent' ? {rang:1, description:description} : {
    ...entry.params,
    type:entry.type,
    notes:description,
    activate:entry.params.duree !== 'prolonge',
    cout:{rang:1, parrang:entry.cout},
  };

  const item = await Item.create({
    name:name,
    type:type,
    img:`${ICONS}/${type}.svg`,
    folder:folder.id,
    system:system,
    flags:{[SCOPE]:flags},
  });

  if(entry.preset) await applyPreset(item, entry.preset);

  return 1;
}

async function createEquipment(entry, folder) {
  const name = game.i18n.localize(`MM3.EQUIP.${entry.id}.Nom`);

  if(game.items.some(i => i.folder?.id === folder.id && i.name === name)) return 0;

  const flags = {};

  for(const key of ['arma', 'armadura', 'escudo', 'sentidos']) if(entry[key]) flags[key] = entry[key];

  await Item.create({
    name:name,
    type:'equipement',
    img:`${ICONS}/equipement.svg`,
    folder:folder.id,
    system:{description:`<p>${game.i18n.localize(`MM3.EQUIP.${entry.id}.Desc`)}</p>`, cout:entry.cout},
    flags:{[SCOPE]:flags},
  });

  return 1;
}

async function createLibrary() {
  const root = await getFolder(game.i18n.localize('MM3.BIBLIOTHEQUE.Dossier'));
  const powers = await getFolder(game.i18n.localize('MM3.BIBLIOTHEQUE.Pouvoirs'), root.id);
  const talents = await getFolder(game.i18n.localize('MM3.BIBLIOTHEQUE.Talents'), root.id);
  const modifiers = await getFolder(game.i18n.localize('MM3.BIBLIOTHEQUE.Modificadores'), root.id);
  let total = 0;

  total += await createModifiers(modifiers);

  for(const entry of POUVOIRS) total += await createEntry(entry, 'pouvoir', powers);
  for(const id of ADVANTAGES) total += await createEntry({id:id, preset:id}, 'talent', talents);
  for(const entry of TALENTS) total += await createEntry(entry, 'talent', talents);

  const gear = await getFolder(game.i18n.localize('MM3.EQUIP.Dossier'), root.id);
  const categories = {};

  for(const entry of EQUIPMENT) {
    categories[entry.cat] ??= await getFolder(game.i18n.localize(`MM3.EQUIP.${entry.cat}`), gear.id);
    total += await createEquipment(entry, categories[entry.cat]);
  }

  total += await createBases();

  ui.notifications.info(game.i18n.format('MM3.BIBLIOTHEQUE.Fini', {total:total}));
}

export function registerLibrary() {
  Hooks.on('renderItemDirectory', (app, html) => {
    if(!game.user.isGM) return;

    const root = html instanceof HTMLElement ? html : html[0];

    if(root.querySelector('button.mm3-library')) return;

    const button = document.createElement('button');
    let running = false;

    button.type = 'button';
    button.className = 'mm3-library';
    button.textContent = game.i18n.localize('MM3.BIBLIOTHEQUE.Bouton');
    button.addEventListener('click', async () => {
      if(running) return;

      running = true;
      try { await createLibrary(); }
      finally { running = false; }
    });

    (root.querySelector('.directory-footer') ?? root).append(button);
  });
}
