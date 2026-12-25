/**
 * Falhas e extras que pedem uma ação durante o jogo: Dissipação, Resistível, Retroalimentação,
 * Efeito Colateral e Incontrolável. Cada uso do poder chama estas funções (modifiers.mjs).
 */
import { getDices, setStatus } from "./common.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.MODIFICADOR.${key}`, data) : game.i18n.localize(`MM3.MODIFICADOR.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));
const rankOf = item => Number(item?.system?.cout?.rang) || 0;
const speaker = actor => ChatMessage.getSpeaker({actor:actor});
const gmIds = () => game.users.filter(u => u.isGM).map(u => u.id);

// Graus de falha de um teste contra a CD (1 = falhou por até 5)
export const failDegrees = (total, dc) => total >= dc ? 0 : Math.floor((dc-total-1)/5)+1;

// Condições do dano por grau de falha (a tabela padrão do sistema): 1 ferimento, depois tonto, cambaleante e incapacitado
const DAMAGE_STATES = [[], ['dazed'], ['chanceling'], ['neutralized']];
export const damageStates = degrees => DAMAGE_STATES[Math.min(Math.max(degrees, 1), DAMAGE_STATES.length)-1];

/* ---------- Dissipação: cada uso tira 1 graduação ---------- */

export async function dissipate(actor, item) {
  const rank = rankOf(item);

  if(rank <= 0) return null;

  const max = item.getFlag(SCOPE, 'dissipacao')?.max ?? rank;

  await item.update({'system.cout.rang':rank-1, [`flags.${SCOPE}.dissipacao`]:{max:max}});

  if(rank-1 <= 0) await item.update({'system.activate':false});

  await ChatMessage.create({
    speaker:speaker(actor),
    content:`<p>${t(rank-1 <= 0 ? 'DissipacaoZerou' : 'DissipouLinha', {name:esc(item.name), from:rank, to:rank-1})}</p>`,
    flags:{[SCOPE]:{modbtn:{kind:'recuperar', item:item.uuid}}},
  });

  return rank-1;
}

async function recover(itemUuid) {
  const item = await fromUuid(itemUuid);
  const max = item?.getFlag(SCOPE, 'dissipacao')?.max;

  if(!item || !max) return;

  await item.update({'system.cout.rang':max});
  await item.unsetFlag(SCOPE, 'dissipacao');
  ui.notifications.info(t('Recuperado', {name:item.name, rank:max}));
}

/* ---------- Resistível: o efeito ganha um salvamento ---------- */

export async function resistible(actor, item, lines) {
  const targets = [...game.user.targets].map(tk => tk.actor).filter(a => a && a.uuid !== actor.uuid);

  if(!targets.length) return lines.push(t('ResistivelSemAlvo'));

  let defense = item.getFlag(SCOPE, 'resistivelDefesa');

  if(!defense) {
    const options = ['esquive', 'parade', 'vigueur', 'robustesse', 'volonte'].map(id => `<option value="${id}">${game.i18n.localize(CONFIG.MM3.defenses[id] ?? id)}</option>`).join('');

    defense = await Dialog.prompt({
      title:item.name,
      content:`<p>${t('ResistivelPergunta')}</p><select name="defense">${options}</select>`,
      callback:html => html.find('[name="defense"]').val(),
      rejectClose:false,
    });

    if(!defense) return;

    await item.setFlag(SCOPE, 'resistivelDefesa', defense);
  }

  const dc = 10+rankOf(item);

  for(const target of targets) {
    const roll = new Roll(`${getDices().dices} + ${Number(target.system.defense?.[defense]?.total) || 0}`);

    await roll.evaluate();

    const degrees = failDegrees(roll.total, dc);

    lines.push(`${esc(target.name)}: <b>${roll.total}</b> / ${dc} — ${degrees ? t('ResistivelFalhou', {degrees:degrees}) : t('ResistivelResistiu')}`);
  }
}

/* ---------- Retroalimentação: a manifestação sofre dano e o usuário também ---------- */

async function feedback(itemUuid) {
  const item = await fromUuid(itemUuid);
  const actor = item?.parent;

  if(!actor) return;

  const damage = await Dialog.prompt({
    title:item.name,
    content:`<p>${t('RetroPergunta')}</p><input type="number" name="damage" value="0" min="0"/>`,
    callback:html => Number(html.find('[name="damage"]').val()) || 0,
    rejectClose:false,
  });

  if(!damage) return;

  // Salvamento contra o dano, com a graduação do efeito no lugar da Resistência
  const dc = 15+damage;
  const roll = new Roll(`${getDices().dices} + ${rankOf(item)}`);

  await roll.evaluate();

  const degrees = failDegrees(roll.total, dc);
  const lines = [`${esc(actor.name)}: <b>${roll.total}</b> / ${dc}`];

  if(!degrees) lines.push(t('RetroResistiu'));
  else {
    const stacked = game.settings.get(SCOPE, 'stackeddmg');

    for(const status of damageStates(degrees)) await setStatus(actor, status);

    await actor.update({'system.blessure':(Number(actor.system.blessure) || 0)+(stacked ? degrees : 1)});
    lines.push(t('RetroFalhou', {degrees:degrees}));
  }

  await ChatMessage.create({speaker:speaker(actor), rolls:[roll], content:`<h3>${esc(item.name)}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`, sound:CONFIG.sounds.dice});
}

/* ---------- Efeito Colateral e Incontrolável: o mestre decide ---------- */

export async function sideEffect(actor, item, reason) {
  await ChatMessage.create({
    speaker:speaker(actor),
    whisper:[...new Set([...gmIds(), game.user.id])],
    content:`<h3>${esc(item.name)}</h3><p>${t(reason === 'miss' ? 'ColateralErrou' : 'ColateralUso')}</p><p>${t('ColateralRegra')}</p>`,
  });
}

// Incontrolável: só o mestre faz o efeito funcionar; o jogador pede
export async function uncontrollable(actor, item) {
  if(game.user.isGM) return true;

  ui.notifications.warn(t('IncontrolavelBloq'));
  await ChatMessage.create({
    speaker:speaker(actor),
    whisper:[...new Set([...gmIds(), game.user.id])],
    content:`<h3>${esc(item.name)}</h3><p>${t('IncontrolavelPedido', {name:esc(actor.name)})}</p>`,
  });

  return false;
}

// Botões nas mensagens (recuperar graduações, retroalimentação)
export function addModifierButtons(message, html) {
  const data = message.flags?.[SCOPE]?.modbtn;

  if(!data) return;

  const item = fromUuidSync(data.item);

  if(!item?.isOwner) return;

  const label = data.kind === 'recuperar' ? t('RecuperarBtn') : t('RetroBtn');
  const button = $(`<button type="button" class="mm3-talent-btn">${label}</button>`);

  button.click(() => data.kind === 'recuperar' ? recover(data.item) : feedback(data.item));
  html.find('.message-content').append(button);
}

export const retroButton = (actor, item) => ChatMessage.create({
  speaker:speaker(actor),
  content:`<h3>${esc(item.name)}</h3><p>${t('RetroAviso')}</p>`,
  flags:{[SCOPE]:{modbtn:{kind:'retro', item:item.uuid}}},
});
