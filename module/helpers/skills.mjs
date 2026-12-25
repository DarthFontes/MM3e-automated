/**
 * Usages des compétences (Livre de base) : au clic sur une compétence, on choisit
 * entre le jet habituel et un de ses usages, avec DD, résultat et états.
 */
import { ambientFor } from "./ambient.mjs";
import { getDices, rollStd } from "./common.mjs";
import { OPPOSED, opposed, removeFrom, addStatuses, hasTalent, runAction } from "./manoeuvres.mjs";
import { morphBonus } from "./powers.mjs";
import { has, rankOf, hasForSkill, rollBonus, spendHeroPoint } from "./advantages.mjs";
import { evaluate, enterTrance } from "./avaliacao.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.USAGE.${key}`, data) : game.i18n.localize(`MM3.USAGE.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

// Options : modificateur du DD ou du jet
const NOT_VULNERABLE = {id:'PasVulnerable', dc:5};
const FASTER = {id:'PlusVite', dc:5};
const NO_TOOLS = {id:'SansOutils', mod:-5};

const circumstances = [-5, 0, 5, 10, 20];

/**
 * type 'dc' : jet contre un DD ; 'opposed' : contre le meilleur trait de la cible ;
 * 'open' : le résultat lui-même est l'information.
 * "ko2" : texte à partir de deux degrés d'échec.
 */
