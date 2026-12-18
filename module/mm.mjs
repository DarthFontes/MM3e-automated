// Import document classes.
import { registerPowerEffects } from "./helpers/power-effects.mjs";
import { MM3Actor } from "./documents/actor.mjs";
import { MM3Item } from "./documents/item.mjs";

// Import sheet classes.
import { PersonnageActorSheet } from "./sheets/personnage-actor-sheet.mjs";
import { VehiculeActorSheet } from "./sheets/vehicule-actor-sheet.mjs";
import { QGActorSheet } from "./sheets/qg-actor-sheet.mjs";
import { ModificateurItemSheet } from "./sheets/modificateur-item-sheet.mjs";
import { PouvoirItemSheet } from "./sheets/pouvoir-item-sheet.mjs";
import { TalentItemSheet } from "./sheets/talent-item-sheet.mjs";
import { EquipementItemSheet } from "./sheets/equipement-item-sheet.mjs";

// Import model classes.
import { PersonnageDataModel } from "./documents/models/personnage-data-model.mjs";
import { VehiculeDataModel } from "./documents/models/vehicule-data-model.mjs";
import { isObject, objectToughness } from "./helpers/bases.mjs";
import { registerAttackExtras } from "./helpers/attack-extras.mjs";
import { QGDataModel } from "./documents/models/qg-data-model.mjs";
import { PouvoirDataModel } from "./documents/models/pouvoir-data-model.mjs";
import { TalentDataModel } from "./documents/models/talent-data-model.mjs";
import { EquipementDataModel } from "./documents/models/equipement-data-model.mjs";
import { ModificateurDataModel } from "./documents/models/modificateur-data-model.mjs";

// Import helper/utility classes and constants.
import { RegisterHandlebars } from "./helpers/handlebars.mjs";
import { RegisterSettings } from "./settings.mjs";
import { preloadHandlebarsTemplates } from "./helpers/templates.mjs";
import { MM3 } from "./helpers/config.mjs";
import toggler from './helpers/toggler.js';
import { measureDistances } from "./helpers/canvas.mjs";


import {
  rollAtkTgt,
  rollAtk,
  rollStd,
  rollPwr,
  rollTgt,
  rollWAtk,
  rollVs,
  accessibility,
  getFullCarac,
  listBg,
  speedCalc,
  setCombinedEffects,
  getDataSubSkill,
  getAtk,
  setStatus,
  hasStatus,
  deleteStatus,
  setSpeed,
  processCharacterData,
  xml2json,
  parseXML
} from "./helpers/common.mjs";

import { relinkRanks, syncCompose } from "./helpers/presets.mjs";
import { syncAttaque, removeAttaque } from "./helpers/attaques.mjs";
import { prepareArea } from "./helpers/area.mjs";
import { canAct, registerConditions } from "./helpers/conditions.mjs";
import { registerMovimento } from "./helpers/movimento.mjs";
import { registerTokens } from "./helpers/tokens.mjs";
import { registerNP } from "./helpers/np.mjs";
import { registerTema } from "./helpers/tema.mjs";
import { registerRecovery } from "./helpers/afflictions.mjs";
import { syncDeplacement } from "./helpers/deplacements.mjs";
import { registerLibrary } from "./helpers/bibliotheque.mjs";
import { registerManoeuvres } from "./helpers/manoeuvres.mjs";
import { registerTalents } from "./helpers/talents-combat.mjs";
import { registerEffectsExtra } from "./helpers/effects-extra.mjs";
import { registerVariable } from "./helpers/variable.mjs";
import { registerAdvantages } from "./helpers/advantages.mjs";
import { registerExtraEffort } from "./helpers/extra-effort.mjs";
import { registerRules } from "./helpers/rules.mjs";
import { registerPowers } from "./helpers/powers.mjs";
import { registerModifiers } from "./helpers/modifiers.mjs";
import { registerConstrutor } from "./helpers/construtor.mjs";
import { hasUses, openSkill } from "./helpers/skills.mjs";

//import cheerio from 'cheerio';

/* -------------------------------------------- */
/*  Init Hook                                   */
/* -------------------------------------------- */


