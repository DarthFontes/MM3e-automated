import { intangibleCheck } from "./power-effects.mjs";
import { MOVES } from "./power-effects.mjs";
import { isObject, objectDefense, objectToughness } from "./bases.mjs";
import { extrasOf, multiBonus, impervious, sayImpervious, afterEffect } from "./attack-extras.mjs";
import { critThreshold } from "./manoeuvres.mjs";
import { listDeplacements, syncDeplacement } from "./deplacements.mjs";
import { loadAfflictionContext, recordAffliction, recordWeaken, afflictionDegree, replaceLower } from "./afflictions.mjs";
import { listAttaques, syncAttaque, getOptions, getWeaken } from "./attaques.mjs";
import { loadVariableContext, linkPower } from "./variable.mjs";
import { hasUses, openSkill } from "./skills.mjs";
import { rollBonus, attackBonus, areaBonus, WITH_SKILL } from "./advantages.mjs";
import { ligadoContext, openLigado, postLinked, blockedAlone, groupStamp, sharedDie, rememberDie } from "./ligado.mjs";
import { minionNoCrit, routineAttack, minionDegree, minionNotes } from "./capangas.mjs";
import { toleranceBonus, reflection, applyWeaken, listWeakenTraits, listTraits, isImmune, immuneCritical, sayImmune, isHalfImmune, sayHalf, IMUNIDADES, imunidadesOf, imunidadeCost, descriptorsOf, immuneNotes, needsDescriptor } from "./sante.mjs";
import { absorb } from "./effects-extra.mjs";
import { listPresets, applyPreset } from "./presets.mjs";
import { useModifiers } from "./modifiers.mjs";
import { prepareArea, listFormas, listAreaDefesas, areaText } from "./area.mjs";
import { proneMod, defenseless, canAct } from "./conditions.mjs";
import { thrownBonus } from "./talents-combat.mjs";
import { attackCover, coverOf, canTarget } from "./cover.mjs";
import { attackRange } from "./alcance.mjs";
import { sensesContext } from "./sentidos.mjs";
import {
  editAtk,
} from "./editAtk.mjs";

export const listFont = {
  "Arial":"Arial",
  "Arial Narrow":"Arial Narrow",
  "Signika":"Signika",
  "Creepster":"Creepster",
  "Poppins":"Poppins",
  "Roboto":"Roboto",
  "Roboto Condensed":"Roboto Condensed",
  "Roboto Mono":"Roboto Mono",
  "Tektur":"Tektur",
  "Josefin Sans":"Josefin Sans",
  "Bebas Neue":"Bebas Neue",
  "Goldman":"Goldman",
  "Anton":"Anton",
  "Patrick Hand SC":"Patrick Hand SC",
  "Pirata One":"Pirata One",
  "Prompt":"Prompt",
  "Teko":"Teko",
  "Russo One":"Russo One",
  "Righteous":"Righteous",
  "Pathway Gothic One":"Pathway Gothic One",
  "Quantico":"Quantico",
  "Staatliches":"Staatliches",
  "Secular One":"Secular One",
};

export const listBg = [
  "bleuclair",
  "violetclair",
  "violet",
  "bleufonce"
];

// Lista de imunidades agrupada pelo custo; as que pedem descritor levam um asterisco
function immunityOptions() {
  const groups = {};
  const esc = text => foundry.utils.escapeHTML(String(text));

  for(const [id, [cost]] of Object.entries(IMUNIDADES)) (groups[cost] ??= []).push(id);

  const body = Object.entries(groups).sort((a, b) => a[0]-b[0]).map(([cost, ids]) =>
    `<optgroup label="${esc(game.i18n.format('MM3.IMUNIDADE.Grupo', {n:cost}))}">${ids.map(id =>
      `<option value="${id}">${esc(game.i18n.localize(`MM3.IMUNIDADE.${id}`))}${needsDescriptor(id) ? ' *' : ''}</option>`).join('')}</optgroup>`).join('');

  return `<option value="">${esc(game.i18n.localize('MM3.Choisir'))}</option>${body}`;
}

function isVersion12() {
  const version = game.version.split('.')[0];

  return version <= 12 ? true : false;
}

export function getActor(item) {
  return item.actor;
}

export function costCalculate(ranks, cost) {
  let r = ranks ? ranks : 1;
  let c = cost ? cost : 1;

  const calc = Math.max(Math.floor(Number(r)/Number(c)), 1);
  const mod = Number(c)-(Number(r)*calc);

  return {
    parrang:calc,
    mod:mod,
  }
}

export function getDices() {
  const optDices = game.settings.get("mm3e-automated", "typeroll");

  let dices = '1D20';
  let formula = '1D20';
  let critique = '20';

  if(optDices === '3D20') {
    dices = '3D20dldh';
    formula = '3D20';
    critique = '20';
  } else if(optDices === '3D6') {
    dices = '3D6';
    formula = '3D6'
    critique = '18';
  }

  return {dices:dices, formula:formula, critique:critique};
}

export function isStackedDmg() {
  return game.settings.get("mm3e-automated", "stackeddmg");
}

export function getFullCarac(carac){
    let result = "";

    switch(carac) {
      case 'for':
        result = 'force';
        break;

      case 'agi':
        result = 'agilite';
        break;

      case 'cbt':
        result = 'combativite';
        break;

      case 'sns':
        result = 'sensibilite';
        break;

      case 'end':
        result = 'endurance';
        break;

      case 'dex':
        result = 'dexterite';
        break;

      case 'int':
        result = 'intelligence';
        break;

      case 'prs':
        result = 'presence';
        break;
    }

    return result;
}

export function accessibility(actor, html) {
  const setting = game.settings.get("mm3e-automated", "font");
  const options = actor?.system?.accessibility ?? null;
  const font = options !== null ? options?.font ?? null : null;
  const fontOther = options !== null ? options?.fontOther ?? '' : '';
  const resized = ['Arial', "Poppins", "Roboto Mono", "Tektur", "Josefin Sans", "Goldman", "Prompt", "Russo One", "Righteous", "Quantico", "Secular One"];

  if(setting === 'default') {
    if(font !== null) {
      html.find('div.editor-content').css('font-family', font);
    }

    if(fontOther !== null || fontOther !== 'null') {
      html.find('input[type="text"]').css('font-family', fontOther);
      html.find('h4').css('font-family', fontOther);
      html.find('select').css('font-family', fontOther);
      html.find('a').css('font-family', fontOther);
      html.find('span').css('font-family', fontOther);



      if(resized.includes(fontOther)) html.find('a.item').css('font-size', '11px');
    }
  } else {
    html.find('div.editor-content').css('font-family', setting);
    html.find('input[type="text"]').css('font-family', setting);
    html.find('h4').css('font-family', setting);
    html.find('select').css('font-family', setting);
    html.find('a').css('font-family', setting);
    html.find('span').css('font-family', setting);
    html.find('.accessibilityFont').remove();

    if(resized.includes(setting)) html.find('a.item').css('font-size', '11px');
  }

  $(html.find('a.selected')).prepend(`<i class="fa-solid fa-hexagon-check"></i>`);
  $(html.find('nav.tabs a.active')).prepend(`<i class="fa-solid fa-hexagon-check"></i>`);
  html.find('nav.tabs a').click(ev => {
    const target = $(ev.currentTarget);

    $(html.find('nav.tabs a i')).remove();
    target.prepend(`<i class="fa-solid fa-hexagon-check"></i>`);
  });
}

export async function deletePrompt(actor, label) {
  const setting = game.settings.get("mm3e-automated", "font");
  const options = actor?.system?.accessibility ?? null;
  const fontOther = options !== null ? options?.fontOther ?? '' : '';
  const resized = ['Arial', "Poppins", "Roboto Mono", "Tektur", "Josefin Sans", "Goldman", "Prompt", "Russo One", "Righteous", "Quantico", "Secular One"];

  let usedFont = "";
  let usedSizeFont = "";

  if(setting === 'default') {
    if(fontOther !== null || fontOther !== 'null') {
      usedFont = fontOther;
      if(resized.includes(fontOther)) 'adaptedFont';
    }
  } else {
    usedFont = setting;
    if(resized.includes(setting)) usedSizeFont = 'adaptedFont';
  }

  let classes = ['dialog', 'mm3-dialog-delete'];

  classes.push(usedFont.replace(' ', ""));
  classes.push(usedSizeFont);

  const confirmation = await Dialog.confirm({
    title:game.i18n.localize("MM3.DIALOG.AskDelete"),
    content:`${label}`,
    options:{
      classes:classes
    }
  });

  return new Promise(resolve => {
    setTimeout(() => {
      resolve(
        confirmation
      );
    }, 0);
  });
}

export function modPromptClasses(actor) {
  const setting = game.settings.get("mm3e-automated", "font");
  const options = actor?.system?.accessibility ?? null;
  const fontOther = options !== null ? options?.fontOther ?? '' : '';
  const resized = ['Arial', "Poppins", "Roboto Mono", "Tektur", "Josefin Sans", "Goldman", "Prompt", "Russo One", "Righteous", "Quantico", "Secular One"];

  let usedFont = "";
  let usedSizeFont = "";

  if(setting === 'default') {
    if(fontOther !== null || fontOther !== 'null') {
      usedFont = fontOther;
      if(resized.includes(fontOther)) 'adaptedFont';
    }
  } else {
    usedFont = setting;
    if(resized.includes(setting)) usedSizeFont = 'adaptedFont';
  }

  let classes = ['dialog', 'mm3-dialog-mod'];

  classes.push(usedFont.replace(' ', ""));
  classes.push(usedSizeFont);

  return classes;
}

export function setCombinedEffects(token, statusId, active) {
  if(active) {
    const listStatusEffect = CONFIG.statusEffects;
    let statusEffect;

    for(let s of statusId) {
      statusEffect = listStatusEffect.find((se) => se.id === s);

      if(statusEffect !== undefined) {
        const changes = statusEffect.changes;

        if(changes !== undefined) {
          let effectData = [];

          for(let c of changes) {
            const idSE = c.key;

            // Esquiva Fabulosa: surpreso não fica vulnerável
            if(s === 'surprised' && idSE === 'vulnerability' && token.items?.some(i => i.type === 'talent' && i.getFlag('mm3e-automated', 'preset') === 'esquivaFabulosa')) continue;

            const exist = token.statuses.has(idSE);
            const tSE = listStatusEffect.find((se) => se.id === idSE);

            if(!exist && tSE !== undefined) {
              const dChanges = tSE?.changes ?? false;

              let nEffect = {
                name: game.i18n.localize(tSE.label),
                label: game.i18n.localize(tSE.label),
                icon: tSE.icon,
                statuses:[idSE],
                origin:'status',
              };

              if(dChanges !== false) {
                nEffect['changes'] = dChanges;
              }

              effectData.push(nEffect);
            }
          }

          if(effectData.length !== 0) token.createEmbeddedDocuments("ActiveEffect", effectData);
        }
      }
    }
  }
}

