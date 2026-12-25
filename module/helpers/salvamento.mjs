/**
 * Cartão de salvamento no estilo de uma barra de testes: cada botão de resistência da mensagem
 * vira uma linha com o retrato do alvo, a defesa, a CD e um d20. Clicar rola com o valor do alvo;
 * o resultado fica na própria linha (guardado na mensagem). O mestre tem "Rolar todos".
 */
import { rollVs } from "./common.mjs";
import { sideEffectOnResist } from "./modifiers.mjs";
import { isObject, objectToughness } from "./bases.mjs";

const SCOPE = 'mm3e-automated';
const SOCKET = 'system.mm3e-automated';
// Mensagens do mesmo ataque (mesmo autor e nome, em até 30 s) contam como um grupo
const GROUP_WINDOW = 30000;

const t = (key, data) => data ? game.i18n.format(`MM3.SALVAMENTO.${key}`, data) : game.i18n.localize(`MM3.SALVAMENTO.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

const buttonsOf = root => $(root).find('button.btnRoll');
const savesOf = message => message?.flags?.[SCOPE]?.saves ?? {};
const tokenOf = id => canvas.scene?.tokens.find(token => token.id === id) ?? null;
const canRoll = actor => !!actor && (game.user.isGM || actor.testUserPermission(game.user, 'OWNER'));
const defenseName = type => game.i18n.localize(CONFIG.MM3.defenses?.[type] ?? type);

function portrait(token) {
  const src = token?.texture?.src ?? '';

  return /\.(webm|mp4|m4v)$/i.test(src) || !src ? (token?.actor?.img ?? 'icons/svg/mystery-man.svg') : src;
}

// Resultado de um salvamento na linha: total, sucesso ou falha
function resultHtml(saved) {
  return `<span class="mm3-save-result ${saved.ok ? 'ok' : 'ko'}"><b>${esc(saved.total)}</b> <i class="fas ${saved.ok ? 'fa-check' : 'fa-xmark'}"></i></span>`;
}

/**
 * Chamado quando a mensagem é desenhada: troca cada botão de resistência por uma linha do cartão.
 * Os botões continuam sendo button.btnRoll com os mesmos dados.
 */
export function enhanceSaves(message, html) {
  const buttons = buttonsOf(html);

  if(!buttons.length) return;

  // Ataque combinado numa equipe: o salvamento está no cartão do ataque de equipe
  if(message?.flags?.[SCOPE]?.equipe) {
    buttons.each((i, el) => $(el).closest('div.btn').remove());
    html.find('.dice-result').first().append(`<p class="mm3-save-team">${game.i18n.localize('MM3.REGRAS.EquipeCombinado')}</p>`);

    return;
  }

  const saved = savesOf(message);
  const list = $('<div class="mm3-saves"></div>');
  let pending = 0;

  buttons.each((index, el) => {
    const button = $(el);
    const wrapper = button.closest('div.btn');
    const token = tokenOf(button.data('target'));
    const mine = canRoll(token?.actor);
    const done = saved[index];
    const row = $(`<div class="mm3-save-row" data-index="${index}">
      <img class="mm3-save-img" src="${esc(portrait(token))}" alt="">
      <span class="mm3-save-name">${esc(token?.name ?? '?')}</span>
      <span class="mm3-save-info">${esc(defenseName(button.data('savetype')))} · ${t('CD')} ${esc(button.data('vs'))}</span>
    </div>`);

    button.html('<i class="fas fa-dice-d20"></i>').attr('title', `${defenseName(button.data('savetype'))} — ${t('CD')} ${button.data('vs')}`).addClass('mm3-save-die');
    button.attr('data-index', index);

    if(done) {
      button.remove();
      row.append(resultHtml(done));
    } else {
      pending++;
      row.append(button);

      if(!mine) button.prop('disabled', true).addClass('mm3-save-locked');
    }

    list.append(row);
    wrapper.remove();
  });

  const host = html.find('.dice-result').first();

  (host.length ? host : html.find('.message-content')).append(list);

  // O mestre rola os pendentes deste ataque de uma vez
  if(game.user.isGM && pending) {
    const all = $(`<button type="button" class="mm3-save-all"><i class="fas fa-dice"></i> ${t('RolarTodos')}</button>`);

    all.click(ev => {
      ev.stopPropagation();
      all.prop('disabled', true);
      rollGroup(message);
    });
    list.after(all);
  }
}

// Joga o resultado na mensagem (direto quando o usuário pode editá-la; senão pelo mestre)
async function store(message, index, result) {
  const saved = {total:result.total, ok:result.success};

  if(message.isOwner) return message.update({[`flags.${SCOPE}.saves.${index}`]:saved});

  if(game.users.activeGM) game.socket.emit(SOCKET, {action:'saveDone', message:message.id, index:index, saved:saved});
}

/**
 * Rola o salvamento da linha. button é o button.btnRoll (da tela ou de um HTML solto).
 */
export async function rollSave(message, button, index, options={}) {
  const el = $(button);

  if(savesOf(message)[index]) return;

  const token = tokenOf(el.data('target'));

  if(!token || !canRoll(token.actor)) return;

  const savetype = el.data('savetype');
  const actor = token.actor;
  const score = isObject(actor) ? objectToughness(actor) : actor.system.defense[savetype].total;
  let report = null;

  await rollVs(actor, defenseName(savetype), score, el.data('vs'), {
    typeAtk:el.data('type'),
    atk:el.data('datk'),
    str:el.data('dstr'),
    tkn:token,
    from:{actor:message.speaker?.actor, token:message.speaker?.token},
    report:result => { report = result; },
  }, {alt:!!options.alt});

  if(report) await store(message, index, report);

  // Efeito Colateral: o alvo resistiu com sucesso (uma vez por mensagem de ataque)
  if(report?.success === true && !RESISTED.has(message.id)) {
    RESISTED.add(message.id);

    const raw = el.data('datk');
    const atk = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const attacker = canvas.scene?.tokens.get(message.speaker?.token)?.actor ?? game.actors.get(message.speaker?.actor);

    if(attacker && atk) await sideEffectOnResist(attacker, atk);
  }
}

const RESISTED = new Set();

const flavorOf = message => $(`<div>${message.content}</div>`).find('.dice-total.flavor').first().text().trim();

// Mensagens do mesmo ataque que ainda têm salvamentos por rolar
function groupOf(message) {
  const flavor = flavorOf(message);

  return game.messages.contents.filter(m => m.id === message.id || (
    m.speaker?.actor === message.speaker?.actor
    && Math.abs(m.timestamp-message.timestamp) <= GROUP_WINDOW
    && buttonsOf($(`<div>${m.content}</div>`)).length
    && flavorOf(m) === flavor
  ));
}

async function rollGroup(message) {
  for(const m of groupOf(message)) {
    const found = buttonsOf($(`<div>${m.content}</div>`));

    for(let index = 0;index < found.length;index++) await rollSave(m, found[index], index);
  }
}

export function registerSaves() {
  Hooks.once('ready', () => {
    game.socket.on(SOCKET, async data => {
      if(data?.action !== 'saveDone' || game.users.activeGM?.id !== game.user.id) return;

      const message = game.messages.get(data.message);

      if(message) await message.update({[`flags.${SCOPE}.saves.${data.index}`]:data.saved});
    });
  });
}