Hooks.once('init', async function() {
  //CONFIG.debug.hooks = true

  // Add utility classes to the global game object so that they're more easily
  // accessible in global contexts.
  game.mm3 = {
    applications: {
      PersonnageActorSheet,
      VehiculeActorSheet,
      QGActorSheet,
      ModificateurItemSheet,
      PouvoirItemSheet,
      TalentItemSheet,
      EquipementItemSheet,
    },
    documents:{
      MM3Actor,
      MM3Item,
    },
    getDataSubSkill,
    getAtk,
    RollMacro,
    RollMacroPwr,
    setStatus,
    hasStatus,
    deleteStatus,
    setSpeed,
    config:MM3
  };

  // Add custom constants for configuration.
  CONFIG.MM3 = MM3;

  CONFIG.Actor.dataModels = {
    personnage:PersonnageDataModel,
    vehicule:VehiculeDataModel,
    qg:QGDataModel,
  };

  CONFIG.Item.dataModels = {
    pouvoir:PouvoirDataModel,
    talent:TalentDataModel,
    equipement:EquipementDataModel,
    modificateur:ModificateurDataModel,
  };

  /**
   * Set an initiative formula for the system
   * @type {String}
   */
  RegisterHandlebars();
  RegisterSettings();
  registerTokens();
  registerRecovery();
  registerAttackExtras();
  registerPowerEffects();
  registerTalents();
  registerEffectsExtra();
  registerLibrary();
  registerManoeuvres();
  registerVariable();
  registerAdvantages();
  registerExtraEffort();
  registerRules();
  registerPowers();
  registerModifiers();
  registerConstrutor();
  registerConditions();
  registerMovimento();
  registerNP();
  registerTema();

  const optDices = game.settings.get("mm3e-automated", "typeroll");
  let dices = optDices;

  if(optDices === '3D20') dices = "3D20dldh";

  CONFIG.Combat.initiative = {
    formula: dices+"+@initiative.total",
    decimals: 2
  };

  CONFIG.statusEffects = [{
    id:'dead',
    name:'EFFECT.StatusDead',
    label:'EFFECT.StatusDead',
    img:'icons/svg/skull.svg',
    origin:'status'
  },
  {
    id:'downgrade',
    name:'MM3.STATUS.Downgrade',
    label:'MM3.STATUS.Downgrade',
    img:"icons/svg/downgrade.svg",
    origin:'status'
  },
  {
    id:'controlled',
    name:'MM3.STATUS.Controlled',
    label:'MM3.STATUS.Controlled',
    img:"systems/mm3e-automated/assets/icons/controlled.svg",
    origin:'status'
  },
  {
    id:'decreased',
    name:'MM3.STATUS.Decreased',
    label:'MM3.STATUS.Decreased',
    img:"icons/svg/degen.svg",
    origin:'status'
  },
  {
    id:'tired',
    name:'MM3.STATUS.Tired',
    label:'MM3.STATUS.Tired',
    img:"systems/mm3e-automated/assets/icons/tired.svg",
    origin:'status',
    changes:[{
      key:'slow',
      mode:0,
      value:0
    }]
  },
  {
    id:'dazed',
    name:'MM3.STATUS.Dazed',
    label:'MM3.STATUS.Dazed',
    img:"icons/svg/daze.svg",
    origin:'status'
  },
  {
    id:'stuck',
    name:'MM3.STATUS.Stuck',
    label:'MM3.STATUS.Stuck',
    img:"systems/mm3e-automated/assets/icons/stuck.svg",
  },
  {
    id:'eye',
    name:'MM3.STATUS.Influenced',
    label:'MM3.STATUS.Influenced',
    img:"icons/svg/eye.svg",
    origin:'status'
  },
  {
    id:'insensitive',
    name:'MM3.STATUS.Insensitive',
    label:'MM3.STATUS.Insensitive',
    img:"icons/svg/invisible.svg",
    origin:'status'
  },
  {
    id:'invalid',
    name:'MM3.STATUS.Invalid',
    label:'MM3.STATUS.Invalid',
    img:"systems/mm3e-automated/assets/icons/invalid.svg",
    origin:'status'
  },
  {
    id:'slow',
    name:'MM3.STATUS.Slow',
    label:'MM3.STATUS.Slow',
    img:"systems/mm3e-automated/assets/icons/slow.svg",
    origin:'status'
  },
  {
    id:'defenseless',
    name:'MM3.STATUS.Defenseless',
    label:'MM3.STATUS.Defenseless',
    img:"systems/mm3e-automated/assets/icons/defenseless.svg",
    origin:'status',
    changes:[{
      key: `esquive`,
      mode: 0,
      priority: 1,
      value: 2
    },
    {
      key: `parade`,
      mode: 0,
      priority: 1,
      value: 2
    }]
  },
  {
    id:'transformed',
    name:'MM3.STATUS.Transformed',
    label:'MM3.STATUS.Transformed',
    img:"systems/mm3e-automated/assets/icons/transformed.svg",
    origin:'status'
  },
  {
    id:'vulnerability',
    name:'MM3.STATUS.Vulnerability',
    label:'MM3.STATUS.Vulnerability',
    img:"systems/mm3e-automated/assets/icons/vulnerability.svg",
    origin:'status',
    changes:[{
      key: `esquive`,
      mode: 0,
      priority: 1,
      value: 2
    },
    {
      key: `parade`,
      mode: 0,
      priority: 1,
      value: 2
    }]
  },
  {
    id:'prone',
    name:'MM3.STATUS.Prone',
    label:'MM3.STATUS.Prone',
    img:"icons/svg/falling.svg",
    origin:'status',
    changes:[{
      key:'slow',
      mode:0,
      value:0
    }]
  },
  {
    id:'blind',
    name:'MM3.STATUS.Blind',
    label:'MM3.STATUS.Blind',
    img:"icons/svg/blind.svg",
    origin:'status',
    changes:[{
      key:'slow',
      mode:0,
      value:0
    },
    {
      key:'insensitive',
      mode:0,
      value:0
    },
    {
      key:'vulnerability',
      mode:0,
      value:0
    }]
  },
  {
    id:'chanceling',
    name:'MM3.STATUS.Chanceling',
    label:'MM3.STATUS.Chanceling',
    img:"systems/mm3e-automated/assets/icons/chanceling.svg",
    origin:'status',
    changes:[{
      key:'slow',
      mode:0,
      value:0
    },
    {
      key:'dazed',
      mode:0,
      value:0
    }]
  },
  {
    id:'sleep',
    name:'MM3.STATUS.Asleep',
    label:'MM3.STATUS.Asleep',
    img:"icons/svg/sleep.svg",
    origin:'status',
    changes:[{
      key:'defenseless',
      mode:0,
      value:0
    },
    {
      key:'insensitive',
      mode:0,
      value:0
    },
    {
      key:'stun',
      mode:0,
      value:0
    }]
  },
  {
    id:'restrain',
    name:'MM3.STATUS.Restrained',
    label:'MM3.STATUS.Restrained',
    img:"icons/svg/net.svg",
    origin:'status',
    changes:[{
      key:'slow',
      mode:0,
      value:0
    },
    {
      key:'vulnerability',
      mode:0,
      value:0
    }]
  },
  {
    id:'enthralled',
    name:'MM3.STATUS.Enthralled',
    label:'MM3.STATUS.Enthralled',
    img:"icons/svg/sun.svg",
    origin:'status',
    changes:[{
      key:'stun',
      mode:0,
      value:0
    }]
  },
  {
    id:'exhausted',
    name:'MM3.STATUS.Exhausted',
    label:'MM3.STATUS.Exhausted',
    img:"icons/svg/unconscious.svg",
    origin:'status',
    changes:[{
      key:'slow',
      mode:0,
      value:0
    },
    {
      key:'decreased',
      mode:0,
      value:0
    }]
  },
  {
    id:'tied',
    name:'MM3.STATUS.Tied',
    label:'MM3.STATUS.Tied',
    img:"systems/mm3e-automated/assets/icons/tied.svg",
    origin:'status',
    changes:[{
      key:'defenseless',
      mode:0,
      value:0
    },
    {
      key:'decreased',
      mode:0,
      value:0
    },
    {
      key:'stuck',
      mode:0,
      value:0
    }]
  },
  {
    id:'dying',
    name:'MM3.STATUS.Dying',
    label:'MM3.STATUS.Dying',
    img:"systems/mm3e-automated/assets/icons/dying.svg",
    origin:'status',
    changes:[{
      key:'neutralized',
      mode:0,
      value:0
    }]
  },
  {
    id:'neutralized',
    name:'MM3.STATUS.Neutralized',
    label:'MM3.STATUS.Neutralized',
    img:"systems/mm3e-automated/assets/icons/neutralized.svg",
    origin:'status',
    changes:[{
      key:'defenseless',
      mode:0,
      value:0
    },
    {
      key:'stun',
      mode:0,
      value:0
    },
    {
      key:'insensitive',
      mode:0,
      value:0
    }]
  },
  {
    id:'paralysis',
    name:'MM3.STATUS.Paralysis',
    label:'MM3.STATUS.Paralysis',
    img:"icons/svg/paralysis.svg",
    origin:'status',
    changes:[{
      key:'defenseless',
      mode:0,
      value:0
    },
    {
      key:'stuck',
      mode:0,
      value:0
    },
    {
      key:'stun',
      mode:0,
      value:0
    }]
  },
  {
    id:'deaf',
    name:'MM3.STATUS.Deaf',
    label:'MM3.STATUS.Deaf',
    img:"icons/svg/deaf.svg",
    origin:'status'
  },
  {
    id:'surprised',
    name:'MM3.STATUS.Surprised',
    label:'MM3.STATUS.Surprised',
    img:"systems/mm3e-automated/assets/icons/surprised.svg",
    origin:'status',
    changes:[{
      key:'vulnerability',
      mode:0,
      value:0
    },
    {
      key:'stun',
      mode:0,
      value:0
    }]
  },
  {
    id:'stun',
    name:'MM3.STATUS.Stunned',
    label:'MM3.STATUS.Stunned',
    img:"systems/mm3e-automated/assets/icons/stunned.svg",
    origin:'status'
  },
  {
    id:'disabled',
    name:'MM3.STATUS.Disabled',
    label:'MM3.STATUS.Disabled',
    img:"systems/mm3e-automated/assets/icons/disabled.svg",
    origin:'status'
  },
  {
    id:'coverPartial',
    name:'MM3.STATUS.CoberturaParcial',
    label:'MM3.STATUS.CoberturaParcial',
    img:"icons/svg/shield.svg",
    origin:'status'
  },
  {
    id:'coverTotal',
    name:'MM3.STATUS.CoberturaTotal',
    label:'MM3.STATUS.CoberturaTotal',
    img:"icons/svg/holy-shield.svg",
    origin:'status'
  },
  {
    id:'concealPartial',
    name:'MM3.STATUS.CamuflagemParcial',
    label:'MM3.STATUS.CamuflagemParcial',
    img:"icons/svg/cowled.svg",
    origin:'status'
  },
  {
    id:'concealTotal',
    name:'MM3.STATUS.CamuflagemTotal',
    label:'MM3.STATUS.CamuflagemTotal',
    img:"icons/svg/invisible.svg",
    origin:'status'
  },
  {
    id:'darkPartial',
    name:'MM3.STATUS.EscuridaoParcial',
    label:'MM3.STATUS.EscuridaoParcial',
    img:"icons/svg/sun.svg",
    origin:'status'
  },
  {
    id:'darkTotal',
    name:'MM3.STATUS.EscuridaoTotal',
    label:'MM3.STATUS.EscuridaoTotal',
    img:"icons/svg/blind.svg",
    origin:'status'
  },
  {
    id:'intangivel',
    name:'MM3.STATUS.Intangivel',
    label:'MM3.STATUS.Intangivel',
    img:"icons/svg/stoned.svg",
    origin:'status'
  }];

  CONFIG.specialStatusEffects = {
    BLIND:"blind",
    DEFEATED:"neutralized",
    INVISIBLE:"invisible",
    ASLEEP:"sleep",
    BOUND:"tied",
    DYING:"dying",
    ENTRANCED:"enthralled",
    EXHAUSTED:"exhausted",
    INCAPACITATED:"neutralized",
    PARALYZED:"paralysis",
    PRONE:"prone",
    RESTRAINED:"restrain",
    STAGGERED:"chanceling",
    SURPRISED:"surprised",
  };

  // Define custom Document classes
  CONFIG.Actor.documentClass = MM3Actor;
  CONFIG.Item.documentClass = MM3Item;

  // Register sheet application classes
  Actors.unregisterSheet("core", ActorSheet);
  Items.unregisterSheet("core", ItemSheet);

  Actors.registerSheet("mm3e-automated", PersonnageActorSheet, {
    types: ["personnage"],
    makeDefault: true
  });

  Actors.registerSheet("mm3e-automated", VehiculeActorSheet, {
    types: ["vehicule"],
    makeDefault: true
  });

  Actors.registerSheet("mm3e-automated", QGActorSheet, {
    types: ["qg"],
    makeDefault: true
  });

  Items.registerSheet("mm3e-automated", ModificateurItemSheet, {
    types: ["modificateur"],
    makeDefault: true
  });

  Items.registerSheet("mm3e-automated", PouvoirItemSheet, {
    types: ["pouvoir"],
    makeDefault: true
  });

  Items.registerSheet("mm3e-automated", TalentItemSheet, {
    types: ["talent"],
    makeDefault: true
  });

  Items.registerSheet("mm3e-automated", EquipementItemSheet, {
    types: ["equipement"],
    makeDefault: true
  });

  // Preload Handlebars templates.
  return preloadHandlebarsTemplates();
});