export async function dialogAsk(data={}) {
  return new Promise((resolve, reject) => {
    const askDD = data?.dd ?? false;
    const askMod = data?.mod ?? false;
    const askNiveauDialogOptions = {
      classes: ["dialog", "mm3-dialog"],
      width:450,
    };

    let title = '';
    let html = '';
    if(askDD) {
      title += game.i18n.localize("MM3.DIALOG.AskDD");
      html += `<span>${game.i18n.localize("MM3.DIALOG.DD")}</span><input type="number" class="dc" value="0" min="0"/>`;
    }
    if(askMod) {
      title += title !== '' ? ` / ${game.i18n.localize("MM3.DIALOG.TitleMod")}` : game.i18n.localize("MM3.DIALOG.TitleMod");
      html += `<span>${game.i18n.localize("MM3.DIALOG.AskMod")}</span><input type="number" class="mod" value="0" min="0"/>`;
    }

    new Dialog({
      title: title,
      content: html,
      buttons: {
        button1: {
          label: game.i18n.localize("MM3.ROLL.Valider"),
          callback: async (dataHtml) => {
            const ddfind = dataHtml?.find('.dc')?.val() ?? 0;
            const modfind = dataHtml?.find('.mod')?.val() ?? 0;

            let result = {};
            if(askDD) result['dd'] = Number(ddfind);
            if(askMod) result['mod'] = Number(modfind);

            resolve(result)
          },
          icon: `<i class="fas fa-check"></i>`
        },
        button2: {
          label: game.i18n.localize("MM3.ROLL.Annuler"),
          callback: async () => { resolve(0) },
          icon: `<i class="fas fa-times"></i>`
        }
      }
    }, askNiveauDialogOptions).render(true);
  });
}

//ROLL STANDARD
export async function rollStd(actor, name, score, dataKey={}) {
  const optDices = getDices();
  const dicesCrit = optDices.critique;
  const dicesBase = optDices.dices;
  const dicesFormula = optDices.formula;
  const shift = dataKey?.shift ?? false;
  const ruleDC = game.settings.get("mm3e-automated", "dcroll");
  const rMode = game.settings.get("core", "rollMode");
  const useShift = (ruleDC === "shift" && shift) || (ruleDC !== "shift" && !shift) ? true : false;
  const alt = dataKey?.alt ?? false;
  let total = score+rollBonus(actor);
  let pRoll = {};
  let ask = false;
  let dd = 0;
  let mod = 0;

  if(useShift || alt) {
    ask = await dialogAsk({dd:useShift, mod:alt});

    dd = ask?.dd ?? 0;
    mod = ask?.mod ?? 0;
  }

  const roll = new Roll(`${dicesBase} + ${total} + ${mod}`);
  await roll.evaluate();

  const resultDie = roll.total-total;
  let formula = mod === 0 ? `${dicesFormula} + ${total}` : `${dicesFormula} + ${total} + ${mod}`;

  if(useShift) {
    let resultMarge = 0;
    let isCritique = false;

    if(dd > 0) resultMarge = ((roll.total-dd)/5);
    if(resultDie >= dicesCrit) isCritique = true;

    const finalMarge = resultMarge < 0 ? Math.abs(resultMarge)+1 : resultMarge+1;

    pRoll = {
      flavor:name === "" ? " - " : `${name}`,
      tooltip:await roll.getTooltip(),
      formula:formula,
      result:roll.total,
      isCritique:isCritique,
      vs:dd > 0 ? dd : false,
      isSuccess:roll.total >= dd ? true : false,
      hasMarge:dd > 0 ? true : false,
      resultMarge:isCritique ? Math.floor(finalMarge)+1 : Math.floor(finalMarge),
      successOrFail:resultMarge < 0 ? 'fail' : 'success',
    };
  } else {
    pRoll = {
      flavor:name === "" ? " - " : `${name}`,
      tooltip:await roll.getTooltip(),
      formula:formula,
      result:roll.total,
      isCritique:resultDie >= dicesCrit ? true : false,
    };
  }

  const rollMsgData = {
    user: game.user.id,
    speaker: {
      actor: actor?.id || null,
      token: actor?.token?.id || null,
      alias: actor?.name || null,
    },
    style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    rolls:[roll],
    content: await renderTemplate('systems/mm3e-automated/templates/roll/std.html', pRoll),
    sound: CONFIG.sounds.dice
  };
  const msgData = ChatMessage.applyRollMode(rollMsgData, rMode);

  await ChatMessage.create(msgData, {
    rollMode:rMode
  });
}

//ROLL VS DD
export async function rollVs(actor, name, score, vs, data={}, dataKey={}) {
  // Evasão só vale quando a área é reduzida por Esquiva
  const byDodge = (data?.atk?.area?.defesa ?? 'esquive') === 'esquive';

  score = Number(score)+rollBonus(actor)+(data?.typeAtk === 'area' && byDodge ? areaBonus(actor)+(data?.atk?.extras?.indirect ? 0 : coverOf(actor)) : 0);

  // Imunidade Limitada à Metade: a CD é calculada com metade da graduação
  const kind = data?.typeAtk;
  const tolerance = kind === 'dmg' || kind === 'affliction' ? toleranceBonus(actor, data.atk) : 0;

  score += tolerance;

  // Absorção de Energia: reage ao ser alvo, mesmo que o efeito não passe
  if(kind === 'dmg' || kind === 'affliction') await absorb(actor, data.atk, kind, vs);

  if((kind === 'dmg' || kind === 'affliction') && isHalfImmune(actor, kind, data.atk.save[kind].type, descriptorsOf(data.atk))) {
    const base = Number(data.atk.save[kind].defense) || 0;

    vs = base+Math.floor((Number(vs)-base)/2);
    await sayHalf(actor);
  }

  // Resistência Impenetrável (e o extra Penetrante)
  if(kind === 'dmg' || kind === 'affliction') {
    const armour = impervious(actor, data.atk, kind, vs);

    if(armour.note) await sayImpervious(actor, armour.note);
    if(armour.ignored) { data.report?.({total:'—', success:true}); return; }

    vs = armour.vs;

    const phase = await intangibleCheck(actor, data.atk, kind, vs);

    if(phase.note) await sayImpervious(actor, phase.note);
    if(phase.ignored) { data.report?.({total:'—', success:true}); return; }

    vs = phase.vs;
  }
  const optDices = getDices();
  const isStacked = isStackedDmg();
  const alt = dataKey?.alt ?? false;
  let ask = false;
  let mod = 0;

  if(alt) {
    ask = await dialogAsk({mod:alt});

    mod = ask?.mod ?? 0;
  }

  // Efeitos ligados com salvamento do mesmo tipo usam um único dado
  const group = data?.atk?.ligadoGroup;
  const groupType = (kind === 'dmg' || kind === 'affliction') ? data?.atk?.save?.[kind]?.type : null;
  const shared = group && groupType ? sharedDie(actor, group, groupType) : null;
  const die = shared === null ? optDices.dices : String(shared);
  let toRoll = mod === 0 ? `${die} + ${score}` : `${die} + ${score} + ${mod}`;
  const save = new Roll(toRoll);
  await save.evaluate();

  if(group && groupType && shared === null) await rememberDie(actor, group, groupType, Number(save.total)-score-mod);

  const typeAtk = data?.typeAtk ?? false;
  const saveTotal = Number(save.total);
  const saveDices = saveTotal-score;
  const isCritique = saveDices === optDices.critique ? true : false;
  const margeBrut = vs-saveTotal;
  const hasMarge = margeBrut > 0 && !isCritique ? true : false;
  const margeReal = margeBrut > 0 && !isCritique ? Math.ceil(margeBrut / 5) : false;
  // Capanga que falha sofre o pior grau do efeito
  const marge = minionDegree(actor, margeReal);
  const dataAtk = data.atk;
  const dataStr = data.str;
  const token = data.tkn;
  let isSuccess = false;
  let flags = {};

  if(isCritique) isSuccess = true;
  else if(margeBrut <= 0) isSuccess = true;

  // Cartão de salvamento: devolve o resultado para a linha do alvo
  data.report?.({total:saveTotal, success:isSuccess});

  const pRollSave = {
    flavor:name === "" ? " - " : `${name}`,
    tooltip:await save.getTooltip(),
    formula:mod === 0 ? `${optDices.formula} + ${score}` : `${optDices.formula} + ${score} + ${mod}`,
    result:save.total,
    isCritique:isCritique,
    vs:vs,
    isSuccess:isSuccess,
    hasMarge:hasMarge,
    resultMarge:margeReal,
    successOrFail:'fail',
  };

  if(marge && marge !== margeReal) pRollSave.text = minionNotes.worst();
  if(shared !== null) pRollSave.text = game.i18n.localize('MM3.LIGADO.MesmoDado');
  if(tolerance) pRollSave.text = [pRollSave.text, game.i18n.format('MM3.SALVAMENTO.Tolerancia', {value:tolerance})].filter(Boolean).join(' ');

  // Immunité : le test de résistance est réussi d'office
  if(typeAtk === 'dmg' || typeAtk === 'affliction') {
    if(isImmune(actor, typeAtk, dataAtk.save[typeAtk].type, descriptorsOf(dataAtk))) {
      const back = reflection(actor, typeAtk, dataAtk.save[typeAtk].type, descriptorsOf(dataAtk));
      data.report?.({total:saveTotal, success:true});
      const offer = back.reflect && data?.from?.token ? {from:data.from, atk:JSON.stringify(dataAtk), str:JSON.stringify(data.str ?? {}), redirect:back.redirect} : null;

      return sayImmune(actor, immuneNotes(actor, typeAtk, dataAtk.save[typeAtk].type, descriptorsOf(dataAtk)), offer);
    }
  }

  if(typeAtk !== false && !isSuccess) {
    const blessure = Number(actor.system.blessure);
    let update = [];
    let blessures = {};

    if(typeAtk === 'area') {
      const isDmg = dataAtk.isDmg;
      const isAffliction = dataAtk.isAffliction;
      const tgt = token.id;
      const saveAffliction = dataAtk.saveAffliction;
      const saveType = dataAtk.save;
      const btn = [];

      if(isDmg && isAffliction) {
        btn.push({
          typeAtk:'dmg',
          target:tgt,
          saveType:dataAtk.save.dmg.type,
          vs:Number(dataAtk.save.dmg.effet)+Number(dataStr.effet)+Number(dataAtk.save.dmg.defense),
        },
        {
          typeAtk:'affliction',
          target:tgt,
          saveType:dataAtk.save.affliction.type,
          vs:Number(dataAtk.save.affliction.effet)+Number(dataStr.effet)+Number(dataAtk.save.affliction.defense),
        });
      } else if(isDmg) {
        btn.push({
          typeAtk:'dmg',
          target:tgt,
          saveType:dataAtk.save.dmg.type,
          vs:dataAtk.links.pwr === '' ? Number(dataAtk.save.dmg.effet)+Number(dataStr.effet)+Number(dataAtk.save.dmg.defense) : Number(dataAtk.effet)+Number(dataStr.effet)+Number(dataAtk.save.dmg.defense),
        });
      } else if(isAffliction) {
        btn.push({
          typeAtk:'affliction',
          target:tgt,
          saveType:dataAtk.save.affliction.type,
          vs:dataAtk.links.pwr === '' ? Number(dataAtk.save.affliction.effet)+Number(dataStr.effet)+Number(dataAtk.save.affliction.defense) : Number(dataAtk.effet)+Number(dataStr.effet)+Number(dataAtk.save.affliction.defense),
        });
      }

      pRollSave.btn = btn;
      pRollSave.dataAtk = JSON.stringify(dataAtk);
      pRollSave.dataStr = JSON.stringify(dataStr);
    }

    if(typeAtk === 'affliction' && dataAtk.weaken) {
      const max = vs-Number(dataAtk.save.affliction.defense);

      await applyWeaken(actor, dataAtk.weaken, margeBrut, max);

      if(dataAtk.exc?.progressivo) await recordWeaken(actor, dataAtk, vs, max);
    } else if(typeAtk === 'affliction') {
      let valueDmg = 0;
      let status = [];
      const degre = marge ? afflictionDegree(actor, dataAtk, marge) : marge;

      if(degre >= 1 && degre <= dataAtk.repeat.affliction.length) {
        status = dataAtk.repeat.affliction[degre-1].status;

        if(isStacked) {
          for(let n = 0;n < degre;n++) {
            valueDmg += dataAtk.repeat.affliction?.[n]?.value ?? 0;
          }
        } else valueDmg = dataAtk.repeat.affliction[degre-1].value;

      } else if(degre > dataAtk.repeat.affliction.length) {
        valueDmg = dataAtk.repeat.affliction[dataAtk.repeat.affliction.length-1].value;
        status = dataAtk.repeat.affliction[dataAtk.repeat.affliction.length-1].status;

        if(isStacked) {
          for(let n = 0;n < degre;n++) {
            valueDmg += dataAtk.repeat.affliction?.[n]?.value ?? 0;
          }
        } else valueDmg = dataAtk.repeat.affliction[dataAtk.repeat.affliction.length-1].value
      }

      // Certains effets (Piège) ne se terminent pas par un test automatique
      if(!dataAtk.noRecover && degre) await recordAffliction(actor, dataAtk, status, vs, degre);

      for(let s of status) {
        let status = await setStatus(actor, s, false);

        if(status) update.push(status);
      }

      blessures[`system.blessure`] = blessure+Number(valueDmg);

      if(update.length > 0) await token.actor.createEmbeddedDocuments("ActiveEffect", update);

      // Condições de grau maior substituem as de grau menor
      if(degre) await replaceLower(actor, dataAtk, degre);
    }

    if(typeAtk === 'dmg') {
      let valueDmg = 0;
      let status = [];

      if(marge >= 1 && marge <= dataAtk.repeat.dmg.length) {
        status = dataAtk.repeat.dmg[marge-1].status;

        if(isStacked) {
          for(let n = 0;n < marge;n++) {
            valueDmg += dataAtk.repeat.dmg?.[n]?.value ?? 0;
          }
        } else valueDmg = dataAtk.repeat.dmg[marge-1].value;

      } else if(marge > dataAtk.repeat.dmg.length) {
        status = dataAtk.repeat.dmg[dataAtk.repeat.affliction.length-1].status;

        if(isStacked) {
          for(let n = 0;n < marge;n++) {
            valueDmg += dataAtk.repeat.dmg?.[n]?.value ?? 0;
          }
        } else valueDmg = dataAtk.repeat.dmg[dataAtk.repeat.affliction.length-1].value;
      }

      for(let s of status) {
        let status = await setStatus(actor, s, false);

        if(status) update.push(status);
      }

      blessures[`system.blessure`] = blessure+Number(valueDmg);

      if(update.length > 0) await token.actor.createEmbeddedDocuments("ActiveEffect", update);
    }

    if(!foundry.utils.isEmpty(blessures) && !isStacked) await token.actor.update(blessures);
    else if(!foundry.utils.isEmpty(blessures) && isStacked) {
      const tgt = token.id;
      flags['mm3e-automated.blessures'] = true;
      flags['mm3e-automated.value'] = blessures['system.blessure'];
      pRollSave.specialBtn = [
        {
          type:'NL',
          label:game.i18n.localize("MM3.DegatsNL"),
          tgt:tgt,
        },
        {
          type:'L',
          label:game.i18n.localize("MM3.DegatsL"),
          tgt:tgt,
        }
      ]
    }
  } else if(typeAtk !== false && typeAtk === 'area' && isSuccess) {

    const isDmg = dataAtk.isDmg;
    const isAffliction = dataAtk.isAffliction;
    const tgt = token.id;
    const saveAffliction = dataAtk.save.affliction.type;
    const saveType = dataAtk.save.dmg.type;
    const dataStr = data.str;
    const btn = [];

    if(isDmg) {
      btn.push({
        typeAtk:'dmg',
        target:tgt,
        saveType:saveType,
        vs:dataAtk.links.pwr === ''
        ? Math.max(Math.floor((Number(dataAtk.save.dmg.effet) / 2) + Number(dataStr.effet) + Number(dataAtk.save.dmg.defense)), 1)
        : Math.max(Math.floor((Number(dataAtk.effet) / 2) + Number(dataStr.effet) + Number(dataAtk.save.dmg.defense)), 1),
      });
    }

    if(isAffliction) {
      btn.push({
        typeAtk:'affliction',
        target:tgt,
        saveType:saveAffliction,
        vs: dataAtk.links.pwr === ''
          ? Math.max(Math.floor((Number(dataAtk.save.affliction.effet) / 2) + Number(dataStr.effet) + Number(dataAtk.save.affliction.defense)), 1)
          : Math.max(Math.floor((Number(dataAtk.effet) / 2) + Number(dataStr.effet) + Number(dataAtk.save.affliction.defense)), 1),
      });
    }

    pRollSave.btn = btn;
    pRollSave.dataAtk = JSON.stringify(dataAtk);
    pRollSave.dataStr = JSON.stringify(dataStr);

    // Área de Percepção: quem passa no teste não sofre nada.
    if(dataAtk.area?.forma === 'percepcao') {
      pRollSave.btn = [];
      pRollSave.text = game.i18n.format('MM3.AREA.NaoAfetado', {name:actor.name});
    }
  }

  const saveMsgData = {
    speaker: {
      actor: actor?.id || null,
      token: actor?.token?.id || null,
      alias: actor?.name || null,
    },
    style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    rolls:[save],
    content: await renderTemplate('systems/mm3e-automated/templates/roll/std.html', pRollSave),
    sound: CONFIG.sounds.dice
  };
  saveMsgData.flags = flags;
  const rMode = game.settings.get("core", "rollMode");
  const msgDataSave = ChatMessage.applyRollMode(saveMsgData, rMode);

  await ChatMessage.create(msgDataSave, {
    rollMode:rMode
  });
}