const USES = {
  acrobaties:[
    {id:'Chute', dcs:[15], onKo:{self:['prone']}},
    {id:'Equilibre', dcs:[0, 5, 10, 15, 20], opts:[NOT_VULNERABLE, {id:'PlusViteEquilibre', dc:5}], onKo2:{self:['prone']}},
    {id:'SeRelever', dcs:[20], onOk:{selfRemove:['prone']}},
    {id:'Manoeuvre', dcs:[10, 15, 20, 25, 30], onKo2:{self:['prone']}},
    {id:'SeDegager', type:'escape', onOk:{selfRemove:['restrain', 'tied']}},
  ],
  athletisme:[
    {id:'Courir', dcs:[15]},
    {id:'Escalader', dcs:[0, 5, 10, 15, 20], opts:[NOT_VULNERABLE, FASTER, {id:'SansOutilsEscalade', mod:-5}]},
    {id:'Rattraper', dcs:[10, 15, 20, 25, 30]},
    {id:'Nager', dcs:[10, 15, 20], opts:[FASTER]},
    {id:'Sauter', type:'jump'},
    {id:'SeDegager', type:'escape', onOk:{selfRemove:['restrain', 'tied']}},
  ],
  duperie:[
    {id:'Mentir', type:'opposed', resist:['duperie', 'perspicacite'], circumstances:true},
    {id:'Deguisement', type:'optional', resist:['perception'], circumstances:[0, 2, 5, 10]},
    {id:'Insinuer', dcs:[10, 15, 20]},
    {id:'Pieger', type:'opposed', resist:['duperie', 'perspicacite'], onKo2:{temporary:['vulnerability']}},
    {manoeuvre:'fintar'},
    {manoeuvre:'zombar'},
    {manoeuvre:'tontearDuperie'},
    {id:'Fasciner', type:'opposed', resist:['perspicacite', 'volonte'], fascinate:true},
  ],
  expertise:[
    {id:'Question', dcs:[10, 15, 20, 25]},
    {id:'Travail', dcs:[10, 15, 20, 25, 30]},
    {id:'Fasciner', type:'opposed', resist:['perspicacite', 'volonte'], fascinate:true},
  ],
  perspicacite:[
    {id:'Juger', type:'opposed', resist:['duperie']},
    {id:'Situation', dcs:[20]},
    {id:'Illusion', dcs:[], rank:10},
    {id:'Influence', dcs:[], rank:10},
    {id:'Decoder', dcs:[10, 15, 20]},
    {id:'Resister', dcs:[]},
    {id:'Evaluer', type:'opposed', resist:['duperie'], need:'avaliacao'},
  ],
  intimidation:[
    {id:'Contraindre', type:'opposed', resist:['perspicacite', 'volonte']},
    {manoeuvre:'desmoralizar'},
    {manoeuvre:'assustar'},
    {manoeuvre:'tontearIntimidation'},
    {id:'Fasciner', type:'opposed', resist:['perspicacite', 'volonte'], fascinate:true},
  ],
  investigation:[
    {id:'Fouiller', dcs:[10, 15, 20, 25]},
    {id:'Recueillir', dcs:[15]},
    {id:'Analyser', dcs:[15, 17, 20, 22, 25]},
    {id:'Informations', dcs:[10]},
    {id:'Surveiller', type:'opposed', resist:['discretion']},
    {id:'Contacts', dcs:[10], need:'contatos'},
    {id:'Connaitre', dcs:[10], need:'bemInformado'},
  ],
  perception:[
    {id:'Entendre', dcs:[0, 10], opts:[{id:'Porte', dc:5}, {id:'Mur', dc:15}, {id:'Endormi', dc:10}]},
    {id:'Voir', dcs:[0, 5, 10, 15, 20]},
    {id:'AutresSens', dcs:[0, 10, 20]},
    {id:'Reperer', type:'opposed', resist:['discretion']},
    {id:'Pister', dcs:[10, 15, 20, 25], need:'rastrear'},
    {id:'Transe', dcs:[15], need:'transe'},
  ],
  persuasion:[
    {id:'Attitude', dcs:[15]},
    {id:'Negocier', type:'opposed', resist:['persuasion']},
    {id:'Faveur', dcs:[10, 15, 20, 25], need:'bemRelacionado'},
    {id:'Connaitre', dcs:[10], need:'bemInformado'},
    {id:'Fasciner', type:'opposed', resist:['perspicacite', 'volonte'], fascinate:true},
  ],
  habilete:[
    {id:'Dissimuler', type:'open'},
    {id:'Contorsion', dcs:[30]},
    {id:'Liens', dcs:[15, 20, 25]},
    {id:'Escamoter', type:'optional', resist:['perception'], dcs:[10]},
    {id:'Voler', type:'theft', dcs:[20]},
    {id:'Placer', type:'theft', dcs:[20]},
  ],
  discretion:[
    {id:'SeCacher', type:'optional', resist:['perception'], opts:[{id:'Rapide', mod:-5}]},
    {id:'Filer', type:'optional', resist:['perception'], opts:[{id:'VitesseNormale', mod:-5}]},
  ],
  technologie:[
    {id:'Utiliser', dcs:[10, 15, 20, 25], opts:[NO_TOOLS]},
    {id:'Construire', dcs:[15, 20, 25, 30], opts:[NO_TOOLS, {id:'PlusViteConstruire', mod:-5}]},
    {id:'Reparer', dcs:[10, 15, 20, 25], opts:[NO_TOOLS, {id:'PlusViteConstruire', mod:-5}]},
    {id:'Bricoler', dcs:[5, 10, 15, 20], opts:[NO_TOOLS]},
    {id:'Securite', dcs:[10, 15, 20, 25, 30, 35, 40], opts:[NO_TOOLS, {id:'Discretement', dc:5}]},
    {id:'Demolir', dcs:[10], opts:[NO_TOOLS]},
    {id:'Desamorcer', dcs:[10], opts:[NO_TOOLS]},
  ],
  soins:[
    {id:'Diagnostiquer', dcs:[10], opts:[NO_TOOLS, {id:'SurSoi', mod:-5}]},
    {id:'Soigner', dcs:[15], opts:[NO_TOOLS, {id:'SurSoi', mod:-5}]},
    {id:'Ranimer', dcs:[15], opts:[NO_TOOLS], needTarget:true, onOk:{targetRemove:['dazed', 'stun']}},
    {id:'Stabiliser', dcs:[15], opts:[NO_TOOLS], needTarget:true, onOk:{targetRemove:['dying']}},
    {id:'Maladie', dcs:[15], opts:[NO_TOOLS, {id:'SurSoi', mod:-5}]},
  ],
  vehicules:[
    {id:'Piloter', dcs:[5, 10, 15, 20, 25]},
  ],
  // Manobras de ataque: perícias de combate e, para quem não tem, Luta e Destreza
  combatcontact:[
    {action:'agarrar'},
    {action:'derrubar'},
    {action:'desarmar'},
    {action:'quebrar'},
    {action:'mirarPerto'},
  ],
  combatdistance:[
    {action:'mirarLonge'},
  ],
  combativite:[
    {action:'agarrar'},
    {action:'derrubar'},
    {action:'desarmar'},
    {action:'quebrar'},
    {action:'mirarPerto'},
  ],
  dexterite:[
    {action:'mirarLonge'},
  ],
};

const available = (actor, what) => (USES[what] ?? []).filter(u => {
  if(u.action) return true;
  if(u.manoeuvre) return !OPPOSED[u.manoeuvre].need || hasTalent(actor, OPPOSED[u.manoeuvre].need);
  if(u.fascinate) return hasForSkill(actor, 'fascinar', what);

  return !u.need || has(actor, u.need);
});