/* -------------------------------------------- */
/*  Ready Hook                                  */
/* -------------------------------------------- */

Hooks.once('ready', async function () {
  let status = {};

  for(let i of CONFIG.statusEffects) {
    status[game.i18n.localize(i.label)] = i;
  };

  const sortStatus = Object.keys(status).sort(function (a, b) {
    return a.localeCompare(b);
  });

  let sortedStatus = [];

  for(let i of sortStatus) {
    sortedStatus.push(status[i]);
  }

  CONFIG.statusEffects = sortedStatus;

  Object.defineProperty(game.user, "isFirstGM", {
    get: function () {
        return game.user.isGM && game.user.id === game.users.find((u) => u.active && u.isGM)?.id;
    },
  });

  Hooks.on("hotbarDrop", (bar, data, slot) => createMacro(bar, data, slot));

  const whatMenu = game.settings.get("mm3e-automated", "menu");
  $("div#interface").removeClass(listBg);
  $("div#interface").addClass(whatMenu);
});


Hooks.on('renderActorDirectory', async function () {
  if(!game.user.isGM) return;
  const setting = game.settings.get("mm3e-automated", "font");
  let addHtml = ``;

  if(setting !== 'default') {
    addHtml += `style='font-family:"${setting}"'`;
  }

  $("section#actors footer.action-buttons").append(`<button class='import-all' ${addHtml}>${game.i18n.localize('MM3.IMPORTATIONS.Portfolio')}</button>`);

  $("section#actors footer.action-buttons button.import-all").on( "click", async function() {
    const whatMenu = game.settings.get("mm3e-automated", "menu");

    const html = `
      <label for="import-portfolio" ${addHtml}>${game.i18n.localize('MM3.IMPORTATIONS.ChoosePortfolio')}</label>
      <input type="file" id="import-portfolio" name="import-portfolio" class="import-all" accept="text/xml">
    `;

    const dOptions = {
      classes: ["mm3-import-all", whatMenu],
    };

    if(setting !== 'default') {
      dOptions.classes.push(setting);
    }

    let d = new Dialog({
      title: game.i18n.localize('MM3.IMPORTATIONS.Portfolio'),
      content:html,
      buttons: {
        one: {
         label: game.i18n.localize('MM3.IMPORTATIONS.Import'),
         callback: async (html) => {
            try {
              const target = html.find('#import-portfolio')[0].files[0];
              const file = await readTextFromFile(target);
              let temp = file.replace(/&quot;/g, '#quot;');
              temp = temp.replace(/&[^;]+;/g, '');

              if (temp[0] == "\"") { // Remove the wrapping doublequotes
                temp = temp.substr(1, temp.length - 2);
              }

              const json = JSON.parse(xml2json(parseXML(temp), "\t"));
              const data = json.document.public.character;

              if(Array.isArray(data)) {
                // Iterate over each character in the DC file and create a new   actor
                for (const characterData of data) {
                  await processCharacterData(characterData);
                }
              } else {
                await processCharacterData(data);
              }

            } catch (error) {
              ui.notifications.error(game.i18n.localize('MM3.IMPORTATIONS.PortfolioError'));
            }
          }
        }
      }
    },
    dOptions);
    d.render(true);
  });

});