//ROLL ATTAQUE AVEC CIBLE
export async function rollAtkTgt(actor, name, score, data, tgt, dataKey={}) {
  if(tgt === undefined) return;
  if(blockedAlone(actor, data.attaque)) return;

  const stamp = groupStamp(actor, data.attaque);
  const optDices = getDices();
  const token = canvas.scene.tokens.find(token => token.id === tgt);
  // Capangas são atacados com teste de rotina: 10 no lugar do d20
  const routine = routineAttack(actor, token?.actor);
  const dicesBase = routine ? '10' : optDices.dices;
  const dicesFormula = routine ? '10' : optDices.formula;
  const alt = dataKey?.alt ?? false;

  let ask = false;
  let mod = 0;

  // Ataque à distância: penalidade pelo alcance médio/longo, recusado além do alcance longo
  const reach = await attackRange(actor, data.attaque, token);

  if(!reach) return;

  const used = await useModifiers(actor, data.attaque);

  if(!used.ok) return;

  // Caído (atacante ou alvo)
  const extras = extrasOf(actor, data.attaque);
  const hidden = attackCover(actor, token?.actor, data.attaque);
  // Multiataque em vários alvos: cada ataque sofre o número de alvos como penalidade
  const spread = extras.multi && game.user.targets.size > 1 ? game.user.targets.size : 0;
  let total = score+await attackBonus(actor)+used.bonus+proneMod(actor, token?.actor, data.attaque)+hidden.mod+reach.mod-spread;

  if(spread) hidden.note += ` (${game.i18n.localize('MM3.EXTRAS.Multiataque')} -${spread})`;
  if(reach.note) hidden.note += reach.note;
  if(routine) hidden.note += ` (${minionNotes.routine()})`;

  if(alt) {
    ask = await dialogAsk({mod:alt});

    mod = ask?.mod ?? 0;
  }

  const dataCbt = data.attaque;
  const dataStr = data.strategie;
  const roll = new Roll(`${dicesBase} + ${total} + ${dataStr.attaque} + ${mod}`);
  await roll.evaluate();

  const tokenActor = token?.actor ?? {};
  const tokenData = tokenActor?.system ?? {ddparade:0, ddesquive:0};
  const resultDie = roll.total-total-dataStr.attaque;
  // Veículos e quartéis-generais são objetos: só fazem teste de Resistência.
  const objet = isObject(tokenActor);
  const parade = objet ? objectDefense(tokenActor) : Number(tokenData.ddparade);
  const esquive = objet ? objectDefense(tokenActor) : Number(tokenData.ddesquive);
  const robustesse = objet ? objectToughness(tokenActor)+10 : Number(tokenData.defense.robustesse.total)+10;
  const vigueur = objet ? objectDefense(tokenActor) : Number(tokenData.defense.vigueur.total)+10;
  const volonte = objet ? objectDefense(tokenActor) : Number(tokenData.defense.volonte.total)+10;
  const sCritique = critThreshold(actor, dataCbt);
  const noCrit = dataCbt.settings.nocrit || immuneCritical(tokenActor) || minionNoCrit(actor, tokenActor) || routine;
  const isArea = dataCbt?.area?.has ?? false;
  const defpassive = dataCbt?.save.passive?.type ?? 'parade';
  const isDmg = dataCbt.isDmg;
  const isAffliction = dataCbt.isAffliction;
  const saveAffliction = dataCbt.save.affliction.type;
  const saveType = dataCbt.save.dmg.type;
  const areaBase = parseInt(dataCbt?.area?.esquive ?? 0);

  let ddDefense = 0;
  let traType = "";
  let formula = mod === 0 ? `${dicesFormula} + ${total} + ${dataStr.attaque}` : `${dicesFormula} + ${total} + ${dataStr.attaque} + ${mod}`

  switch(defpassive) {
    case 'parade':
      ddDefense = parade;
      traType = game.i18n.localize("MM3.DEFENSE.DDParade");
      break;

    case 'robustesse':
      ddDefense = robustesse;
      traType = game.i18n.localize("MM3.DEFENSE.Robustesse");
      break;

    case 'vigueur':
      ddDefense = vigueur;
      traType = game.i18n.localize("MM3.DEFENSE.Vigueur");
      break;

    case 'volonte':
      ddDefense = volonte;
      traType = game.i18n.localize("MM3.DEFENSE.Volonte");
      break;

    default:
      ddDefense = esquive;
      traType = game.i18n.localize("MM3.DEFENSE.DDEsquive");
      break;
  }

  let result = {
    hit:roll.total >= ddDefense && resultDie !== 1 ? true : false,
    crit:resultDie >= critThreshold(actor, dataCbt) && !noCrit ? true : false,
  };

  // Acerto contra alvo Indefeso conta como crítico.
  if(result.hit && !noCrit && defenseless(tokenActor)) result.crit = true;
  let pRoll = {};
  let attackData = null;

  if(result.hit || result.crit) {
    let dSuccess = Math.floor(((roll.total - ddDefense)/5))+1;

    let btn = [];

    if(isArea && !objet) {
      btn.push({
        typeAtk:'area',
        target:tgt,
        saveType:dataCbt.area?.defesa && dataCbt.area.defesa !== 'nenhuma' ? dataCbt.area.defesa : 'esquive',
        vs:10+Number(areaBase)+Number(dataCbt.effet)+Number(dataStr.effet),
      });
    } else if(isDmg && isAffliction) {
      if(objet) {
        if(saveType === 'robustesse') {
          btn.push({
            typeAtk:'dmg',
            target:tgt,
            saveType:saveType,
            vs:Number(dataCbt.save.dmg.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense),
          });
        }

        if(saveAffliction === 'robustesse') {
          btn.push(
          {
              typeAtk:'affliction',
              target:tgt,
              saveType:saveAffliction,
              vs:Number(dataCbt.save.affliction.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense),
          });
        }
      } else {
        btn.push({
          typeAtk:'dmg',
          target:tgt,
          saveType:saveType,
          vs:Number(dataCbt.save.dmg.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense),
        },
        {
          typeAtk:'affliction',
          target:tgt,
          saveType:saveAffliction,
          vs:Number(dataCbt.save.affliction.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense),
        });
      }
    } else if(isDmg && (!objet || saveType === 'robustesse')) {
      btn.push({
        typeAtk:'dmg',
        target:tgt,
        saveType:saveType,
        vs:dataCbt.links.pwr === "" && dataCbt.links.ability === "" ? Number(dataCbt.save.dmg.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense) : Number(dataCbt.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense),
      });
    } else if(isAffliction && (!objet || saveAffliction === 'robustesse')) {
      btn.push({
        typeAtk:'affliction',
        target:tgt,
        saveType:saveAffliction,
        vs:dataCbt.links.pwr === "" && dataCbt.links.ability === ""  ? Number(dataCbt.save.affliction.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense) : Number(dataCbt.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense),
      });
    }

    // Multiataque num só alvo: CD maior conforme os graus de sucesso
    const bonus = extras.multi && !spread && !isArea ? multiBonus(dSuccess) : 0;

    for(const b of btn) if(b.typeAtk !== 'area') b.vs += bonus;

    // Maestria em Arremesso
    const thrown = thrownBonus(actor, dataCbt);

    for(const b of btn) if(b.typeAtk === 'dmg') b.vs += thrown;

    const atkJson = JSON.stringify({...dataCbt, extras:extras, multiBonus:bonus, ...stamp});

    pRoll = {
      flavor:(name === "" ? " - " : `${name}`)+hidden.note+(bonus ? ` (${game.i18n.localize('MM3.EXTRAS.Multiataque')}: ${game.i18n.localize('MM3.ROLL.DD')} +${bonus})` : ''),
      tooltip:await roll.getTooltip(),
      formula:formula,
      result:roll.total,
      isCombat:true,
      isSuccess:true,
      defense:ddDefense,
      isCritique:resultDie >= sCritique && !noCrit ? true : false,
      degreSuccess:dSuccess,
      type:traType,
      text:dataCbt.text,
      tgtName:token.actor.name,
      dataAtk:atkJson,
      dataStr:JSON.stringify(dataStr),
      btn:btn,
    };

    await afterEffect(actor, {extras:extras, name:name, btn:btn, atk:atkJson, str:pRoll.dataStr, target:tgt});
    attackData = {hit:true, atk:atkJson, btn:btn, degrees:dSuccess};
  } else {
    attackData = {hit:false, atk:JSON.stringify({...dataCbt, extras:extras, ...stamp}), btn:[]};
    pRoll = {
      flavor:`${name}`+hidden.note,
      tooltip:await roll.getTooltip(),
      formula:formula,
      result:roll.total,
      isCombat:true,
      isSuccess:false,
      defense:ddDefense,
      type:traType,
      text:dataCbt.text,
      tgtName:token.name,
    };
  }

  const rollMsgData = {
    user: game.user.id,
    speaker: {
      actor: actor?.id || null,
      token: actor?.token?.id || null,
      alias: actor?.name || null,
    },
    style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    rolls:[roll],
    content: await renderTemplate('systems/mm3e-automated/templates/roll/std.html', pRoll),
    sound: CONFIG.sounds.dice
  };
  const rMode = game.settings.get("core", "rollMode");
  // Para os botões das vantagens; a pontuação vai sem as circunstâncias deste alvo
  rollMsgData.flags = {'mm3e-automated':{ataque:{
    ...attackData,
    actor:actor.uuid,
    target:tgt,
    name:name,
    str:JSON.stringify(dataStr),
    total:roll.total,
    score:total+Number(dataStr.attaque)+mod-proneMod(actor, token?.actor, data.attaque)-hidden.mod,
  }}};
  const msgData = ChatMessage.applyRollMode(rollMsgData, rMode);

  await ChatMessage.create(msgData, {
    rollMode:rMode
  });

  // Ligado: os demais efeitos chegam juntos, sem novo teste de ataque
  if(attackData.hit) await postLinked(actor, {atk:dataCbt, str:dataStr, target:tgt, objet:objet, group:stamp.ligadoGroup});

  return result;
}