const plain = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Inimigo Favorito: o nome da vantagem diz o inimigo (ex.: "Inimigo Favorito (Robôs)"); confere com o alvo marcado
export function favoriteEnemyMatches(actor, target) {
  if(!target) return false;

  const hay = plain(target.name);
  const base = plain(game.i18n.localize('MM3.VANTAGE.inimigoFavorito.Nom')).split(/[^a-z0-9]+/);
  const talents = [...actor?.items ?? []].filter(i => i.type === 'talent' && i.getFlag(SCOPE, 'preset') === 'inimigoFavorito');

  return talents.some(item => plain(item.name).split(/[^a-z0-9]+/)
    .filter(word => word.length >= 4 && !base.includes(word))
    .map(word => word.replace(/(es|s)$/, ''))
    .some(stem => stem.length >= 3 && hay.includes(stem)));
}

// Usos em que o bônus vale sem dúvida (o livro): marcados de saída, o jogador pode desmarcar
const ATTRACTIVE_USES = ['Mentir', 'Insinuer', 'Pieger', 'Attitude', 'Negocier', 'Faveur'];
const ENDURANCE_USES = ['Courir', 'Nager'];

// Bonus de circonstance proposés selon les talents du personnage; auto(use) diz se já vem marcado
function bonuses(actor, what) {
  const list = [];
  const add = (id, value, auto = null) => list.push({id:id, label:game.i18n.localize(`MM3.VANTAGE.${id}.Nom`), value:value, auto:auto});

  if(has(actor, 'atraente') && ['duperie', 'persuasion'].includes(what)) add('atraente', rankOf(actor, 'atraente') >= 2 ? 5 : 2, use => ATTRACTIVE_USES.includes(use?.id));
  if(has(actor, 'inimigoFavorito') && ['duperie', 'intimidation', 'perspicacite', 'perception'].includes(what)) add('inimigoFavorito', 2, () => favoriteEnemyMatches(actor, game.user.targets.first()?.actor));
  if(has(actor, 'memoriaEidetica') && what === 'expertise') add('memoriaEidetica', 5, use => use?.id === 'Question');
  if(has(actor, 'toleranciaMaior') && what === 'athletisme') add('toleranciaMaior', 5, use => ENDURANCE_USES.includes(use?.id));
  if(has(actor, 'trabalhoEquipe')) add('trabalhoEquipe', 5);
  // Animais: -10 nas perícias de interação, a não ser com Empatia com Animais
  if(!has(actor, 'empatiaAnimais') && ['duperie', 'intimidation', 'persuasion'].includes(what)) list.push({label:game.i18n.localize('MM3.TALENTO.Animal'), value:-10});
  if(what === 'duperie' && morphBonus(actor)) list.push({label:game.i18n.localize('MM3.POWER.morfar.Nom'), value:morphBonus(actor)});

  return list;
}

// Dé imposé : 10 (jet de routine) ou 20 (effort suprême)
async function fixed(actor, name, total, die) {
  await say(actor, esc(name), [`${esc(actor.name)} : <b>${die+total}</b> (${die} + ${total})`]);
}

export { bonuses };

export const hasUses = (actor, what) => actor?.type === 'personnage' && !!USES[what];

const trait = (actor, key) => {
  const isDefense = key in CONFIG.MM3.defenses;

  return {
    label:game.i18n.localize(isDefense ? CONFIG.MM3.defenses[key] : CONFIG.MM3.competences[key]),
    score:(isDefense ? actor.system.defense?.[key]?.total : actor.system.competence?.[key]?.total) ?? 0,
  };
};

async function d20(score) {
  const dices = getDices();
  const roll = new Roll(`${dices.dices} + ${Number(score) || 0}`);
  await roll.evaluate();

  return {total:roll.total, critique:roll.total-(Number(score) || 0) >= Number(dices.critique), roll:roll};
}

// Degrés : positifs en cas de réussite, négatifs en cas d'échec. Un 20 en ajoute un.
function degrees(result, dc) {
  let degre = result.total >= dc ? Math.floor((result.total-dc)/5)+1 : -(Math.floor((dc-result.total-1)/5)+1);

  if(result.critique) degre = degre === -1 ? 1 : degre+1;

  return degre;
}