// Activation, rang, nom ou mode de déplacement modifiés
Hooks.on('updateItem', (item, changes, options, userId) => {
  if(userId !== game.user.id) return;

  syncDeplacement(item);
  syncCompose(item);
});

Hooks.on('createItem', (item, options, userId) => {
  if(userId !== game.user.id || !item.parent) return;

  relinkRanks(item);
  syncAttaque(item);
  syncDeplacement(item);
});

Hooks.on('deleteItem', (item, options, userId) => {
  if(userId !== game.user.id) return;

  removeAttaque(item);
  syncDeplacement(item, true);
});
Hooks.on('deleteItem', doc => toggler.clearForId(doc.id));
Hooks.on('deleteActor', doc => toggler.clearForId(doc.id));

Hooks.on('renderChatMessage', (message, html, data) => {
  const isInitiative = message?.flags?.core?.initiativeRoll ?? false;
  const toHide = $(html.find('div.toHide'));
  const btn = $(html.find('button.btnRoll'));
  const btnBlessure = $(html.find('button.btnBlessure'));
  const isExist = btn.length > 0 ? true : false;
  const isExistBlessure = btnBlessure.length > 0 ? true : false;
  const user = game.user;

  accessibility(null, html)

  if(isExist && !user.isGM) {
    html.find('button.btnRoll').each(function() {
      const target = $(this);
      const tgt = target.data('target');
      const scene = canvas.scene;

      if(scene === null) return;

      const token = scene.tokens.find(token => token.id === tgt);

      if(token.actor.ownership[game.user.id] !== 3 && token.actor.ownership.default !== 3) target.parent().hide();
    });
  }

  if(isExistBlessure && !user.isGM) {
    html.find('button.btnBlessure').each(function() {
      const target = $(this);
      const tgt = target.data('target');
      const scene = canvas.scene;

      if(scene === null) return;

      const token = scene.tokens.find(token => token.id === tgt);

      if(token.actor.ownership[game.user.id] !== 3 && token.actor.ownership.default !== 3) target.parent().hide();
    });
  }

  if(toHide.length > 0 && !user.isGM) {
    for(let i = 0;i < toHide.length;i++) {
      $(toHide[i]).remove();
    }
  }

  html.find('.mm3-roll div.dice-result').click(ev => {
    const tgt = $(ev.currentTarget);

    tgt.find('div.dice-tooltip').toggle({
        complete: () => {},
    });
  });

  html.find('button.btnRoll').click(async ev => {
      ev.stopPropagation();
      const target = $(ev.currentTarget);
      const tgt = target.data('target');
      const savetype = target.data('savetype');
      const vs = target.data('vs');
      const dataAtk = target.data('datk');
      const dataStr = target.data('dstr');
      const typeAtk = target.data('type');
      const hasAlt = ev.altKey;

      const token = canvas.scene.tokens.find(token => token.id === tgt);

      if(token.actor.ownership[game.user.id] !== 3 && token.actor.ownership.default !== 3) return;

      const tokenActor = token.actor;
      const tokenData = tokenActor.system;
      const saveScore = isObject(tokenActor) ? objectToughness(tokenActor) : tokenData.defense[savetype].total;
      const name = `${game.i18n.localize(CONFIG.MM3.defenses[savetype])}`;

      rollVs(tokenActor, name, saveScore, vs, {typeAtk:typeAtk, atk:dataAtk, str:dataStr, tkn:token}, {alt:hasAlt});
  });

  html.find('button.btnBlessure').click(async ev => {
      ev.stopPropagation();
      const target = $(ev.currentTarget);
      const tgt = target.data('target');
      const type = target.data('type');
      const token = canvas.scene.tokens.find(token => token.id === tgt);
      const isBlessure = message?.flags?.['mm3e-automated']?.blessures ?? false;

      if(token.actor.ownership[game.user.id] !== 3 && token.actor.ownership.default !== 3) return;
      if(!isBlessure) return;
      const value = message?.flags?.['mm3e-automated']?.value ?? 0;
      let update = {};
      let txtType = '';

      switch(type) {
        case 'NL':
          update['system.blessureNL'] = value;
          txtType = game.i18n.localize('MM3.ROLL.TypeBlessureNL');
          break;

        case 'L':
          update['system.blessure'] = value;
          txtType = game.i18n.localize('MM3.ROLL.TypeBlessureL');
          break
      }

      token.actor.update(update);

      let pMsg = {
        flavor:token?.name,
        text:game.i18n.format('MM3.ROLL.SubitBlessure', {value:value, type:txtType}),
      }

      const saveMsgData = {
        speaker: {
          actor: token.actor?.id || null,
          token: token?.id || null,
          alias: token?.name || null,
        },
        style: CONST.CHAT_MESSAGE_STYLES.ROLL,
        content: await renderTemplate('systems/mm3e-automated/templates/roll/std.html', pMsg),
        sound: CONFIG.sounds.dice
      };
      const rMode = game.settings.get("core", "rollMode");
      const msgDataSave = ChatMessage.applyRollMode(saveMsgData, rMode);

      await ChatMessage.create(msgDataSave, {
        rollMode:rMode
      });
  });

  if(isInitiative) {
    $(html.find('span.flavor-text')).remove();
    $(html.find('div.dice-roll')).addClass('mm3-roll');
    $(html.find('div.dice-roll h4:last-of-type')).addClass('result');

    const diceFormula = $(html.find('div.dice-roll div.dice-formula'));
    const diceTotal = $(`<h4 class="dice-total flavor">${game.i18n.localize("MM3.ROLL.Initiative")} !</h4>`);
    const diceTotalFormula = $(`<h4 class="dice-total formula">${diceFormula.text().toUpperCase()}</h4>`);
    const diceResult = $(html.find('div.dice-roll h4.dice-total.result'));
    const diceBottom = $(`<h4 class="bottom"></h4>`);

    if(diceTotalFormula.text().toLowerCase().includes("3d20dldh")) {
      diceTotalFormula.text(diceTotalFormula.text().replace("3D20DLDH", "3D20"));
    }

    diceFormula.after(diceTotal);
    diceTotal.after(diceTotalFormula);
    diceResult.after(diceBottom);
    diceFormula.remove();
  }
});