//ROLL AVEC CIBLE
export async function rollTgt(actor, name, data, tgt) {
  if(tgt === undefined) return;
  if(blockedAlone(actor, data.attaque)) return;

  const stamp = groupStamp(actor, data.attaque);
  const actTgt = canvas.scene.tokens.find(token => token.id === tgt);
  const dataCbt = data.attaque;
  const dataStr = data.strategie;
  const isDmg = dataCbt.isDmg;
  const isAffliction = dataCbt.isAffliction;
  const isArea = dataCbt?.area?.has ?? false;
  const saveAffliction = dataCbt.save.affliction.type;
  const saveType = dataCbt.save.dmg.type;
  const areaBase = parseInt(dataCbt?.area?.esquive ?? 0);

  // Área não precisa mirar; os demais efeitos sem ataque precisam.
  const extras = extrasOf(actor, dataCbt);

  if(!isArea && !extras.indirect && !await canTarget(actor, actTgt?.actor)) return;

  // Efeito à distância sem teste de ataque: só vale até o alcance longo (área já limita a origem)
  if(!isArea && !await attackRange(actor, dataCbt, actTgt, false)) return;

  const used = await useModifiers(actor, dataCbt);

  if(!used.ok) return;

  let pRoll = {};

  let btn = [];

  // Área sem defesa: o efeito vem inteiro, direto nos botões de dano/aflição.
  const areaDefesa = dataCbt?.area?.defesa ?? 'esquive';
  const areaSave = isArea && areaDefesa !== 'nenhuma';

  if(areaSave) {
    btn.push({
      typeAtk:'area',
      target:tgt,
      saveType:areaDefesa,
      vs:dataCbt.pwr === "" ? Number(areaBase)+Number(dataStr.effet) : 10+Number(areaBase)+Number(dataCbt.effet)+Number(dataStr.effet),
    });
  }

  if(isDmg && !areaSave) {
    btn.push({
      typeAtk:'dmg',
      target:tgt,
      saveType:saveType,
      vs:dataCbt.pwr === "" ? Number(dataCbt.save.dmg.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense) : Number(dataCbt.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense),
    });
  }

  if(isAffliction && !areaSave) {
    btn.push({
      typeAtk:'affliction',
      target:tgt,
      saveType:saveAffliction,
      vs:dataCbt.pwr === "" ? Number(dataCbt.save.affliction.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense) : Number(dataCbt.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense),
    });
  }

  pRoll = {
    flavor:name === "" ? " - " : `${name}`,
    isCombat:true,
    isSuccess:true,
    text:dataCbt.text,
    tgtName:actTgt.name,
    dataAtk:JSON.stringify({...dataCbt, extras:extras, ...stamp}),
    dataStr:JSON.stringify(dataStr),
    btn:btn
  };

  await afterEffect(actor, {extras:extras, name:name, btn:btn, atk:pRoll.dataAtk, str:pRoll.dataStr, target:tgt});

  const rollMsgData = {
    user: game.user.id,
    speaker: {
      actor: actor?.id || null,
      token: actor?.token?.id || null,
      alias: actor?.name || null,
    },
    style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    content: await renderTemplate('systems/mm3e-automated/templates/roll/std.html', pRoll),
    sound: CONFIG.sounds.dice
  };

  const rMode = game.settings.get("core", "rollMode");
  const msgData = ChatMessage.applyRollMode(rollMsgData, rMode);

  await ChatMessage.create(msgData, {
    rollMode:rMode
  });

  await postLinked(actor, {atk:dataCbt, str:dataStr, target:tgt, objet:isObject(actTgt?.actor), group:stamp.ligadoGroup});
}

//ROLL SANS JET D'ATTAQUE
export async function rollWAtk(actor, name, data) {
  if(blockedAlone(actor, data.attaque)) return;

  const dataCbt = data.attaque;
  const dataStr = data.strategie;

  const pRoll = {
    flavor:name === "" ? " - " : `${name}`,
    effet:'',
    text:dataCbt.text
  };

  if(dataCbt.isDmg && dataCbt.links.pwr === '') pRoll.effet += Number(dataCbt.save.dmg.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense);
  else if(dataCbt.isDmg && !dataCbt.isAffliction) pRoll.effet += Number(dataCbt.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense);
  else if(dataCbt.isDmg) pRoll.effet += Number(dataCbt.save.dmg.effet)+Number(dataStr.effet)+Number(dataCbt.save.dmg.defense);

  if(pRoll.effet !== '') pRoll.effet += ` / `

  if(dataCbt.isAffliction && dataCbt.links.pwr === '') pRoll.effet += Number(dataCbt.save.affliction.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense);
  else if(dataCbt.isAffliction && !dataCbt.isDmg) pRoll.effet += Number(dataCbt.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense);
  else if(dataCbt.isAffliction) pRoll.effet += Number(dataCbt.save.affliction.effet)+Number(dataStr.effet)+Number(dataCbt.save.affliction.defense);

  const rollMsgData = {
    user: game.user.id,
    speaker: {
      actor: actor?.id || null,
      token: actor?.token?.id || null,
      alias: actor?.name || null,
    },
    style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    content: await renderTemplate('systems/mm3e-automated/templates/roll/std.html', pRoll),
    sound: CONFIG.sounds.dice
  };

  const rMode = game.settings.get("core", "rollMode");
  const msgData = ChatMessage.applyRollMode(rollMsgData, rMode);

  await ChatMessage.create(msgData, {
    rollMode:rMode
  });
}

