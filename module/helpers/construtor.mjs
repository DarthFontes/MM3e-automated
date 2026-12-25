/**
 * Construtor de poderes: uma janela para escolher o efeito, a graduação, o traço
 * (Característica Aumentada) e os extras e falhas, com o custo calculado na hora.
 * Cria o poder pronto na ficha, ou edita um poder existente.
 */
import { POUVOIRS, TALENTS, effectLabel, effectDesc } from "./bibliotheque.mjs";
import { ADVANTAGES } from "./advantages-list.mjs";
import { WITH_SKILL } from "./advantages.mjs";
import { applyPreset, enhancedPaths } from "./presets.mjs";
import { syncAttaque } from "./attaques.mjs";
import { syncDeplacement } from "./deplacements.mjs";
import { MODIFIERS, modOfEntry, removableCost } from "./modifiers-list.mjs";
import { reserveFor } from "./variable.mjs";
import { listWeakenTraits } from "./sante.mjs";
import { listFormas, listAreaDefesas, areaText } from "./area.mjs";

const SCOPE = 'mm3e-automated';
const CUSTOM = 'custom';
const AUGMENTE = 'Augmente';
const ENFRAQUECER = 'Enfaiblir';

const t = (key, data) => data ? game.i18n.format(`MM3.CONSTRUTOR.${key}`, data) : game.i18n.localize(`MM3.CONSTRUTOR.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));
const modName = id => game.i18n.localize(`MM3.MODIFICADOR.${id}.Nom`);
const modDesc = id => game.i18n.localize(`MM3.MODIFICADOR.${id}.Desc`);

const entryById = id => POUVOIRS.find(e => e.id === id) ?? null;

// Custo por graduação de Característica Aumentada (Livro Básico)
const traitCost = path => path.startsWith('system.caracteristique.') ? 2 : (path.startsWith('system.defense.') ? 1 : 0);
const traitLabel = path => game.i18n.localize(CONFIG.MM3.listmods[path] ?? path);

// Efeitos que ainda pedem escolhas na aba Modificadores do poder
const needsSetup = entry => /^(affliction|enfaiblir)/.test(entry?.attaque ?? '') || ['absorcao', 'immunite', 'movimento', 'sentidos', 'variavel'].includes(entry?.preset);

// Efeito do catálogo correspondente a um poder já existente
function stateOf(item) {
  const flags = item.flags?.[SCOPE] ?? {};
  const preset = String(flags.preset ?? '');
  let effect = CUSTOM;
  let trait = '';

  if(preset.startsWith('augmente:')) {
    effect = AUGMENTE;
    trait = preset.slice('augmente:'.length);
  } else {
    const entry = POUVOIRS.find(e => (e.preset && e.preset === preset)
      || (e.attaque && e.attaque === flags.attaque)
      || (e.deplacement && e.deplacement === flags.deplacement));

    if(entry) effect = entry.id;
  }

  const mods = {};

  for(const group of ['extras', 'defauts']) {
    for(const entry of Object.values(item.system[group] ?? {})) {
      const mod = modOfEntry(entry);

      if(mod) mods[mod.id] = Number(entry.data?.cout?.value) || 0;
    }
  }

  return {
    effect:effect,
    trait:trait,
    name:item.name,
    rank:Number(item.system.cout?.rang) || 1,
    base:Number(item.system.cout?.parrang) || 0,
    mods:mods,
    forma:flags.attaqueOptions?.forma ?? 'explosao',
    defesa:flags.attaqueOptions?.defesa ?? 'esquive',
    enfTrait:flags.enfaiblir?.trait ?? 'caracteristique.force',
    enfSave:flags.enfaiblir?.save ?? 'vigueur',
    portee:item.system.portee,
  };
}

// Mesmo cálculo do modelo de dados do poder
export function costOf(base, rank, mods) {
  let perRank = base;
  let fixed = 0;
  let per5 = 0;

  for(const [id, value] of Object.entries(mods)) {
    const mod = MODIFIERS.find(m => m.id === id);

    if(!mod) continue;

    const sign = mod.type === 'extra' ? 1 : -1;

    if(id === 'removivel') per5 += value;
    else if(mod.fixe) fixed += sign*value;
    else perRank += sign*value;
  }

  let ranksCost;
  let label;

  if(perRank >= 1) {
    ranksCost = rank*perRank;
    label = t('ParGrad', {value:perRank});
  } else {
    const div = 2-perRank;

    ranksCost = Math.ceil(rank/div);
    label = t('ParGrads', {value:div});
  }

  const full = Math.max(ranksCost+fixed, 1);
  const total = removableCost(full, per5);

  // O desconto do Removível aparece junto dos custos fixos
  return {label:label, fixed:fixed-(full-total), total:total};
}

// Exclusivo aparece no seu efeito; marcado, continua visível para não se perder
const appliesTo = (mod, effect) => !!mod.effects?.includes(effect);

function modRow(m, state, label=modName(m.id)) {
  const checked = m.id in state.mods;
  const value = checked ? state.mods[m.id] : m.value;
  const visible = !m.effects || checked || appliesTo(m, state.effect);

  return `<label class="mm3-mod" ${m.effects ? `data-specific="${m.id}"` : ''} title="${esc(modDesc(m.id))}" style="display:${visible ? 'flex' : 'none'};align-items:center;gap:4px">
    <input type="checkbox" data-mod="${m.id}" ${checked ? 'checked' : ''} style="flex:0 0 auto" />
    <span style="flex:1">${esc(label)}${m.auto ? ' <i class="fas fa-bolt" title="auto"></i>' : ''}</span>
    <input type="number" data-value="${m.id}" value="${value}" style="flex:0 0 42px;width:42px" />
    <span style="flex:0 0 30px;font-size:0.8em">${m.id === 'removivel' ? t('Por5') : (m.fixe ? t('Fixo') : t('PorGrad'))}</span>
  </label>`;
}

const modRows = (type, state) => MODIFIERS.filter(m => m.type === type && !m.effects).map(m => modRow(m, state)).join('');

// Extras e depois falhas exclusivos; as falhas são identificadas no nome
const specificRows = state => MODIFIERS.filter(m => m.effects)
  .sort((a, b) => (a.type === 'defaut')-(b.type === 'defaut'))
  .map(m => modRow(m, state, m.type === 'defaut' ? `${modName(m.id)} (${t('Falha')})` : modName(m.id)))
  .join('');

const options = (list, selected) => Object.entries(list).map(([id, label]) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');

// Campos do construtor (sem atributo name: dentro da ficha do poder não entram no envio do formulário)
function content(state, sheet=false) {
  const effects = [[CUSTOM, t('Personalizado')], ...POUVOIRS.map(e => [e.id, effectLabel(e.id)])]
    .sort((a, b) => a[0] === CUSTOM ? -1 : (b[0] === CUSTOM ? 1 : a[1].localeCompare(b[1])));
  const traits = enhancedPaths().map(p => [p, traitLabel(p)]);
  const tag = sheet ? 'div' : 'form';

  return `<${tag} class="mm3-construtor">
    ${sheet ? '' : `<div class="form-group"><label>${t('Nome')}</label><input type="text" data-field="name" value="${esc(state.name)}" /></div>`}
    <div class="form-group"><label>${t('Efeito')}</label><select data-field="effect">
      ${effects.map(([id, label]) => `<option value="${id}" ${id === state.effect ? 'selected' : ''}>${esc(label)}</option>`).join('')}
    </select></div>
    <div class="form-group trait" style="${state.effect === AUGMENTE ? '' : 'display:none'}"><label>${t('Traco')}</label><select data-field="trait">
      ${traits.map(([p, label]) => `<option value="${p}" ${p === state.trait ? 'selected' : ''}>${esc(label)}</option>`).join('')}
    </select></div>
    <div class="form-group enfraquecer" style="${state.effect === ENFRAQUECER ? '' : 'display:none'}"><label>${esc(game.i18n.localize('MM3.SANTE.Trait'))}</label><select data-field="enfTrait">
      ${options(listWeakenTraits(), state.enfTrait)}
    </select></div>
    <div class="form-group enfraquecer" style="${state.effect === ENFRAQUECER ? '' : 'display:none'}"><label>${esc(game.i18n.localize('MM3.AFFLICTION.Resistance'))}</label><select data-field="enfSave">
      ${options({vigueur:game.i18n.localize('MM3.DEFENSE.Vigueur'), volonte:game.i18n.localize('MM3.DEFENSE.Volonte')}, state.enfSave)}
    </select></div>
    ${sheet ? '' : `<div class="form-group"><label>${esc(game.i18n.localize('MM3.POUVOIR.PORTEE.Label'))}</label><select data-field="portee">
      ${Object.entries(CONFIG.MM3.pouvoirs.portees).map(([id, key]) => `<option value="${id}" ${id === state.portee ? 'selected' : ''}>${esc(game.i18n.localize(key))}</option>`).join('')}
    </select></div>`}
    <div class="form-group"><label>${t('Graduacao')}</label><input type="number" data-field="rank" min="1" value="${state.rank}" /></div>
    <div class="form-group"><label>${t('CustoBase')}</label><input type="number" data-field="base" value="${state.base}" /></div>
    <p style="font-size:0.85em">${t('Ajuda')}</p>
    <div class="specific" style="${MODIFIERS.some(m => appliesTo(m, state.effect) || (m.effects && m.id in state.mods)) ? '' : 'display:none'}">
      <h3>${t('Exclusivos')}</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;max-height:200px;overflow:auto">${specificRows(state)}</div>
    </div>
    <h3>${t('Extras')}</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;max-height:230px;overflow:auto">${modRows('extra', state)}</div>
    <div class="area-opts" style="${'area' in state.mods ? '' : 'display:none'}">
      <div class="form-group"><label>${esc(game.i18n.localize('MM3.AREA.Forma'))}</label><select data-field="forma">${options(listFormas(), state.forma ?? 'explosao')}</select></div>
      <div class="form-group"><label>${esc(game.i18n.localize('MM3.AREA.Defesa'))}</label><select data-field="defesa">${options(listAreaDefesas(), state.defesa ?? 'esquive')}</select></div>
      <p class="area-size" style="font-size:0.85em"></p>
    </div>
    <h3>${t('Falhas')}</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;max-height:180px;overflow:auto">${modRows('defaut', state)}</div>
    <p class="cost" style="font-weight:bold;margin-top:8px"></p>
    <p class="reserve" style="font-weight:bold"></p>
  </${tag}>`;
}

function readState(html) {
  const form = html.find('.mm3-construtor').first();
  const field = key => form.find(`[data-field="${key}"]`);
  const mods = {};

  form.find('input[data-mod]:checked').each((i, el) => {
    const id = el.dataset.mod;

    mods[id] = Number(form.find(`input[data-value="${id}"]`).val()) || 0;
  });

  return {
    name:String(field('name').val() ?? '').trim(),
    effect:field('effect').val(),
    trait:field('trait').val(),
    rank:Math.max(1, Number(field('rank').val()) || 1),
    base:Number(field('base').val()) || 0,
    mods:mods,
    forma:field('forma').val() || 'explosao',
    defesa:field('defesa').val() || 'esquive',
    enfTrait:field('enfTrait').val() || 'caracteristique.force',
    enfSave:field('enfSave').val() || 'vigueur',
    portee:field('portee').val() || undefined,
  };
}

function refresh(html, reserve=null) {
  const state = readState(html);
  const cost = costOf(state.base, state.rank, state.mods);
  const fixed = cost.fixed ? ` ${cost.fixed > 0 ? '+' : ''}${cost.fixed}` : '';

  html.find('.mm3-construtor .trait').toggle(state.effect === AUGMENTE);
  html.find('.mm3-construtor .enfraquecer').toggle(state.effect === ENFRAQUECER);

  let specific = false;

  html.find('.mm3-construtor label[data-specific]').each((i, el) => {
    const id = el.dataset.specific;
    const visible = id in state.mods || appliesTo(MODIFIERS.find(m => m.id === id), state.effect);

    el.style.display = visible ? 'flex' : 'none';
    specific ||= visible;
  });

  html.find('.mm3-construtor .specific').toggle(specific);
  html.find('.mm3-construtor .area-opts').toggle('area' in state.mods);
  html.find('.mm3-construtor p.area-size').text(`${game.i18n.localize('MM3.AREA.Tamanho')}: ${areaText(state.forma, state.mods.area || 1)}`);
  html.find('.mm3-construtor p.cost').text(t('Custo', {label:cost.label, fixed:fixed, total:cost.total}));

  // Poder de um Variável: quanto da reserva a configuração usa com este poder
  if(!reserve) return;

  const used = reserve.used+cost.total;
  const text = reserve.max === Infinity ? t('ReservaLivre', {used:used}) : t('Reserva', {used:used, max:reserve.max, left:reserve.max-used});

  html.find('.mm3-construtor p.reserve').text(text).css('color', used > reserve.max ? '#a00' : '');
}

/**
 * Liga os campos do construtor: custo na hora, sugestão de custo base ao trocar o
 * efeito ou o traço, e onChange(campo) a cada mudança.
 */
function bindBuilder(html, reserve, onChange=null) {
  const box = html.find('.mm3-construtor').first();

  box.find('input, select').on('change', ev => {
    ev.stopPropagation();

    const field = ev.currentTarget.dataset.field;

    if(field === 'effect') {
      const entry = entryById(ev.currentTarget.value);
      const effect = ev.currentTarget.value;

      // Os exclusivos do efeito anterior são desmarcados
      box.find('label[data-specific] input[data-mod]:checked').each((i, el) => {
        if(!appliesTo(MODIFIERS.find(m => m.id === el.dataset.mod), effect)) el.checked = false;
      });

      if(entry) box.find('[data-field="base"]').val(entry.id === AUGMENTE ? traitCost(box.find('[data-field="trait"]').val() ?? '') : entry.cout);
    }

    if(field === 'trait') box.find('[data-field="base"]').val(traitCost(ev.currentTarget.value));

    // O alcance sugerido acompanha o efeito e Distância Aumentada / Alcance Reduzido
    const mod = ev.currentTarget.dataset.mod;

    if(field === 'effect' || mod === 'distanciaAumentada' || mod === 'alcanceReduzido') {
      const state = readState(html);
      const entry = entryById(state.effect);

      if(entry && box.find('[data-field="portee"]').length) box.find('[data-field="portee"]').val(porteeFor(state, entry));
    }

    refresh(html, reserve);
    onChange?.(field, ev.currentTarget.value);
  });

  box.find('input').on('input', () => refresh(html, reserve));

  refresh(html, reserve);
}

/* ---------- Dentro da ficha do poder ---------- */

export function builderHTML(item) {
  return content(stateOf(item), true);
}

// Cada mudança é salva no poder (as mudanças seguidas são juntadas).
export function activateBuilder(html, item) {
  let timer = null;
  let renamed = null;

  bindBuilder(html, reserveFor(item), (field, value) => {
    // Nome ainda é o sugerido pelo efeito anterior: acompanha o efeito novo.
    if(field === 'effect') {
      const before = stateOf(item).effect;
      const suggested = [effectLabel(before), t('NovoPoder')];

      if(suggested.includes(item.name) && entryById(value)) renamed = effectLabel(value);
    }

    clearTimeout(timer);
    timer = setTimeout(async () => {
      const state = readState(html);

      if(state.effect === AUGMENTE && !state.trait) return ui.notifications.warn(t('SemTraco'));
      if(renamed) state.name = renamed;

      renamed = null;
      await editPower(item, state, stateOf(item), {inSheet:true});
    }, 400);
  });
}

function modEntries(mods, startKey) {
  const extras = {};
  const defauts = {};
  let key = startKey;

  for(const [id, value] of Object.entries(mods)) {
    const mod = MODIFIERS.find(m => m.id === id);

    if(!mod) continue;

    const entry = {
      name:modName(id),
      data:{type:mod.type, description:`<p>${esc(modDesc(id))}</p>`, cout:{fixe:mod.fixe, rang:!mod.fixe, value:value}},
      mm3mod:id,
    };

    (mod.type === 'extra' ? extras : defauts)[key++] = entry;
  }

  return {extras, defauts};
}

// Alcance do poder conforme Distância Aumentada / Alcance Reduzido
function porteeFor(state, entry) {
  const portee = entry?.params?.portee;

  if(portee === 'contact' && 'distanciaAumentada' in state.mods) return 'distance';
  if(portee === 'distance' && 'alcanceReduzido' in state.mods) return 'contact';

  return portee;
}

const presetFor = (state, entry) => state.effect === AUGMENTE ? `augmente:${state.trait}` : (entry?.preset ?? '');

async function createPower(actor, state, options={}) {
  const entry = entryById(state.effect);
  const params = entry?.params ?? {action:'libre', portee:'personnelle', duree:'prolonge'};
  const {extras, defauts} = modEntries(state.mods, 1);
  const flags = {};

  if(entry?.attaque) flags.attaque = entry.attaque;
  if(entry?.deplacement) flags.deplacement = entry.deplacement;
  if(options.variable) flags.variable = options.variable;
  if('area' in state.mods) flags.attaqueOptions = {forma:state.forma, defesa:state.defesa};
  if(state.effect === ENFRAQUECER) flags.enfaiblir = {trait:state.enfTrait, save:state.enfSave};

  const data = {
    name:state.name || (entry ? effectLabel(entry.id) : t('NovoPoder')),
    type:'pouvoir',
    img:'systems/mm3e-automated/assets/icons/pouvoir.svg',
    system:{
      ...params,
      portee:state.portee || (entry ? porteeFor(state, entry) : params.portee),
      type:entry?.type ?? 'generaux',
      // Um poder do Variável só liga pela configuração.
      activate:!options.variable,
      notes:entry ? `<p>${esc(game.i18n.localize(`MM3.${/^[a-z]/.test(entry.id) ? 'POWER' : 'BIBLIOTHEQUE'}.${entry.id}.Desc`))}</p>` : '',
      cout:{rang:state.rank, parrang:state.base},
      extras:extras,
      defauts:defauts,
    },
    flags:{[SCOPE]:flags},
  };

  const item = actor ? (await actor.createEmbeddedDocuments('Item', [data]))[0] : await Item.create(data);
  const preset = presetFor(state, entry);

  if(preset) await applyPreset(item, preset);
  if(needsSetup(entry)) item.sheet.render(true);

  return item;
}

async function editPower(item, state, previous, opts={}) {
  const entry = entryById(state.effect);
  const changed = state.effect !== previous.effect;
  const update = {name:state.name || item.name, 'system.cout.rang':state.rank, 'system.cout.parrang':state.base};

  // A janela do poder aberta reenviaria os campos dos modificadores apagados ao fechar.
  const reopen = !opts.inSheet && item.sheet?.rendered;

  if(reopen) await item.sheet.close({submit:false});

  // Entradas incompletas deixadas por uma versão anterior são apagadas.
  for(const group of ['extras', 'defauts']) {
    for(const [key, mod] of Object.entries(item.system[group] ?? {})) {
      if(!mod?.data?.cout) update[`system.${group}.-=${key}`] = null;
    }
  }

  // Troca os modificadores do catálogo; os escritos à mão ficam.
  const keys = [];

  for(const group of ['extras', 'defauts']) {
    for(const [key, mod] of Object.entries(item.system[group] ?? {})) {
      keys.push(Number(key) || 0);

      if(modOfEntry(mod)) update[`system.${group}.-=${key}`] = null;
    }
  }

  const {extras, defauts} = modEntries(state.mods, Math.max(0, ...keys)+1);

  for(const [key, mod] of Object.entries(extras)) update[`system.extras.${key}`] = mod;
  for(const [key, mod] of Object.entries(defauts)) update[`system.defauts.${key}`] = mod;

  if(changed && (entry || previous.effect !== CUSTOM)) {
    update[`flags.${SCOPE}.attaque`] = entry?.attaque ?? '';
    update[`flags.${SCOPE}.deplacement`] = entry?.deplacement ?? '';

    if(entry) {
      update['system.type'] = entry.type;
      Object.assign(update, Object.fromEntries(Object.entries(entry.params).map(([k, v]) => [`system.${k}`, v])));
    }
  }

  if('area' in state.mods) {
    update[`flags.${SCOPE}.attaqueOptions.forma`] = state.forma;
    update[`flags.${SCOPE}.attaqueOptions.defesa`] = state.defesa;
  }

  if(state.effect === ENFRAQUECER) {
    update[`flags.${SCOPE}.enfaiblir.trait`] = state.enfTrait;
    update[`flags.${SCOPE}.enfaiblir.save`] = state.enfSave;
  }

  // O alcance escolhido pelo usuário é mantido; só se refaz quando o efeito ou os modificadores de alcance mudam.
  const rangeMods = s => ['distanciaAumentada', 'alcanceReduzido'].map(id => id in s.mods).join();

  if(state.portee) update['system.portee'] = state.portee;
  else if(entry && (changed || rangeMods(state) !== rangeMods(previous))) update['system.portee'] = porteeFor(state, entry);

  await item.update(update);

  const preset = presetFor(state, entry);
  const old = item.getFlag(SCOPE, 'preset') ?? '';

  if((changed || state.effect === AUGMENTE) && preset !== old && (entry || previous.effect !== CUSTOM)) await applyPreset(item, preset);

  await syncAttaque(item);
  await syncDeplacement(item);

  if(!opts.inSheet && (reopen || (changed && needsSetup(entry)))) item.sheet.render(true);
  // As escolhas do efeito (Enfraquecer, Absorção, Imunidade, Sentidos...) aparecem na aba Automação já na troca
  if(opts.inSheet && changed && needsSetup(entry)) {
    ui.notifications.info(t('VejaAutomacao'));
    // Quem está digitando num campo de texto da ficha não perde o que escreveu: o redesenho espera
    const field = item.sheet?.element?.[0] ?? item.sheet?.element;
    const typing = field?.contains?.(document.activeElement) && document.activeElement?.matches?.('input:not([type=checkbox]):not([type=number]), textarea');

    if(!typing) item.sheet?.render(false);
  }
}

/**
 * options.variable : {parent, config, temp} pour créer le pouvoir dans un Variable
 * options.reserve  : {used, max} réserve déjà utilisée par la configuration
 * options.before / options.after : appelés autour de la création
 */
export function openConstrutor(actor, item=null, options={}) {
  const reserve = options.reserve ?? (item ? reserveFor(item) : null);
  const previous = item ? stateOf(item) : {effect:CUSTOM, trait:enhancedPaths()[0] ?? '', name:'', rank:1, base:1, mods:{}, portee:'personnelle'};
  let autoName = previous.name;

  const dialog = new Dialog({
    title:item ? t('TituloEditar', {name:item.name}) : t('TituloNovo'),
    content:content(previous),
    buttons:{
      ok:{
        icon:'<i class="fas fa-check"></i>',
        label:item ? t('Salvar') : t('Criar'),
        callback:async html => {
          const state = readState(html);

          if(state.effect === AUGMENTE && !state.trait) return ui.notifications.warn(t('SemTraco'));

          if(item) await editPower(item, state, previous);
          else {
            await options.before?.();

            const created = await createPower(actor, state, options);

            await options.after?.(created);
          }
        },
      },
    },
    default:'ok',
    render:html => {
      bindBuilder(html, reserve, (field, value) => {
        if(field !== 'effect') return;

        const entry = entryById(value);
        const name = html.find('[data-field="name"]');

        if(!name.val() || name.val() === autoName) {
          autoName = entry ? effectLabel(value) : '';
          name.val(autoName);
        }
      });
    },
  }, {width:620});

  dialog.render(true);
}

/* ---------- Vantagens ---------- */

// Vantagens do Livro Básico e as do sistema original, cada uma com o seu préréglage
const vantagens = () => [
  ...ADVANTAGES.map(id => ({id:id, preset:id})),
  ...TALENTS,
].map(e => ({...e, label:effectLabel(e.id)})).sort((a, b) => a.label.localeCompare(b.label));

const skills = () => Object.entries(CONFIG.MM3.competences)
  .filter(([k]) => !['new', 'combatcontact', 'combatdistance'].includes(k))
  .map(([k, v]) => [k, game.i18n.localize(v)]);

const attacks = actor => Object.values(actor?.system?.attaque ?? {}).map(a => [a._id, a.label]);

function vantagemContent(actor, state) {
  const list = vantagens();
  const options = (pairs, selected) => pairs.map(([v, l]) => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(l)}</option>`).join('');

  return `<form class="mm3-vantagem">
    <div class="form-group"><label>${t('Vantagem')}</label><select name="vantagem">
      <option value="${CUSTOM}" ${state.vantagem === CUSTOM ? 'selected' : ''}>${esc(t('PersonalizadaV'))}</option>
      ${options(list.map(e => [e.id, e.label]), state.vantagem)}
    </select></div>
    <div class="form-group"><label>${t('Nome')}</label><input type="text" name="name" value="${esc(state.name)}" /></div>
    <div class="form-group"><label>${t('Graduacao')}</label><input type="number" name="rank" min="1" value="${state.rank}" /></div>
    <div class="form-group skill"><label>${t('Pericia')}</label><select name="skill">${options(skills(), state.skill)}</select></div>
    <div class="form-group attack"><label>${t('Ataque')}</label><select name="attack"><option value=""></option>${options(attacks(actor), state.attack)}</select></div>
    <p class="desc" style="font-size:0.9em"></p>
  </form>`;
}