Hooks.on('userConnected', (User, boolean) => {
  const whatMenu = game.settings.get("mm3e-automated", "menu");
  $("section#ui-left").removeClass(['bleuclair', 'violetclair', 'violet', 'bleufonce']);
  $("div#sidebar.app").removeClass(['bleuclair', 'violetclair', 'violet', 'bleufonce']);

  $("section#ui-left").addClass(whatMenu);
  $("div#sidebar.app").addClass(whatMenu);
});

Hooks.on("deleteActiveEffect", async (effect) => {
  if(effect.parent.permission !== 3) return;

  effect.statuses.forEach(itm => {
    const status = CONFIG.statusEffects.find(status => status.id === itm);

    if(status) {
      const changes = status.changes;

      if(changes) {
        const changes = status.changes;

        if(changes !== undefined) {
          let effectData = [];

          for(let c of changes) {
            const idSE = c.key;
            const exist = effect.parent.statuses.has(idSE);
            const tSE = CONFIG.statusEffects.find((se) => se.id === idSE);

            if(exist && tSE) {
              effectData.push(effect.parent.effects.find(itm => itm.statuses.has(idSE)).id);
            }
          }

          if(effectData.length !== 0) effect.parent.deleteEmbeddedDocuments("ActiveEffect", effectData);
      }
    }
  }});
})