//ROLL ATTAQUE
export async function rollAtk(actor, name, score, data, dataKey={}) {
  if(blockedAlone(actor, data.attaque)) return;

  const optDices = getDices();
  const dicesBase = optDices.dices;
  const dicesFormula = optDices.formula;

  const dataCbt = data.attaque;
  const dataStr = data.strategie;
  const noCrit = dataCbt.settings.nocrit ? true : false;
  const alt = dataKey?.alt ?? false;

  let ask = false;
  let mod = 0;
  const used = await useModifiers(actor, data.attaque);

  if(!used.ok) return;

  const hidden = attackCover(actor, null, data.attaque);
  let total = score+await attackBonus(actor)+used.bonus+proneMod(actor, null, data.attaque)+hidden.mod;

  if(alt) {
    ask = await dialogAsk({mod:alt});

    mod = ask?.mod ?? 0;
  }

  let formula = mod === 0 ? `${dicesFormula} + ${total} + ${dataStr.attaque}` : `${dicesFormula} + ${total} + ${dataStr.attaque} + ${mod}`;
  let fRoll = mod === 0 ? `${dicesBase} + ${total} + ${dataStr.attaque}` : `${dicesBase} + ${total} + ${dataStr.attaque} + ${mod}`;

  const roll = new Roll(fRoll);
  await roll.evaluate();

  const resultDie = roll.total-total-dataStr.attaque;

  const pRoll = {
    flavor:(name === "" ? " - " : `${name}`)+hidden.note,
    tooltip:await roll.getTooltip(),
    formula:formula,
    result:roll.total,
    isCritique:resultDie >= critThreshold(actor, dataCbt) && !noCrit ? true : false,
    effet:Number(dataCbt.effet)+Number(dataStr.effet)+Number(dataCbt.basedef),
    text:dataCbt.text
  };

  const rollMsgData = {
    user: game.user.id,
    speaker: {
      actor: actor?.id || null,
      token: actor?.token?.id || null,
      alias: actor?.name || null,
    },
    style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    rolls:[roll],
    content: await renderTemplate('systems/mm3e-automated/templates/roll/std.html', pRoll),
    sound: CONFIG.sounds.dice
  };

  const rMode = game.settings.get("core", "rollMode");
  const msgData = ChatMessage.applyRollMode(rollMsgData, rMode);

  await ChatMessage.create(msgData, {
    rollMode:rMode
  });
}

//ROLL POUVOIR
export async function rollPwr(actor, id, dataKey={}) {
  if(!await canAct(actor, `pwr:${id}`)) return;

  const optDices = game.settings.get("mm3e-automated", "typeroll");
  const pwr = actor.items.filter(item => item.id === id)[0];
  let token = canvas.tokens.placeables.find(t=>t.actor.id == actor.id);
  await Hooks.call('rollPower', pwr, token)
  const type = pwr.system.special;

  const rang = type === 'dynamique' ? actor.system.pwr[id].cout.rang : pwr.system.cout.rang;
  const name = pwr.name;
  const baseCrit = optDices === '3D6' ? 18 : 20;
  const alt = dataKey?.alt ?? false;
  let dices = `1D20`;
  let fDices = optDices === '3D20' ? '3D20' : '1D20';

  if(optDices === '3D20') dices = '3D20dldh';
  else if(optDices === '3D6') dices = '3D6';

  let ask = false;
  let mod = 0;

  if(alt) {
    ask = await dialogAsk({mod:alt});

    mod = ask?.mod ?? 0;
  }

  // O bônus de esforço extra também vale para testes de poder
  mod = Number(mod)+(Number(actor.getFlag('mm3e-automated', 'esforcoBonus')) || 0);

  const formula = mod === 0 ? `${fDices} + ${rang}` : `${fDices} + ${rang} + ${mod}`;
  const fRoll = mod === 0 ? `${dices} + ${rang}` : `${dices} + ${rang} + ${mod}`;
  const roll = new Roll(fRoll);
  await roll.evaluate();
  const resultDie = roll.total-rang-mod;

  const pRoll = {
    flavor:`${name}`,
    tooltip:await roll.getTooltip(),
    formula:formula,
    result:roll.total,
    isCritique:resultDie >= baseCrit ? true : false,
    action:pwr.system.action,
    portee:pwr.system.portee,
    duree:pwr.system.duree,
    descripteurs:Object.keys(pwr.system.descripteurs).length === 0 ? false : pwr.system.descripteurs,
    description:pwr.system.notes,
    effet:pwr.system.effets
  };

  const rollMsgData = {
    user: game.user.id,
    speaker: {
      actor: actor?.id || null,
      token: actor?.token?.id || null,
      alias: actor?.name || null,
    },
    style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    rolls:[roll],
    content: await renderTemplate('systems/mm3e-automated/templates/roll/pwr.html', pRoll),
    sound: CONFIG.sounds.dice
  };

  const rMode = game.settings.get("core", "rollMode");
  const msgData = ChatMessage.applyRollMode(rollMsgData, rMode);

  await ChatMessage.create(msgData, {
    rollMode:rMode
  });
}

export async function sendInChat(actor, itm) {
  let rank = 0;
  let labelrank = '';

  switch(itm.type) {
    case 'talent':
      labelrank = game.i18n.localize("MM3.Rang");
      rank = itm.system.rang;
      break;

    case 'equipement':
      labelrank = game.i18n.localize("MM3.Cout");
      rank = itm.system.cout;
      break;
  }

  const pData = {
    flavor:`${itm.name}`,
    labelrank:`${labelrank}`,
    rank:`${rank}`,
    description:`${itm.system.description}`
  };

  const msgData = {
    user: game.user.id,
    speaker: {
      actor: actor?.id || null,
      token: actor?.token?.id || null,
      alias: actor?.name || null,
    },
    style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    content: await renderTemplate('systems/mm3e-automated/templates/roll/msgdata.html', pData),
    sound: CONFIG.sounds.dice
  };

  const rMode = game.settings.get("core", "rollMode");
  await ChatMessage.create(msgData, {
    rollMode:rMode
  });
}

const metric = {
  "-5":"0.15",
  "-4":"0.50",
  "-3":"1",
  "-2":"2",
  "-1":"4",
  "0":"8",
  "1":"16",
  "2":"32",
  "3":"64",
  "4":"125",
  "5":"250",
  "6":"500",
  "7":"1000",
  "8":"2000",
  "9":"4000",
  "10":"8000",
  "11":"16000",
  "12":"32000",
  "13":"64000",
  "14":"125000",
  "15":"250000",
  "16":"500000",
  "17":"1000000",
  "18":"2000000",
  "19":"4000000",
  "20":"8000000",
  "21":"16000000",
  "22":"32000000",
  "23":"64000000",
  "24":"125000000",
  "25":"250000000",
  "26":"500000000",
  "27":"1000000000",
  "28":"2000000000",
  "29":"4000000000",
  "30":"8000000000",
};

const imperial = {
  "-5":"0.5",
  "-4":"1",
  "-3":"3",
  "-2":"6",
  "-1":"15",
  "0":"30",
  "1":"60",
  "2":"120",
  "3":"250",
  "4":"500",
  "5":"900",
  "6":"1800",
  "7":"2640",
  "8":"5280",
  "9":"10560",
  "10":"21120",
  "11":"42240",
  "12":"84480",
  "13":"158400",
  "14":"316800",
  "15":"633600",
  "16":"1320000",
  "17":"2640000",
  "18":"5280000",
  "19":"10560000",
  "20":"21120000",
  "21":"42240000",
  "22":"84480000",
  "23":"168960000",
  "24":"337920000",
  "25":"660000000",
  "26":"1320000000",
  "27":"2640000000",
  "28":"5280000000",
  "29":"10560000000",
  "30":"21120000000",
};

export function speedCalc(int) {
  const system = game.settings.get("mm3e-automated", "measuresystem");
  let used = system === 'metric' ? metric : imperial;
  let result;

  if(int <= 30) result = Number(used[int]);
  if(int > 30) {
    result = Number(used[30]);

    for(let i = 30;i < int;i++) {
      result = result*2;
    }
  }

  return result;
}