function vantagemState(item) {
  const preset = item.getFlag(SCOPE, 'preset') ?? '';
  const entry = vantagens().find(e => e.preset === preset);

  return {
    vantagem:entry?.id ?? CUSTOM,
    name:item.name,
    rank:Number(item.system.rang) || 1,
    skill:item.getFlag(SCOPE, 'periciaAlvo') ?? '',
    attack:item.getFlag(SCOPE, 'critiqueAttaque') ?? '',
  };
}

async function saveVantagem(actor, item, state) {
  const entry = vantagens().find(e => e.id === state.vantagem) ?? null;
  const name = state.name || entry?.label || t('NovaVantagem');
  const flags = {};

  if(entry && WITH_SKILL.includes(entry.preset)) flags.periciaAlvo = state.skill;
  if(entry?.preset === 'critique') flags.critiqueAttaque = state.attack;

  if(!item) {
    const data = {
      name:name,
      type:'talent',
      img:'systems/mm3e-automated/assets/icons/talent.svg',
      system:{rang:state.rank, description:entry ? `<p>${esc(effectDesc(entry.id))}</p>` : ''},
      flags:{[SCOPE]:flags},
    };

    item = actor ? (await actor.createEmbeddedDocuments('Item', [data]))[0] : await Item.create(data);

    if(entry) await applyPreset(item, entry.preset);

    return item;
  }

  const update = {name:name, 'system.rang':state.rank};

  for(const [key, value] of Object.entries(flags)) update[`flags.${SCOPE}.${key}`] = value;

  // Trocou a vantagem: a descrição acompanha, a não ser que tenha sido escrita à mão
  const previousId = vantagemState(item).vantagem;

  if(entry && entry.id !== previousId) {
    const current = (item.system.description ?? '').trim();
    const oldDefault = previousId === CUSTOM ? '' : `<p>${esc(effectDesc(previousId))}</p>`;

    if(!current || current === oldDefault) update['system.description'] = `<p>${esc(effectDesc(entry.id))}</p>`;
  }

  const reopen = item.sheet?.rendered;

  if(reopen) await item.sheet.close({submit:false});

  await item.update(update);

  const preset = entry?.preset ?? '';

  if(preset !== (item.getFlag(SCOPE, 'preset') ?? '') && (entry || state.vantagem !== vantagemState(item).vantagem)) await applyPreset(item, preset);
  if(reopen) item.sheet.render(true);

  return item;
}