Hooks.on("createActiveEffect", async (effect, data, id) => {
  if(effect.parent.permission !== 3) return;
  let statuses;

  statuses = effect.statuses;

  setCombinedEffects(effect.parent, statuses, true);
});

Hooks.on("updateActor", async (actor, data, id) => {
  const version = game.version.split('.')[0];
  const isVersion12 = version <= 12 ? true : false;
  const effects = data?.effects?.length ?? 0;
  const items = data?.items?.length ?? 0;

  if(effects > 0 && !isVersion12) {
    const actorItems = actor.getEmbeddedCollection('ActiveEffect');
    const actorToUpdate = [];

    for(let e of actorItems) {
        actorToUpdate.push(e.id);
    }

    if(actorToUpdate.length > 0) await actor.deleteEmbeddedDocuments('ActiveEffect', actorToUpdate);
  };

  /*if(items > 0) {
    const actorItems = actor.getEmbeddedCollection('Item');

    for(let i of actorItems) {
      if(i.type === 'pouvoir') {
        const effects = i.getEmbeddedCollection('ActiveEffect');
        const listVariante = i.system.listEffectsVariantes;
        const keysVariante = Object.keys(listVariante);
        const effectsToUpdate = [];

        for(let e of effects) {
            effectsToUpdate.push({"_id":e.id, 'flags.-=variante':null});
            effectsToUpdate.push({"_id":e.id, 'flags.mm3e-automated.variante':keysVariante.find(key => listVariante[key] === e.name)});
        }

        if(effectsToUpdate.length > 0) await i.updateEmbeddedDocuments('ActiveEffect', effectsToUpdate);
      }
    }
  }*/

});