export function commonHTML(html, origin, data={}) {
  const hasItm = data?.hasItem ?? false;
  const hasAtk = data?.hasAtk ?? false;
  const hasPwr = data?.hasPwr ?? false;
  const hasStr = data?.hasStr ?? false;
  const hasPP = data?.hasPP ?? false;
  const hasSpd = data?.hasSpd ?? false;
  const hasRoll = data?.hasRoll ?? false;
  const hasAdd = data?.hasAdd ?? false;

  if(hasItm) {
    html.find('.item-edit').click(ev => {
      const header = $(ev.currentTarget).parents(".summary");
      const item = origin.items.get(header.data("item-id"));

      item.sheet.render(true);
    });

    html.find('.item-delete').click(async ev => {
      const header = $(ev.currentTarget).parents(".summary");
      const id = header.data("item-id");
      const item = origin.items.get(id);

      confirm = await deletePrompt(origin, item.name);
      if(!confirm) return;

      origin.update({[`system.pwr.-=${id}}`]:null});

      item.delete();
      header.slideUp(200, () => origin.render(false));
    });
  }

  if(hasAtk) {
    html.find('div.attaque i.editAtk').click(async ev => {
      const target = $(ev.currentTarget);
      const id = target.data('id');
      const edit = new editAtk(origin, id, [
        'typeAtk',
        'skill',
        'pwr',
        'area',
        'noatk',
        'nocrit',
        'baseDef',
        'save',
        'dmg',
        'affliction',
        'modAtk',
        'modEff',
        'defpassive',
        'ability',
      ]).handleDialog();
    });
  }

  if(hasPwr) {
    html.find('div.lPouvoirs select.link').change(async ev => {
      const target = $(ev.currentTarget);
      const header = target.parents(".summary");
      const cout = target.data('cout')-1;
      const val = target.val();

      if(val === '') origin.items.get(header.data("item-id")).update({[`system.link`]:val});
      else {
        const toLink = origin.items.get(val);
        const isDynamique = toLink.system.special === 'dynamique' ? true : false;
        const coutTotal = isDynamique ? toLink.system.cout.totalTheorique-1 : toLink.system.cout.total;

        if(val === 'principal') origin.items.get(header.data("item-id")).update({[`system.link`]:val});
        else if(coutTotal >= cout) origin.items.get(header.data("item-id")).update({[`system.link`]:val});
        else {
          const mine = origin.items.get(header.data("item-id"));

          ui.notifications.warn(game.i18n.format('MM3.REGRAS.AlternativoCaro', {name:mine.name}));
          mine.update({[`system.link`]:''});
          target.val('');
        }
      }
    });

    html.find('a.rollPwr').click(async ev => {
      const target = $(ev.currentTarget);
      const id = target.data('id');
      const hasShift = ev.shiftKey;
      const hasAlt = ev.altKey;

      rollPwr(origin, id, {shift:hasShift, alt:hasAlt});
    });
  }

  if(hasStr) {
    html.find('a.resetStrategie').click(async ev => {
      const update = {}

      update[`system.strategie`] = {
        'attaqueoutrance':{
          'attaque':0,
          'defense':0,
        },
        'attaquedefensive':{
          'attaque':0,
          'defense':0,
        },
        'attaqueprecision':{
          'attaque':0,
          'effet':0,
        },
        'attaquepuissance':{
          'attaque':0,
          'effet':0,
        },
        'etats':{
          'attaque':0,
          'effet':0,
        },
      };

      origin.update(update);
    });

    html.find('div.range a.str').click(async ev => {
      const target = $(ev.currentTarget);
      const type = target.data('type');
      const value = parseInt(target.data('value'));
      const update = {}
      update[type] = value;

      origin.update(update);
    });
  }

  if(hasPP) {
    html.find('div.totalpp summary').click(async ev => {
      const target = $(ev.currentTarget);
      const value = target.data('value') ? false : true;

      origin.update({[`system.${data.ppName}.opened`]:value})
    });
  }

  if(hasSpd) {
    html.find('a.selectspeed').click(async ev => {
      const target = $(ev.currentTarget);
      const id = target.data('id');

      setSpeed(origin, id);
    });
  }

  if(hasRoll) {
    html.find('a.roll').click(async ev => {
      if (ev.target.localName !== "input"){
      const target = $(ev.currentTarget);
      const type = target.data('type');
      const name = target.data('name');
      const id = target.data('id');
      const strattaque = target.data('strattaque');
      const streffet = target.data('streffet');

      // Quem está Atordoado, Incapacitado etc. não age (o teste de defesa continua livre).
      if(type !== 'defense' && !await canAct(origin, [type, name, id].join(':'))) return;

      const atk = game.mm3.getAtk(origin, id)?.data ?? {noAtk:true};
      const hasShift = ev.shiftKey;
      const hasAlt = ev.altKey;
      const isArea = atk?.area?.has ?? false;
      let total = Number(target.data('total'));

      let token = canvas.tokens.placeables.filter(token => token.actor === origin)[0];
      await Hooks.call('rollAttack', atk, token)
      if(isArea == true && game.waitForTemplatePlacementLater){ //the only way to wait for  mm3e-better-attacks to be finish targeting only runs if that module is installed
        await game.waitForTemplatePlacementLater();
      } else if(isArea && type === 'attaque') {
        // Área: posiciona no grid e cada alvo faz o teste de defesa, sem teste de ataque.
        const area = await prepareArea(origin, atk, token);

        if(!area) return;

        const data = {attaque:area.atk, strategie:{attaque:strattaque, effet:streffet}};

        if(area.targets.length) for(const t of area.targets) await rollTgt(origin, name, data, t);
        else rollWAtk(origin, name, data);

        return;
      }
      const tgt = game.user.targets.ids[0];

      if(type === 'attaque' && tgt !== undefined && atk.settings.noatk) {
        for(let t of game.user.targets.ids) {
          rollTgt(origin, name, {attaque:atk, strategie:{attaque:strattaque, effet:streffet}}, t);
        }
      } else if(type === 'attaque' && tgt !== undefined && !atk.settings.noatk) {
        for(let t of game.user.targets.ids) {
          rollAtkTgt(origin, name, total, {attaque:atk, strategie:{attaque:strattaque, effet:streffet}}, t, {alt:hasAlt});
        }
      } else if(type === 'attaque' && tgt === undefined && !atk.settings.noatk) rollAtk(origin, name, total, {attaque:atk, strategie:{attaque:strattaque, effet:streffet}}, {alt:hasAlt});
      else if(type === 'attaque' && atk.settings.noatk) rollWAtk(origin, name, {attaque:atk, strategie:{attaque:strattaque, effet:streffet}});
      else if(['competence', 'caracteristique'].includes(type) && hasUses(origin, target.data('what'))) openSkill(origin, target.data('what'), name, total, {shift:hasShift, alt:hasAlt});
      else rollStd(origin, name, total, {shift:hasShift, alt:hasAlt});
    }
    });

  }

  if(hasAdd) {
    html.find('a.add').click(async ev => {
      const target = $(ev.currentTarget);
      const type = target.data('type');
      const what = target.data('what');

      const update = {};

      switch(type) {
        case 'complications':
          const dataComplication = Object.keys(origin.system.complications);
          const maxKeysComplication = dataComplication.length ? Math.max(...dataComplication) : 0;

          origin.update({[`system.complications.${maxKeysComplication+1}`]:{
            label:"",
            description:""
          }});
          break;

        case 'competence':
          const comp = origin.system.competence[what];
          const dataComp = Object.keys(comp.list);
          const maxKeysComp = dataComp.length > 0 ? Math.max(...dataComp) : 0;
          const modele = comp.modele;
          update[`system.competence.${what}.list.${maxKeysComp+1}`] = foundry.utils.mergeObject(modele, {_id:foundry.utils.randomID()});

          origin.update(update);
          break;

        case 'attaque':
          const attaque = origin.system?.attaque || {};
          const dataAttaque = Object.keys(attaque);
          const maxKeysAtt = dataAttaque.length > 0 ? Math.max(...dataAttaque) : 0;

          update[`system.attaque.${maxKeysAtt+1}`] = foundry.utils.mergeObject(foundry.utils.deepClone(CONFIG.MM3.StdAtk), {
            _id:foundry.utils.randomID(),
            label:game.i18n.localize('MM3.Adefinir'),
          });

          origin.update(update);
          break;

        case 'vitesse':
          const vitesse = origin.system?.vitesse.list || {};
          const dataLength = Object.keys(vitesse).length;

          update[`system.vitesse.list.v${dataLength+1}`] = {
            'canDel':true,
            'label':"",
            'rang':0,
            'round':0,
            'kmh':0
          }

          origin.update(update);
          break;
      }
    });

    html.find('i.delete').click(async ev => {
      const target = $(ev.currentTarget);
      const type = target.data('type');
      const id = target.data('id');
      const what = target.data('what');
      const update = {};
      const getOrigin = origin.token === null ? origin : origin.token.actor;

      let confirm;
      let label;

      switch(type) {
        case 'complications':
          confirm = await deletePrompt(origin, origin.system.complications[id].label);
          if(!confirm) return;

          getOrigin.update({[`system.complications.-=${id}`]:null});
          break;

        case 'competence':
          if(what === 'combatcontact' || what === 'combatdistance') {
            const attaque = origin.system?.attaque || {};
            const keys = Object.keys(attaque);
            const indexAtt = keys.findIndex(key => {
              const item = attaque[key];
              return item.type === what && item.id === id;
            });

            label = origin.system.competence[what].list[id].label;

            if(indexAtt !== -1) update[`system.attaque.-=${keys[indexAtt]}`] = null;

            update[`system.competence.${what}.list.-=${id}`] = null;
          }
          else {
            label = origin.system.competence[what].list[id].label;

            update[`system.competence.${what}.list.-=${id}`] = null;
          }

          confirm = await deletePrompt(origin, label);
          if(!confirm) return;

          getOrigin.update(update);
          break;

        case 'attaque':
          confirm = await deletePrompt(origin, origin.system.attaque[id].label);
          if(!confirm) return;

          update[`system.attaque.-=${id}`] = null;

          getOrigin.update(update);
          break;

        case 'vitesse':
          confirm = await deletePrompt(origin, origin.system.vitesse.list[id]?.label ?? game.i18n.localize('MM3.Vitesse'));
          if(!confirm) return;

          update[`system.vitesse.list.-=${id}`] = null;

          if(origin.system.vitesse.list[id].selected) update[`system.vitesse.list.base.selected`] = true;

          getOrigin.update(update);
          break;
      }
    });
  }

  html.find('a.sendInfos').click(async ev => {
    const header = $(ev.currentTarget).parents(".summary");
    const actor = origin;
    const item = actor.items.get(header.data("item-id"));

    sendInChat(actor, item);
  });
}

export function getDataSubSkill(actor, skill, id) {
  const data = actor.system;
  let foundSkill = null;

  if(skill === 'other') return foundSkill;

  for (let key in data.competence[skill].list) {
      let obj = data.competence[skill].list[key];

      if (obj._id === id) {
        foundSkill = obj;
          break;
      }
  }

  return foundSkill;
}

export function getAtk(actor, id) {
  const data = actor.system;
  let foundAtk = null;

  for (let key in data.attaque) {
      let obj = data.attaque[key];

      if (obj._id === id) {
        foundAtk = {
          key:key,
          data:obj
        };
          break;
      }
  }

  return foundAtk;
}

export async function setStatus(actor, statusId, autoAdd=true) {
  const version = game.version.split('.')[0];
  let status = CONFIG.statusEffects.find((se) => se.id === statusId);
  let changes = status?.changes ?? false
  let hasCondition = false;
  let update = undefined;

  if(version < 11) {
    hasCondition = hasStatus(actor, statusId);

    if(!hasCondition) {
      update = {
        name: game.i18n.localize(status.label),
        label: game.i18n.localize(status.label),
        icon: status.icon,
        "flags.core.statusId":status.id,
      };

      if(changes !== false) update['changes'] = changes;
    }
  } else {
    hasCondition = hasStatus(actor, statusId);

    if(!hasCondition) {
      update = {
        name: game.i18n.localize(status.label),
        label: game.i18n.localize(status.label),
        icon: status.icon,
        statuses:[status.id]
      };

      if(changes !== false) update['changes'] = changes;
    }
  }

  if(update !== undefined) {
    if(Object.entries(update).length > 0 && autoAdd) {
      await actor.createEmbeddedDocuments("ActiveEffect", [update]);
    }
  }

  return update;
}

export async function deleteStatus(actor, statusId) {
  const version = game.version.split('.')[0];

  if(version < 11) {
    const existingEffects = actor.effects.filter((effect) => effect.flags.core?.statusId === statusId);

    for (const effect of existingEffects) {
        await effect.delete();
    }
  } else {
    const existingEffects = actor.effects.filter((effect) => effect.statuses.has(statusId));

    for (const effect of existingEffects) {
        await effect.delete();
    }
  }
}

export function getStatusData(statusId) {
  const version = game.version.split('.')[0];
  let status = CONFIG.statusEffects.find((se) => se.id === statusId);
  let changes = status?.changes ?? false
  let update = undefined;

  if(version < 11) {
    update = {
      name: game.i18n.localize(status.label),
      label: game.i18n.localize(status.label),
      icon: status.icon,
      "flags.core.statusId":status.id,
    };

    if(changes !== false) update['changes'] = changes;
  } else {
    update = {
      name: game.i18n.localize(status.label),
      label: game.i18n.localize(status.label),
      icon: status.icon,
      statuses:[status.id]
    };

    if(changes !== false) update['changes'] = changes;
  }

  return update;
}

export function hasStatus(actor, statusId) {
  const version = game.version.split('.')[0];
  let hasCondition = false;
  if(version < 11) {
    hasCondition = actor.effects.find((effect) => effect.flags?.core?.statusId === statusId);
  } else {
    hasCondition = actor.effects.find((effect) => effect.statuses.has(statusId))
  }

  return hasCondition;
}

export function setSpeed(actor, speedId) {
  const data = actor.system.vitesse.list;

  let update = {};

  for(let v in data) {
    update[`system.vitesse.list.${v}.selected`] = false;
  }

  update[`system.vitesse.list.${speedId}.selected`] = true;

  actor.update(update);
}