// flags: dados do módulo na mensagem (ex.: o resultado, para a Segunda Chance)
const say = (actor, title, lines, rolls, flags=null) => ChatMessage.create({
  speaker:ChatMessage.getSpeaker({actor:actor}),
  content:`<h3>${title}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
  rolls:rolls,
  ...(flags ? {flags:{[SCOPE]:flags}} : {}),
  sound:CONFIG.sounds.dice,
});

async function apply(actor, target, effects) {
  if(!effects) return;
  if(effects.self) await addStatuses(actor, effects.self, null);
  if(effects.temporary) await addStatuses(actor, effects.temporary, actor.uuid);
  if(effects.selfRemove) await removeFrom(actor, effects.selfRemove);
  if(effects.targetRemove && target) await removeFrom(target, effects.targetRemove);
}

// Précisions chiffrées propres à certains usages
function extra(use, degre) {
  if(degre < 1) return null;
  if(use.id === 'Chute') return t('ChuteReduction', {value:degre});
  if(use.id === 'Informations') return t(`Info${Math.min(degre, 4)}`);
  if(use.id === 'Attitude') return t('AttitudePas', {value:1+Math.floor((degre-1)/2)});
  if(use.id === 'Demolir') return t('DemolirBonus', {value:Math.floor(degre/2)*5});
  if(use.id === 'Maladie') return t('MaladieBonus', {value:degre >= 3 ? 5 : 2});
  if(use.id === 'Recueillir' && degre >= 2) return t('RecueillirBonus');
  if(use.id === 'Influence' && degre >= 3) return t('InfluenceSource');

  return null;
}

// Options ajustées par les talents
function optionsOf(actor, use) {
  return (use.opts ?? []).map(o => {
    if(o.id === 'SansOutils' && has(actor, 'ferramentas')) return {...o, mod:0};
    if(o.id === 'Rapide' && has(actor, 'esconderVista')) return {...o, mod:0};

    return o;
  });
}

async function resolve(actor, name, total, use, choice) {
  const target = game.user.targets.first()?.actor;
  const personnage = target?.type === 'personnage' ? target : null;
  const type = use.type ?? 'dc';

  if((type === 'opposed' || type === 'escape' || use.needTarget) && !personnage) return ui.notifications.warn(t('SansCible'));

  const opts = optionsOf(actor, use).filter((o, i) => choice.opts.includes(i));
  let mod = choice.mod+rollBonus(actor)+opts.reduce((acc, o) => acc+(o.mod ?? 0), 0);

  // Immobiliser amélioré : -5 pour se dégager
  if(type === 'escape' && has(personnage, 'imobilizar')) mod -= 5;

  const score = total+mod;
  let result;

  if(choice.die) {
    const roll = new Roll(`${choice.die} + ${score}`);
    await roll.evaluate();
    result = {total:roll.total, critique:false, roll:roll};
  } else result = await d20(score);
  const title = `${esc(name)} — ${t(`${use.id}.Nom`)}`;
  const lines = [`${esc(actor.name)} : <b>${result.total}</b>${mod ? ` (${mod > 0 ? '+' : ''}${mod})` : ''}`];
  const rolls = [result.roll];

  if(type === 'open') {
    lines.push(t(`${use.id}.Ok`, {value:result.total}));
    return say(actor, title, lines, rolls);
  }

  if(type === 'jump') {
    const meters = [3, 6, 15, 30].map(d => Math.max(0, Math.round(result.total/d*10)/10));

    lines.push(t('SauterResultat', {a:meters[0], b:meters[1], c:meters[2], d:meters[3]}));
    return say(actor, title, lines, rolls);
  }

  let dc = null;

  if(type === 'opposed' || (type === 'optional' && personnage)) {
    const resist = use.resist.map(key => trait(personnage, key)).reduce((a, b) => b.score > a.score ? b : a);
    const opposite = await d20(resist.score+choice.circumstance);

    dc = opposite.total;
    rolls.push(opposite.roll);
    lines.push(`${esc(personnage.name)} (${resist.label}) : <b>${dc}</b>`);
  } else if(type === 'escape') {
    // Jet de routine de la Force de celui qui agrippe
    dc = Number.isFinite(choice.dc) ? choice.dc : 10+(personnage.system.caracteristique.force.total ?? 0);
  } else if(Number.isFinite(choice.dc)) {
    dc = choice.dc+opts.reduce((acc, o) => acc+(o.dc ?? 0), 0);
  } else if(type === 'optional') {
    // Sans observateur ni DD : le résultat sert de DD pour le repérer
    lines.push(t('DDObservateur', {value:result.total}));
    return say(actor, title, lines, rolls);
  } else return ui.notifications.warn(t('SansDD'));

  // Vol : réussite contre un DD, et la cible remarque si sa Perception dépasse le jet
  if(type === 'theft' && personnage) {
    const notice = await d20(trait(personnage, 'perception').score);

    rolls.push(notice.roll);
    lines.push(`${esc(personnage.name)} : <b>${notice.total}</b> — ${t(notice.total > result.total ? 'Remarque' : 'NonRemarque')}`);
  }

  if(type !== 'opposed' && !(type === 'optional' && personnage)) lines.push(`${t('DD')} ${dc}`);

  const degre = degrees(result, dc);
  const ko = degre <= -2 && game.i18n.has(`MM3.USAGE.${use.id}.Ko2`) ? 'Ko2' : 'Ko';

  lines.push(`<b>${t(degre > 0 ? 'Reussite' : 'Echec', {value:Math.abs(degre)})}</b>`);
  lines.push(t(`${use.id}.${degre > 0 ? 'Ok' : ko}`));

  const detail = extra(use, degre);

  if(detail) lines.push(detail);

  // Avaliação: o que foi descoberto vai em sussurro para quem avaliou e para o mestre
  if(use.id === 'Evaluer' && personnage) {
    const found = evaluate(actor, personnage, degre);

    if(found.length) {
      await ChatMessage.create({
        speaker:ChatMessage.getSpeaker({actor:actor}),
        whisper:[...new Set([game.user.id, ...game.users.filter(u => u.isGM).map(u => u.id)])],
        content:`<h3>${esc(personnage.name)}</h3>${found.map(l => `<p>${l}</p>`).join('')}`,
      });
      lines.push(t('AvaliacaoSussurro'));
    }
  }
  if(use.id === 'Transe' && degre > 0) lines.push(...await enterTrance(actor, result.total));

  if(degre > 0) await apply(actor, personnage, use.onOk);
  else {
    await apply(actor, personnage, use.onKo);
    if(degre <= -2) await apply(actor, personnage, use.onKo2);
  }

  return say(actor, title, lines, rolls, {resultado:{success:degre > 0}});
}

function fields(actor, use) {
  if(!use || use.manoeuvre) return '';
  if(use.action) return game.i18n.has(`MM3.MANOEUVRE.${use.action}Aide`) ? `<p class="notes">${game.i18n.localize(`MM3.MANOEUVRE.${use.action}Aide`)}</p>` : '';

  const type = use.type ?? 'dc';
  let html = '';

  if(type === 'dc' || type === 'optional' || type === 'theft' || type === 'escape') {
    const dcs = use.dcs ?? [];
    const hint = use.rank ? t('DDRang') : (type === 'escape' ? t('DDSaisie') : (type === 'optional' ? t('DDFacultatif') : ''));

    html += `<div class="form-group"><label>${t('DD')}</label>
      <input type="number" name="dc" value="${type === 'optional' ? '' : (dcs[0] ?? '')}" placeholder="${hint}" />
    </div>`;

    if(dcs.length > 1) html += `<div class="form-group"><label>${t('DDCourants')}</label><div>${dcs.map(d => `<a data-dc="${d}" style="margin-right:8px">${d}</a>`).join('')}</div></div>`;
  }

  if(use.circumstances) {
    const list = use.circumstances === true ? circumstances : use.circumstances;

    html += `<div class="form-group"><label>${t('Circonstance')}</label>
      <select name="circumstance">${list.map(v => `<option value="${v}" ${v === 0 ? 'selected' : ''}>${v > 0 ? '+' : ''}${v}</option>`).join('')}</select>
    </div>`;
  }

  for(const [i, o] of optionsOf(actor, use).entries()) {
    const value = o.dc ? `${t('DD')} +${o.dc}` : `${o.mod}`;

    html += `<div class="form-group"><label>${t(`OPT.${o.id}`)} (${value})</label><input type="checkbox" name="opt" value="${i}" /></div>`;
  }

  const help = `MM3.USAGE.${use.id}.Aide`;

  if(game.i18n.has(help)) html += `<p class="notes">${game.i18n.localize(help)}</p>`;

  return html;
}

export function openSkill(actor, what, name, total, dataKey={}) {
  // Ambiente com pouca visibilidade
  if(what === 'perception') total = Number(total)+ambientFor(actor).perception;

  const uses = available(actor, what);
  const label = use => use.manoeuvre || use.action ? game.i18n.localize(`MM3.MANOEUVRE.${use.manoeuvre ?? use.action}`) : t(`${use.id}.Nom`);
  const rank = what === 'expertise' ? null : actor.system.competence?.[what]?.rang;
  const trained = ['acrobaties', 'investigation', 'technologie', 'soins', 'vehicules'].includes(what) && !has(actor, 'fazTudo');
  const extras = bonuses(actor, what);
  const heroic = [];

  if(hasForSkill(actor, 'maestriaPericia', what)) heroic.push({id:'routine', label:t('Routine')});
  if(hasForSkill(actor, 'esforcoSupremo', what)) heroic.push({id:'vingt', label:t('Vingt')});
  if(has(actor, 'sortePrincipiante') && (Number(rank) || 0) <= 4) heroic.push({id:'debutant', label:t('Debutant')});

  new Dialog({
    title:name,
    content:`<form>
      <div class="form-group"><label>${t('Usage')}</label>
        <select name="use">
          <option value="">${t('Normal')}</option>
          ${uses.map((u, i) => `<option value="${i}">${label(u)}</option>`).join('')}
        </select>
      </div>
      ${trained && !rank ? `<p class="notes">${t('NonForme')}</p>` : ''}
      <div class="mm3-use-fields"></div>
      <div class="form-group"><label>${t('Modificateur')}</label><input type="number" name="mod" value="0" /></div>
      ${extras.map((b, i) => `<div class="form-group"><label>${b.label} (+${b.value})</label><input type="checkbox" name="bonus" data-index="${i}" value="${b.value}" ${b.auto?.(null) ? 'checked' : ''} /></div>`).join('')}
      ${extras.some(b => b.auto) ? `<p class="notes mm3-bonus-note">${t('BonusAuto')}</p>` : ''}
      ${heroic.map(h => `<div class="form-group"><label>${h.label}</label><input type="checkbox" name="heroic" value="${h.id}" /></div>`).join('')}
    </form>`,
    buttons:{
      ok:{label:t('Lancer'), callback:async html => {
        const index = html.find('[name="use"]').val();
        const picked = html.find('[name="heroic"]:checked').map((i, el) => el.value).get();
        const circumstance = html.find('[name="bonus"]:checked').map((i, el) => Number(el.value)).get().reduce((a, b) => a+b, 0);
        let mod = (Number(html.find('[name="mod"]').val()) || 0)+circumstance;
        let die = 0;

        for(const cost of ['vingt', 'debutant']) {
          if(picked.includes(cost) && !await spendHeroPoint(actor)) return;
        }

        if(picked.includes('debutant')) mod += 5;
        if(picked.includes('routine')) die = 10;
        if(picked.includes('vingt')) die = 20;

        if(index === '') return die ? fixed(actor, name, total+mod+rollBonus(actor), die) : rollStd(actor, name, total+mod, dataKey);

        const use = uses[Number(index)];

        // Manobra de ataque: o total da perícia (ou característica) é o bônus de ataque.
        if(use.action) return runAction(actor, use.action, total+mod);

        if(use.manoeuvre) {
          const target = game.user.targets.first()?.actor;

          if(target?.type !== 'personnage') return ui.notifications.warn(t('SansCible'));

          return opposed(actor, target, use.manoeuvre, mod+rollBonus(actor));
        }

        const dc = String(html.find('[name="dc"]').val() ?? '').trim();

        return resolve(actor, name, total, use, {
          die:die,
          mod:mod,
          dc:dc === '' ? NaN : Number(dc),
          circumstance:Number(html.find('[name="circumstance"]').val()) || 0,
          opts:html.find('[name="opt"]:checked').map((i, el) => Number(el.value)).get(),
        });
      }},
    },
    default:'ok',
    render:html => {
      // O jogador que mexeu num bônus não tem a escolha trocada pelo contexto
      html.find('[name="bonus"]').change(ev => $(ev.currentTarget).attr('data-touched', '1'));

      html.find('[name="use"]').change(ev => {
        const value = ev.currentTarget.value;
        const box = html.find('.mm3-use-fields');

        html.find('[name="bonus"]').each((i, el) => {
          if(el.dataset.touched) return;

          el.checked = !!extras[Number(el.dataset.index)]?.auto?.(value === '' ? null : uses[Number(value)]);
        });

        box.html(fields(actor, value === '' ? null : uses[Number(value)]));
        box.find('a[data-dc]').click(e => box.find('[name="dc"]').val(e.currentTarget.dataset.dc));
        html.closest('.app').css('height', 'auto');
      });
    },
  }, {width:420}).render(true);
}