async function createMacro(bar, data, slot) {
  if(data.type === 'Item' || foundry.utils.isEmpty(data)) return;
  // Create the macro command
  const type = data.type;
  const label = data.label;
  const actorId = data.actorId;
  const sceneId = data.sceneId;
  const tokenId = data.tokenId;
  const what = data?.what ?? "";
  const id = data?.id ?? -1;
  const author = data?.author ?? 'personnage';
  const command = type === 'pouvoir' ? `game.mm3.RollMacroPwr("${actorId}", "${sceneId}", "${tokenId}", "${id}", "${author}");` : `game.mm3.RollMacro("${actorId}", "${sceneId}", "${tokenId}", "${type}", "${what}", "${id}", "${author}", event);`;

  let img = data.img;
  if(img === "") img = "systems/mm3e-automated/assets/icons/dice.svg";

  let macro = await Macro.create({
    name: label,
    type: "script",
    img: img,
    command: command,
    flags: { "mm3.attributMacro": true }
  });
  game.user.assignHotbarMacro(macro, slot);
  return false;
}

async function RollMacro(actorId, sceneId, tokenId, type, what, id, author, event) {
  const actor = tokenId === 'null' ? game.actors.get(actorId) : game.scenes.get(sceneId).tokens.find(token => token.id === tokenId).actor;

  const data = actor.system;

  const dataStr = data?.strategie?.total ?? {attaque:0, effet:0};
  const strategie = {attaque:dataStr.attaque, effet:dataStr.effet};
  const hasShift = event.shiftKey;
  const hasAlt = event.altKey;

  const atk = id === '-1' || id === -1 ? {noAtk:false} : game.mm3.getAtk(actor, id)?.data ?? "";
  let name = "";
  let total = 0;

  switch(type) {
    case 'caracteristique':
      name = author === 'vehicule' ? game.i18n.localize(CONFIG.MM3.vehicule[what]) : game.i18n.localize(CONFIG.MM3.caracteristiques[what]);
      total = data.caracteristique[what].total;
      break;

    case 'defense':
      name = game.i18n.localize(CONFIG.MM3.defenses[what]);
      total = data.defense[what].total;
      break;

    case 'competence':
      if(what === 'combatcontact' || what === 'combatdistance' || what === 'expertise') {
        name = data[type][what].list[id].label;
        total = data[type][what].list[id].total;
      } else {
        name = id === 'new' ? data[type][what].label : game.i18n.localize(CONFIG.MM3.competences[what]);
        total = data[type][what].total;
      }
      break;

    case 'attaque':
      const typeAtk = atk.type;
      const idSkill = atk.links.skill;

      if((typeAtk === 'combatcontact' || typeAtk === 'combatdistance') && idSkill !== '') {
        let skill = game.mm3.getDataSubSkill(actor, typeAtk, idSkill);
        name = skill.label;
        total = skill.total;
      } else if(typeAtk === 'other') {
        name = atk.label;
        total = atk.attaque;
      }
      break;
  }

  let result = undefined;

  if(type !== 'defense' && !await canAct(actor)) return;

 let token = canvas.tokens.placeables.filter(token => token.actor && token.actor.id === actor.id)[0];

  await Hooks.call('rollAttack', atk, token,strategie, hasAlt);
  const hasArea = atk?.area?.has ?? false;

  if(hasArea == true && game.waitForTemplatePlacementLater){ //the only way to wait for  mm3e-better-attacks to be finish targeting only runs if that module is installed
    await game.waitForTemplatePlacementLater();
  } else if(hasArea && type === 'attaque') {
    // Área: posiciona no grid e cada alvo faz o teste de defesa, sem teste de ataque.
    const area = await prepareArea(actor, atk, token);

    if(!area) return;

    const data = {attaque:area.atk, strategie:strategie};

    if(area.targets.length) for(const t of area.targets) await rollTgt(actor, name, data, t);
    else rollWAtk(actor, name, data);

    return;
  }
  const tgt = game.user.targets.ids[0];
  if(type === 'attaque' && tgt !== undefined && atk.settings.noatk) {
    for(let t of game.user.targets.ids) {
      rollTgt(actor, name, {attaque:atk, strategie:strategie}, t);
    }
  } else if(type === 'attaque' && tgt !== undefined && !atk.settings.noatk) {
    result = {};

    for(let t of game.user.targets.ids) {
      let roll = await rollAtkTgt(actor, name, total, {attaque:atk, strategie:strategie}, t, {alt:hasAlt});
      result[t] = roll;
    }
  } else if(type === 'attaque' && tgt === undefined && !atk.settings.noatk) rollAtk(actor, name, total, {attaque:atk, strategie:strategie}, {alt:hasAlt});
  else if(type === 'attaque' && atk.settings.noatk) rollWAtk(actor, name, {attaque:atk, strategie:strategie});
  else if(['competence', 'caracteristique'].includes(type) && hasUses(actor, what)) openSkill(actor, what, name, total, {shift:hasShift, alt:hasAlt});
  else rollStd(actor, name, total, {shift:hasShift, alt:hasAlt});

  return result;
};