export function normalizeData(actor, force=false) {
  const ownership = actor.ownership?.[game.user] ?? 0;

  if(game.user.isGM || actor.ownership.default === 3 || ownership === 3) {
    const type = actor.type;
    const data = actor.system;
    const atk = data.attaque;
    const versioning = data?.version ?? 0;

    let update = {};
    let hasId;
    let rand;
    let listDistance = [];
    let listContact = [];
    let listAtk = [];

    if(versioning < 1 || force === true) {
      if(type === 'personnage') {
        const contact = data.competence.combatcontact.list;
        const distance = data.competence.combatdistance.list;

        for(let cc in contact) {
          let dataCc = contact[cc];
          hasId = dataCc?._id ?? false;

          if(hasId === false) {
            rand = foundry.utils.randomID();

            update[`system.competence.combatcontact.list.${cc}._id`] = rand;

            listContact.push({
              id:cc,
              _id:rand,
            });
          }
        }

        for(let rc in distance) {
          let dataRc = distance[rc];
          hasId = dataRc?._id ?? false;

          if(hasId === false) {
            rand = foundry.utils.randomID();

            update[`system.competence.combatdistance.list.${rc}._id`] = rand;

            listDistance.push({
              id:rc,
              _id:rand,
            });
          }
        }
      }

      for(let i = 0;i < Object.values(atk).length; i++) {
        let dataAtk = Object.values(atk)[i];
        hasId = dataAtk?._id ?? false

        if(hasId === false) {
          rand = foundry.utils.randomID();

          update[`system.attaque.${Object.keys(atk)[i]}._id`] = rand;

          listAtk.push({
            id:i,
            _id:rand,
            type:dataAtk.type,
          });
        }

        update[`system.attaque.${Object.keys(atk)[i]}.links.skill`] = dataAtk?.skill ?? '';
        update[`system.attaque.${Object.keys(atk)[i]}.links.pwr`] = dataAtk?.pwr ?? '';
        update[`system.attaque.${Object.keys(atk)[i]}.settings.nocrit`] = dataAtk?.noCrit ?? false;
        update[`system.attaque.${Object.keys(atk)[i]}.isAffliction`] = dataAtk?.isAffliction ?? false;
        update[`system.attaque.${Object.keys(atk)[i]}.isDmg`] = dataAtk?.isDmg ?? false;
        update[`system.attaque.${Object.keys(atk)[i]}.save.affliction.type`] = dataAtk?.saveAffliction ?? 'volonte';
        update[`system.attaque.${Object.keys(atk)[i]}.save.affliction.defense`] = dataAtk?.afflictiondef ?? 10;
        update[`system.attaque.${Object.keys(atk)[i]}.save.affliction.effet`] = dataAtk?.afflictioneffet ?? 10;
        update[`system.attaque.${Object.keys(atk)[i]}.-=edit`] = null;
        update[`system.attaque.${Object.keys(atk)[i]}.repeat.affliction`] = [{
          value:0,
          status:dataAtk?.afflictionechec?.e1 ?? [],
        },
        {
          value:0,
          status:dataAtk?.afflictionechec?.e2 ?? [],
        },
        {
          value:0,
          status:dataAtk?.afflictionechec?.e3 ?? [],
        },
        {
          value:0,
          status:dataAtk?.afflictionechec?.e3 ?? [],
        }];
        update[`system.attaque.${Object.keys(atk)[i]}.repeat.dmg`] = [{
          value:0,
          status:dataAtk?.afflictionechec?.e1 ?? [],
        },
        {
          value:0,
          status:dataAtk?.afflictionechec?.e2 ?? [],
        },
        {
          value:0,
          status:dataAtk?.afflictionechec?.e3 ?? [],
        },
        {
          value:0,
          status:[],
        }];
      }

      if(type === 'personnage') {
        const contact = data.competence.combatcontact.list;
        const distance = data.competence.combatdistance.list;

        for(let cc in contact) {
          let dataCc = contact[cc];
          let idAtt = dataCc.idAtt;
          let find = listAtk.find(a => a.id === idAtt && a.type === 'combatcontact')?._id ?? -1;

          if(find !== -1) {
            update[`system.competence.combatcontact.list.${cc}.idAtt`] = find;
          }
        }

        for(let rc in distance) {
          let dataRc = distance[rc];
          let idAtt = dataRc.idAtt;
          let find = listAtk.find(a => a.id === idAtt && a.type === 'combatdistance')?._id ?? -1;

          if(find !== -1) {
            update[`system.competence.combatdistance.list.${rc}.idAtt`] = find;
          }


        }
      }

      for(let a in atk) {
        let dataAtk = atk[a];
        let type = dataAtk.type;
        let find;

        if(type === 'combatcontact') {
          find = listContact.find(c => c.id === `${dataAtk.id}`)?._id ?? -1;

          if(find !== -1) {
            update[`system.attaque.${a}.skill`] = find;
          }

        } else if(type === 'combatdistance') {
          find = listDistance.find(c => c.id === `${dataAtk.id}`)?._id ?? -1;

          if(find !== -1) {
            update[`system.attaque.${a}.skill`] = find;
          }
        }

        update[`system.attaque.${a}.-=id`] = null;
      }

      update[`system.version`] = 1;
    }

    if(!foundry.utils.isEmpty(update) && actor._id !== null) {
      actor.update(update);
    }
  }
}

export function prepareEffects(item, context) {
  const system = context.data.system;

  system.effects = item.effects;
}

export async function updateEffects(item, id, name, changes) {
  const actor = getActor(item);

  await item.updateEmbeddedDocuments('ActiveEffect', [{
    "_id":id,
    icon:'',
    changes:changes,
  }]);
  if(actor !== null && isVersion12()) {
    const getActorEffects = actor.effects.contents.find(itm => (itm?.origin?.includes(item._id) ?? false) && itm.getFlag('mm3e-automated', 'variante') === name);

    if(getActorEffects) {
      await actor.updateEmbeddedDocuments('ActiveEffect', [{
        "_id":getActorEffects._id,
        icon:'',
        changes:changes,
      }]);
    }
  }
}

export async function updateVarianteName(item, id, variante, name) {
  const actor = getActor(item);

  await item.updateEmbeddedDocuments('ActiveEffect', [{
    "_id":id,
    icon:'',
    name:name
  }]);

  if(actor !== null && isVersion12()) {
    const getActorEffects = actor.effects.contents.find(itm => (itm?.origin?.includes(item._id) ?? false) && itm.getFlag('mm3e-automated', 'variante') === variante);

    if(getActorEffects) {
      await actor.updateEmbeddedDocuments('ActiveEffect', [{
        "_id":getActorEffects._id,
        icon:'',
        name:name
      }]);
    }
  }
}

export function createEffects(item, name, variante) {
  const actor = getActor(item);
  let updateItemEffects = {
    name: name,
    flags:{
      'mm3e-automated':{
        variante:variante
      }
    },
    icon:'',
    changes:[],
    parent:item,
    disabled:true
  };

  item.createEmbeddedDocuments('ActiveEffect', [updateItemEffects]);

  if(actor !== null && isVersion12()) {
    let updateActorEffects = {
      name: name,
      flags:{
        'mm3e-automated':{
          variante:variante
        }
      },
      icon:'',
      changes:[],
      origin:`Actor.${actor._id}.Item.${item._id}`,
      disabled:true
    };

    actor.createEmbeddedDocuments('ActiveEffect', [updateActorEffects]);
  }
}

export function createEffectsWithChanges(item, name, changes, disabled) {
  const actor = getActor(item);
  let updateItemEffects = {
    name: name,
    flags:{
      'mm3e-automated':{
        variante:'e0'
      }
    },
    icon:'',
    changes:changes,
    parent:item,
    disabled:disabled
  };

  item.createEmbeddedDocuments('ActiveEffect', [updateItemEffects]);

  if(actor !== null && isVersion12()) {
    let updateActorEffects = {
      name: name,
      flags:{
      'mm3e-automated':{
        variante:'e0'
      }
      },
      icon:'',
      changes:changes,
      origin:`Actor.${actor._id}.Item.${item._id}`,
      disabled:disabled
    };

    actor.createEmbeddedDocuments('ActiveEffect', [updateActorEffects]);
  }
}

export function deleteEffects(item, id, name) {
  const actor = getActor(item);

  item.deleteEmbeddedDocuments('ActiveEffect', [id]);
  if(actor !== null && isVersion12()) {
    const getActorEffects = actor.effects.find(itm => itm.origin.includes(item._id) && itm.getFlag('mm3e-automated', 'variante') === name);

    actor.deleteEmbeddedDocuments('ActiveEffect', [getActorEffects._id]);
  }
}

export function loadEffectsContext(context) {
  const mods = CONFIG.MM3.listmods;
  let effects = {};

  for(let m in mods) {
    let label = ``;

    if(m.includes('caracteristique')) {
      label = `${game.i18n.localize('MM3.Caracteristique')} : `;
    } else if(m.includes('defense')) {
      label = `${game.i18n.localize('MM3.DEFENSE.Label')} : `;
    } else if(m.includes('competence')) {
      label = `${game.i18n.localize('MM3.Competence')} : `;
    } else if(m.includes('strategie')) {
      label = `${game.i18n.localize('MM3.STRATEGIE.Limite')} : `;
    } else {
      label = `${game.i18n.localize('MM3.Autre')} : `;
    }

    effects[m] = `${label}${game.i18n.localize(mods[m])}`;
  }

  context.item.listAttaques = context.item.type === 'pouvoir' ? listAttaques() : null;
  context.item.attaqueSelected = context.item.getFlag('mm3e-automated', 'attaque') ?? '';
  context.item.affliction = context.item.type === 'pouvoir' ? loadAfflictionContext(context.item) : null;
  context.item.listDeplacements = context.item.type === 'pouvoir' ? listDeplacements() : null;
  context.item.deplacementSelected = context.item.getFlag('mm3e-automated', 'deplacement') ?? '';
  context.item.attaqueOptions = context.item.attaqueSelected ? getOptions(context.item) : null;
  context.item.enfaiblir = context.item.attaqueSelected.startsWith('enfaiblir') ? {
    ...getWeaken(context.item),
    traits:listWeakenTraits(),
    saves:{vigueur:game.i18n.localize('MM3.DEFENSE.Vigueur'), volonte:game.i18n.localize('MM3.DEFENSE.Volonte')},
  } : null;
  context.item.immunite = context.item.getFlag('mm3e-automated', 'preset') === 'immunite' ? {
    list:imunidadesOf(context.item).map((e, i) => ({...e, index:i, cost:IMUNIDADES[e.id][0], label:`MM3.IMUNIDADE.${e.id}`})),
    options:immunityOptions(),
    total:imunidadeCost(imunidadesOf(context.item)),
  } : null;
  context.item.absorcao = context.item.getFlag('mm3e-automated', 'preset') === 'absorcao'
    ? {...context.item.getFlag('mm3e-automated', 'absorve'), traits:listTraits()}
    : null;
  context.item.sentidos = context.item.getFlag('mm3e-automated', 'preset') === 'sentidos'
    ? sensesContext(context.item)
    : null;
  context.item.ligados = ligadoContext(context.item);
  context.item.adaptacao = context.item.getFlag('mm3e-automated', 'preset') === 'movimento' && Number(context.item.getFlag('mm3e-automated', 'movimentos')?.adaptacao) > 0
    ? {rank:Number(context.item.getFlag('mm3e-automated', 'movimentos').adaptacao), ...context.item.getFlag('mm3e-automated', 'adaptacao')}
    : null;
  context.item.movimentos = context.item.getFlag('mm3e-automated', 'preset') === 'movimento'
    ? MOVES.map(id => ({id:id, label:`MM3.EFEITOS.Mov_${id}`, value:Number(context.item.getFlag('mm3e-automated', 'movimentos')?.[id]) || 0}))
    : null;
  context.item.listArea = {non:game.i18n.localize('MM3.ATKAUTO.Non'), oui:game.i18n.localize('MM3.ATKAUTO.Oui')};
  context.item.listFormas = listFormas();
  context.item.listAreaDefesas = listAreaDefesas();
  context.item.areaTamanho = context.item.attaqueOptions?.area === 'oui' ? areaText(context.item.attaqueOptions.forma, context.item.attaqueOptions.areaValue) : '';
  context.item.listCritique = context.item.getFlag('mm3e-automated', 'preset') === 'critique' && context.item.actor
    ? Object.fromEntries(Object.values(context.item.actor.system.attaque ?? {}).map(a => [a._id, a.label]))
    : null;
  context.item.critiqueSelected = context.item.getFlag('mm3e-automated', 'critiqueAttaque') ?? '';
  context.item.listPresets = listPresets(context.item);
  context.item.variable = loadVariableContext(context.item);
  context.item.periciaAlvo = WITH_SKILL.includes(context.item.getFlag('mm3e-automated', 'preset')) ? {
    selected:context.item.getFlag('mm3e-automated', 'periciaAlvo') ?? '',
    list:Object.fromEntries(Object.entries(CONFIG.MM3.competences).filter(([k]) => !['new', 'combatcontact', 'combatdistance'].includes(k)).map(([k, v]) => [k, game.i18n.localize(v)])),
  } : null;
  context.item.presetSelected = context.item.getFlag('mm3e-automated', 'preset') ?? '';
  context.item.listMods = effects;
  context.item.listSurcharge = {
    'surcharge':'MM3.EFFECTS.Surcharge',
    'surchargeranks':'MM3.EFFECTS.SurchargeRanks',
    'ranks':'MM3.EFFECTS.Ranks'
  };
}

