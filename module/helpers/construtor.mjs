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
import { MODIFIERS, modOfEntry } from "./modifiers-list.mjs";
import { reserveFor } from "./variable.mjs";
import { listFormas, listAreaDefesas, areaText } from "./area.mjs";

const SCOPE = 'mm3e-automated';
const CUSTOM = 'custom';
const AUGMENTE = 'Augmente';

const t = (key, data) => data ? game.i18n.format(`MM3.CONSTRUTOR.${key}`, data) : game.i18n.localize(`MM3.CONSTRUTOR.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));
const modName = id => game.i18n.localize(`MM3.MODIFICADOR.${id}.Nom`);
const modDesc = id => game.i18n.localize(`MM3.MODIFICADOR.${id}.Desc`);

const entryById = id => POUVOIRS.find(e => e.id === id) ?? null;

// Custo por graduação de Característica Aumentada (Livro Básico)
const traitCost = path => path.startsWith('system.caracteristique.') ? 2 : (path.startsWith('system.defense.') ? 1 : 0);
const traitLabel = path => game.i18n.localize(CONFIG.MM3.listmods[path] ?? path);

// Efeitos que ainda pedem escolhas na aba Modificadores do poder
const needsSetup = entry => /^(affliction|enfaiblir)/.test(entry?.attaque ?? '') || ['immunite', 'variavel'].includes(entry?.preset);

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
  };
}

// Mesmo cálculo do modelo de dados do poder
export function costOf(base, rank, mods) {
  let perRank = base;
  let fixed = 0;

  for(const [id, value] of Object.entries(mods)) {
    const mod = MODIFIERS.find(m => m.id === id);

    if(!mod) continue;

    const sign = mod.type === 'extra' ? 1 : -1;

    if(mod.fixe) fixed += sign*value;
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

  return {label:label, fixed:fixed, total:Math.max(ranksCost+fixed, 1)};
}

function modRows(type, state) {
  return MODIFIERS.filter(m => m.type === type).map(m => {
    const checked = m.id in state.mods;
    const value = checked ? state.mods[m.id] : m.value;

    return `<label class="mm3-mod" title="${esc(modDesc(m.id))}" style="display:flex;align-items:center;gap:4px">
      <input type="checkbox" data-mod="${m.id}" ${checked ? 'checked' : ''} style="flex:0 0 auto" />
      <span style="flex:1">${esc(modName(m.id))}${m.auto ? ' <i class="fas fa-bolt" title="auto"></i>' : ''}</span>
      <input type="number" data-value="${m.id}" value="${value}" style="flex:0 0 42px;width:42px" />
      <span style="flex:0 0 30px;font-size:0.8em">${m.fixe ? t('Fixo') : t('PorGrad')}</span>
    </label>`;
  }).join('');
}

const options = (list, selected) => Object.entries(list).map(([id, label]) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');

function content(state) {
  const effects = [[CUSTOM, t('Personalizado')], ...POUVOIRS.map(e => [e.id, effectLabel(e.id)])]
    .sort((a, b) => a[0] === CUSTOM ? -1 : (b[0] === CUSTOM ? 1 : a[1].localeCompare(b[1])));
  const traits = enhancedPaths().map(p => [p, traitLabel(p)]);

  return `<form class="mm3-construtor">
    <div class="form-group"><label>${t('Nome')}</label><input type="text" name="name" value="${esc(state.name)}" /></div>
    <div class="form-group"><label>${t('Efeito')}</label><select name="effect">
      ${effects.map(([id, label]) => `<option value="${id}" ${id === state.effect ? 'selected' : ''}>${esc(label)}</option>`).join('')}
    </select></div>
    <div class="form-group trait" style="${state.effect === AUGMENTE ? '' : 'display:none'}"><label>${t('Traco')}</label><select name="trait">
      ${traits.map(([p, label]) => `<option value="${p}" ${p === state.trait ? 'selected' : ''}>${esc(label)}</option>`).join('')}
    </select></div>
    <div class="form-group"><label>${t('Graduacao')}</label><input type="number" name="rank" min="1" value="${state.rank}" /></div>
    <div class="form-group"><label>${t('CustoBase')}</label><input type="number" name="base" value="${state.base}" /></div>
    <p style="font-size:0.85em">${t('Ajuda')}</p>
    <h3>${t('Extras')}</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;max-height:230px;overflow:auto">${modRows('extra', state)}</div>
    <div class="area-opts" style="${'area' in state.mods ? '' : 'display:none'}">
      <div class="form-group"><label>${esc(game.i18n.localize('MM3.AREA.Forma'))}</label><select name="forma">${options(listFormas(), state.forma ?? 'explosao')}</select></div>
      <div class="form-group"><label>${esc(game.i18n.localize('MM3.AREA.Defesa'))}</label><select name="defesa">${options(listAreaDefesas(), state.defesa ?? 'esquive')}</select></div>
      <p class="area-size" style="font-size:0.85em"></p>
    </div>
    <h3>${t('Falhas')}</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;max-height:180px;overflow:auto">${modRows('defaut', state)}</div>
    <p class="cost" style="font-weight:bold;margin-top:8px"></p>
    <p class="reserve" style="font-weight:bold"></p>
  </form>`;
}

function readState(html) {
  const form = html.find('form.mm3-construtor');
  const mods = {};

  form.find('input[data-mod]:checked').each((i, el) => {
    const id = el.dataset.mod;

    mods[id] = Number(form.find(`input[data-value="${id}"]`).val()) || 0;
  });

  return {
    name:String(form.find('[name="name"]').val() ?? '').trim(),
    effect:form.find('[name="effect"]').val(),
    trait:form.find('[name="trait"]').val(),
    rank:Math.max(1, Number(form.find('[name="rank"]').val()) || 1),
    base:Number(form.find('[name="base"]').val()) || 0,
    mods:mods,
    forma:form.find('[name="forma"]').val() || 'explosao',
    defesa:form.find('[name="defesa"]').val() || 'esquive',
  };
}

function refresh(html, reserve=null) {
  const state = readState(html);
  const cost = costOf(state.base, state.rank, state.mods);
  const fixed = cost.fixed ? ` ${cost.fixed > 0 ? '+' : ''}${cost.fixed}` : '';

  html.find('.trait').toggle(state.effect === AUGMENTE);
  html.find('.area-opts').toggle('area' in state.mods);
  html.find('p.area-size').text(`${game.i18n.localize('MM3.AREA.Tamanho')}: ${areaText(state.forma, state.mods.area || 1)}`);
  html.find('p.cost').text(t('Custo', {label:cost.label, fixed:fixed, total:cost.total}));

  // Poder de um Variável: quanto da reserva a configuração usa com este poder
  if(!reserve) return;

  const used = reserve.used+cost.total;
  const text = reserve.max === Infinity ? t('ReservaLivre', {used:used}) : t('Reserva', {used:used, max:reserve.max, left:reserve.max-used});

  html.find('p.reserve').text(text).css('color', used > reserve.max ? '#a00' : '');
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

  const data = {
    name:state.name || (entry ? effectLabel(entry.id) : t('NovoPoder')),
    type:'pouvoir',
    img:'systems/mm3e-automated/assets/icons/pouvoir.svg',
    system:{
      ...params,
      ...(entry ? {portee:porteeFor(state, entry)} : {}),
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

async function editPower(item, state, previous) {
  const entry = entryById(state.effect);
  const changed = state.effect !== previous.effect;
  const update = {name:state.name || item.name, 'system.cout.rang':state.rank, 'system.cout.parrang':state.base};

  // A janela do poder aberta reenviaria os campos dos modificadores apagados ao fechar.
  const reopen = item.sheet?.rendered;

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

  // Sem trocar de efeito, o alcance ainda acompanha os modificadores.
  if(entry) update['system.portee'] = porteeFor(state, entry);

  await item.update(update);

  const preset = presetFor(state, entry);
  const old = item.getFlag(SCOPE, 'preset') ?? '';

  if((changed || state.effect === AUGMENTE) && preset !== old && (entry || previous.effect !== CUSTOM)) await applyPreset(item, preset);

  await syncAttaque(item);
  await syncDeplacement(item);

  if(reopen || (changed && needsSetup(entry))) item.sheet.render(true);
}

/**
 * options.variable : {parent, config, temp} pour créer le pouvoir dans un Variable
 * options.reserve  : {used, max} réserve déjà utilisée par la configuration
 * options.before / options.after : appelés autour de la création
 */
export function openConstrutor(actor, item=null, options={}) {
  const reserve = options.reserve ?? (item ? reserveFor(item) : null);
  const previous = item ? stateOf(item) : {effect:CUSTOM, trait:enhancedPaths()[0] ?? '', name:'', rank:1, base:1, mods:{}};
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
      html.find('input, select').on('change input', () => refresh(html, reserve));

      // Ao trocar o efeito, sugere o custo do livro e o nome.
      html.find('[name="effect"]').on('change', ev => {
        const id = ev.currentTarget.value;
        const entry = entryById(id);
        const name = html.find('[name="name"]');

        if(entry) html.find('[name="base"]').val(id === AUGMENTE ? traitCost(html.find('[name="trait"]').val() ?? '') : entry.cout);
        if(!name.val() || name.val() === autoName) {
          autoName = entry ? effectLabel(id) : '';
          name.val(autoName);
        }

        refresh(html, reserve);
      });

      html.find('[name="trait"]').on('change', ev => {
        html.find('[name="base"]').val(traitCost(ev.currentTarget.value));
        refresh(html, reserve);
      });

      refresh(html, reserve);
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
  // A edição fica no topo da janela do poder ou da vantagem; a criação, nos botões de adicionar da ficha.
  Hooks.on('getItemSheetHeaderButtons', (sheet, buttons) => {
    const item = sheet.item;

    if(!['pouvoir', 'talent'].includes(item?.type) || !item.isOwner) return;

    const open = item.type === 'pouvoir' ? () => openConstrutor(item.actor, item) : () => openVantagem(item.actor, item);

    buttons.unshift({class:'mm3-construtor', icon:'fas fa-hammer', label:t('BotaoEditar'), onclick:open});
  });
}