async function RollMacroPwr(actorId, sceneId, tokenId, id, author, event) {
  const actor = tokenId === 'null' ? game.actors.get(actorId) : game.scenes.get(sceneId).tokens.find(token => token.id === tokenId).actor;
  const hasShift = event.shiftKey;
  const hasAlt = event.altKey;

  rollPwr(actor, id, {shift:hasShift, alt:hasAlt});
};

Hooks.on("renderGamePause", function () {
  const whatPause = game.settings.get("mm3e-automated", "pauselogo");

  if(whatPause !== 'default') {
    $("#pause img").remove();
    $("#pause figcaption").remove();

    const pause = $("#pause video");

    if(pause.length === 0) $("#pause").append(`<video width="300" height="200" loop autoplay="autoplay"><source src="systems/mm3e-automated/assets/pause/${whatPause}.webm" type="video/webm" /></video>`);
    else $("#pause video").attr('src', `systems/mm3e-automated/assets/pause/${whatPause}.webm`);
    $("#pause video")[0].load();
    $("#pause video")[0].play();
  }
});

Hooks.on("renderPause", function () {
  const whatPause = game.settings.get("mm3e-automated", "pauselogo");

  if(whatPause !== 'default') {
    $("#pause img").remove();
    $("#pause figcaption").remove();

    const pause = $("#pause video");

    if(pause.length === 0) $("#pause").append(`<video width="300" height="200" loop autoplay="autoplay"><source src="systems/mm3e-automated/assets/pause/${whatPause}.webm" type="video/webm" /></video>`);
    else $("#pause video").attr('src', `systems/mm3e-automated/assets/pause/${whatPause}.webm`);
    $("#pause video")[0].load();
    $("#pause video")[0].play();
  }
});

Hooks.once("dragRuler.ready", (SpeedProvider) => {
  class MM3SpeedProvider extends SpeedProvider {
      get colors() {
          return [
              {id: "walk", default: 0x00FF00, name: "MM3.Base"},
          ]
      }

      getRanges(token) {
        const baseSpeed = token.actor.system.vitesse.actuel;
        const speed = game.settings.get("mm3e-automated", "speedcalculate") ? speedCalc(baseSpeed) : baseSpeed;

        const ranges = [
          {range: speed, color: "walk"},
        ]

        return ranges
      }
  }

  dragRuler.registerSystem("mm3e-automated", MM3SpeedProvider)
});

Hooks.on('renderTokenHUD', (hud, html, actor) => {
  let toUpdate = undefined;

  if(actor.bar1.attribute === 'blessure') toUpdate = 'bar1';
  if(actor.bar2.attribute === 'blessure') toUpdate = 'bar2';

  if(toUpdate !== undefined) $(html).find(`input[name="${toUpdate}.value"]`).prop("type", "number");
});

Hooks.on("canvasInit", function () {
  const version = game.version.split('.')[0];

  if(version < 12) {
    canvas.grid.diagonalRule = game.settings.get("mm3e-automated", "diagonalMovement");
    SquareGrid.prototype.measureDistances = measureDistances;
  }
});