export function loadEffectsHTML(html, item, permanent=false, single=false) {
  html.find('select.atkauto').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    await item.setFlag('mm3e-automated', 'attaque', $(ev.currentTarget).val());
    await syncAttaque(item);
  });

  html.find('select.affliction').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = $(ev.currentTarget);

    await item.setFlag('mm3e-automated', `affliction.${target.data('key')}`, target.val());
    await syncAttaque(item);
  });

  html.find('.variablelink').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = $(ev.currentTarget);

    await linkPower(item, target.data('key'), target.val());
  });

  html.find('select.enfaiblir').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = $(ev.currentTarget);

    await item.setFlag('mm3e-automated', `enfaiblir.${target.data('key')}`, target.val());
    await syncAttaque(item);
  });

  html.find('.adaptopt').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = $(ev.currentTarget);

    await item.setFlag('mm3e-automated', `adaptacao.${target.data('key')}`, target.is(':checked'));
  });

  html.find('.movopt').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = $(ev.currentTarget);

    await item.setFlag('mm3e-automated', `movimentos.${target.data('key')}`, Math.max(0, Number(target.val()) || 0));
  });

  html.find('.ligado-menu').click(ev => {
    ev.preventDefault();
    ev.stopPropagation();
    openLigado(item);
  });

  html.find('.sentido').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = $(ev.currentTarget);

    await item.setFlag('mm3e-automated', `sentidos.${target.data('key')}`, Math.max(0, Math.floor(Number(target.val()) || 0)));
  });

  // A graduação do poder é a soma dos custos escolhidos
  const setImmunities = async list => {
    await item.setFlag('mm3e-automated', 'imunidades', list);
    if(list.length) await item.update({'system.cout.rang':imunidadeCost(list)});
  };

  html.find('.immAdd').click(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const id = html.find('select.immType').val();

    if(!IMUNIDADES[id]) return;

    const descriptor = needsDescriptor(id) ? String(html.find('input.immDesc').val() ?? '').trim() : '';

    if(needsDescriptor(id) && !descriptor) return ui.notifications.warn(game.i18n.localize('MM3.IMUNIDADE.DescObrig'));

    await setImmunities([...imunidadesOf(item), {id:id, descripteur:descriptor}]);
  });

  html.find('.immRemove').click(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const index = Number($(ev.currentTarget).data('index'));

    await setImmunities(imunidadesOf(item).filter((e, i) => i !== index));
  });

  // Estes dois só servem ao botão de adicionar; o descritor só aparece quando a imunidade pede um
  html.find('.immType, .immDesc').change(ev => ev.stopPropagation());
  html.find('select.immType').change(ev => html.find('.immDescRow').toggle(needsDescriptor($(ev.currentTarget).val())));

  html.find('.absorve').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = $(ev.currentTarget);

    await item.setFlag('mm3e-automated', `absorve.${target.data('key')}`, target.val());
  });

  html.find('select.deplacement').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    await item.setFlag('mm3e-automated', 'deplacement', $(ev.currentTarget).val());
  });

  html.find('.atkoption').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = $(ev.currentTarget);

    await item.setFlag('mm3e-automated', `attaqueOptions.${target.data('key')}`, target.val());
    await syncAttaque(item);
  });

  html.find('select.periciaalvo').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    await item.setFlag('mm3e-automated', 'periciaAlvo', $(ev.currentTarget).val());
  });

  html.find('select.critique').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    await item.setFlag('mm3e-automated', 'critiqueAttaque', $(ev.currentTarget).val());
  });

  html.find('select.preset').change(async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    await applyPreset(item, $(ev.currentTarget).val());
  });

  let disabled = permanent ? false : true;

  if(single) {
    html.find(`i.addMod`).click(async ev => {
      ev.preventDefault();
      const effects = item.effects;
      const size = effects.size;
      let effect;

      if(size === 0) {
        createEffectsWithChanges(item, item.name, [{
          key: "",
          mode: 2,
          priority: null,
          value: "0"
        }], disabled);
      } else {
        effect = item.effects.find(itm => itm.getFlag('mm3e-automated', 'variante') === 'e0');
        const changes = effect?.changes ?? [];

        changes.push({
          key: "",
          mode: 2,
          priority: null,
          value: "0"
        });

        await updateEffects(item, effect._id, effect.getFlag('mm3e-automated', 'variante'), changes);
      }
    });

    html.find(`input.varianteName`).blur(ev => {
      const effects = item.effects;
      const size = effects.size;
      const target = $(ev.currentTarget);

      if(size !== 0) {
        const effect = item.effects.find(itm => itm.getFlag('mm3e-automated', 'variante') === 'e0');

        updateVarianteName(item, effect._id, effect.getFlag('mm3e-automated', 'variante'), target.val());
      }
    });
  } else {
    html.find(`input.varianteName`).blur(ev => {
      const target = $(ev.currentTarget);
      const variante = target.data('name');
      const id = target.data('id');

      updateVarianteName(item, id, variante, target.val());
    });

    html.find(`i.addVMod`).click(ev => {
      ev.preventDefault();
      let listVariante = item.system?.listEffectsVariantes ?? {'e0':''};

      if(foundry.utils.isEmpty(listVariante)) listVariante = {'e0':''}

      const getArray = Object.keys(listVariante).map(v => parseInt(v.replace('e', '')));
      const max = Math.max(...getArray);
      const variante = `e${max+1}`;
      const name = `${game.i18n.localize('MM3.EFFECTS.Variante')} ${max+1}`;
      let update = {};

      if(item.effects.size === 0) update[`system.effectsVarianteSelected`] = variante;

      createEffects(item, name, variante);
      update[`system.listEffectsVariantes.${variante}`] = name;
      item.update(update);
    });

    html.find(`i.deleteVMod`).click(ev => {
      ev.preventDefault();
      const target = $(ev.currentTarget);
      const id = target.data('id');
      const name = target.data('name');
      const selected = item.system.effectsVarianteSelected;
      let update = {};

      deleteEffects(item, id, name);

      if(name === selected) update['system.effectsVarianteSelected'] = 'e0';
      update[`system.listEffectsVariantes.-=${name}`] = null;

      item.update(update);
    });

    html.find(`i.addMod`).click(async ev => {
      ev.preventDefault();
      const target = $(ev.currentTarget);
      const id = target.data('id');
      const effect = item.effects.find(itm => itm._id === id);
      const changes = effect?.changes ?? [];

      changes.push({
        key: "",
        mode: 2,
        priority: null,
        value: "0"
      });

      await updateEffects(item, effect._id, effect.getFlag('mm3e-automated', 'variante'), changes);
    });
  }

  html.find(`div.effectsBlock select.effect`).change(async ev => {
    ev.preventDefault();
    const target = $(ev.currentTarget);
    const id = target.data('id');
    const key = target.data('key');
    const value = target.val();
    let effect = item.effects.find(itm => itm._id === id);
    let changes = effect.changes;
    let split = changes[key].key.split('.');
    let k = `${value}.bonuses`;

    if(split[split.length-2] === 'ranks') k = `${value}.ranks.${item._id}`;
    else if(split[split.length-2] === 'surchargeranks') k = `${value}.surchargeranks.${item._id}`;
    else if(split[split.length-1] === 'surcharge') k = `${value}.surcharge`;

    changes[key].key = k;

    await updateEffects(item, effect._id, effect.getFlag('mm3e-automated', 'variante'), changes);
  });

  html.find(`div.effectsBlock select.surcharge`).change(async ev => {
    ev.preventDefault();
    const target = $(ev.currentTarget);
    const id = target.data('id');
    const key = target.data('key');
    const value = target.val();
    let effect = item.effects.find(itm => itm._id === id);
    let changes = effect.changes;
    let split = changes[key].key.split('.');

    if(split.includes('ranks') || split.includes('surchargeranks')) {
      split.pop();
      split.pop();
    } else if(split.includes('surcharge') || split.includes('bonuses')) split.pop();

    if(value === 'surcharge') {
      split.push('surcharge');
      changes[key].mode = 5;
    }
    else if(value === 'surchargeranks') {
      split.push('surchargeranks');
      split.push(item._id);
      changes[key].mode = 5;
    }
    else if(value === 'ranks') {
      split.push('ranks');
      split.push(item._id);
      changes[key].mode = 2;
    }
    else if(value === '') {
      split.push('bonuses');
      changes[key].mode = 2;
    }

    changes[key].key = split.join('.');

    await updateEffects(item, effect._id, effect.getFlag('mm3e-automated', 'variante'), changes);
  });

  html.find(`div.effectsBlock input`).blur(async ev => {
    ev.preventDefault();
    const target = $(ev.currentTarget);
    const id = target.data('id');
    const key = target.data('key');
    const value = target.val();
    let effect = item.effects.find(itm => itm._id === id);
    let changes = effect.changes;
    changes[key].value = value;

    await updateEffects(item, effect._id, effect.getFlag('mm3e-automated', 'variante'), changes);
  });

  html.find(`i.deleteMod`).click(ev => {
    ev.preventDefault();
    const header = $(ev.currentTarget).parents(".effectsChanges");
    const key = header.data("key");
    const id = header.data("id");
    const effect = item.effects.find(effects => effects._id === id);
    effect.changes.splice(key, 1);

    updateEffects(item, id, effect.getFlag('mm3e-automated', 'variante'), effect.changes);
  });

  html.find(`a.btnEdit`).click(ev => {
    ev.preventDefault();
    let edit = item.system?.edit ?? false;
    let value = edit ? false : true;
    let update = {};
    update[`system.edit`] = value;

    item.update({[`system.edit`]:value});
  });
}

export async function loadEffectsClose(item) {
  const form = item.sheet.form;
  const input = $($(form).find('input.effect'));
  const variantes = $($(form).find('input.varianteName'));

  for(let i of input) {
    const id = $(i).data('id');
    const key = $(i).data('key');
    const variante = $(i).data('name');
    const value = $(i).val();
    const effect = item.effects.find(itm => itm._id === id && itm.getFlag('mm3e-automated', 'variante') === variante);
    let change = effect.changes[key];
    change.value = value;

    await updateEffects(item, id, variante, effect.changes);
  }

  for(let i of variantes) {
    const single = $(i).data('single');
    const value = $(i).val();

    if(single) {
      const effects = item.effects;
      const size = effects.size;

      if(size !== 0) {
        const effect = item.effects.find(itm => itm.getFlag('mm3e-automated', 'variante') === 'e0');

        updateVarianteName(item, effect._id, effect.getFlag('mm3e-automated', 'variante'), value);
      }
    } else {
      const id = $(i).data('id');
      const variante = $(i).data('name');

      updateVarianteName(item, id, variante, value)
    }
  }
}