export function openVantagem(actor, item=null) {
  const state = item ? vantagemState(item) : {vantagem:CUSTOM, name:'', rank:1, skill:skills()[0]?.[0] ?? '', attack:''};
  let autoName = state.name;

  const refresh = html => {
    const id = html.find('[name="vantagem"]').val();
    const entry = vantagens().find(e => e.id === id);

    html.find('.skill').toggle(!!entry && WITH_SKILL.includes(entry.preset));
    html.find('.attack').toggle(entry?.preset === 'critique');
    html.find('p.desc').text(entry ? effectDesc(entry.id) : '');
  };

  new Dialog({
    title:item ? t('TituloEditar', {name:item.name}) : t('TituloVantagem'),
    content:vantagemContent(actor, state),
    buttons:{
      ok:{
        icon:'<i class="fas fa-check"></i>',
        label:item ? t('Salvar') : t('CriarVantagem'),
        callback:async html => saveVantagem(actor, item, {
          vantagem:html.find('[name="vantagem"]').val(),
          name:String(html.find('[name="name"]').val() ?? '').trim(),
          rank:Math.max(1, Number(html.find('[name="rank"]').val()) || 1),
          skill:html.find('[name="skill"]').val(),
          attack:html.find('[name="attack"]').val(),
        }),
      },
    },
    default:'ok',
    render:html => {
      html.find('[name="vantagem"]').on('change', ev => {
        const entry = vantagens().find(e => e.id === ev.currentTarget.value);
        const name = html.find('[name="name"]');

        if(!name.val() || name.val() === autoName) {
          autoName = entry?.label ?? '';
          name.val(autoName);
        }

        refresh(html);
      });

      refresh(html);
    },
  }, {width:480}).render(true);
}

export function registerConstrutor() {
  // O poder se edita na própria ficha (construtor embutido); a vantagem, pelo botão no topo da janela.
  Hooks.on('getItemSheetHeaderButtons', (sheet, buttons) => {
    const item = sheet.item;

    if(item?.type !== 'talent' || !item.isOwner) return;

    buttons.unshift({class:'mm3-construtor', icon:'fas fa-hammer', label:t('BotaoEditar'), onclick:() => openVantagem(item.actor, item)});
  });
}
