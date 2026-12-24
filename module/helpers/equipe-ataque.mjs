/**
 * Ataque de equipe (Livro Básico): ataques com o mesmo efeito e salvamento, a até 5 graduações um do
 * outro, se combinam. Vale o efeito de maior graduação, e os graus de sucesso dos demais dão +2
 * (um grau) ou +5 (três ou mais) a ela. Os ataques que erram simplesmente não contam.
 */
import { teamModifier } from "./rules.mjs";

const SCOPE = 'mm3e-automated';
const RANGE = 5;
const RECENT = 30*60*1000;
const t = (key, data) => data ? game.i18n.format(`MM3.REGRAS.${key}`, data) : game.i18n.localize(`MM3.REGRAS.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

// Bônus dos graus combinados dos outros ataques: nunca é penalidade
export const teamAttackBonus = degrees => Math.max(0, teamModifier(degrees));

// Salvamento (efeito + defesa) que todos os ataques têm em comum; o dano vem primeiro
export function commonSave(entries) {
  const key = b => `${b.typeAtk}|${b.saveType}`;
  const sets = entries.map(e => new Map((e.btn ?? []).filter(b => b.typeAtk !== 'area').map(b => [key(b), b])));
  const keys = [...(sets[0]?.keys() ?? [])].filter(k => sets.every(s => s.has(k)));
  const best = keys.find(k => k.startsWith('dmg|')) ?? keys[0];

  return best ? {typeAtk:sets[0].get(best).typeAtk, saveType:sets[0].get(best).saveType} : null;
}

/**
 * entries: [{vs, degrees}] já filtrados pelo salvamento comum.
 * Devolve o ataque principal (maior graduação), o bônus e a nova CD, ou {error}.
 */
export function combine(entries) {
  if(entries.length < 2) return {error:'EquipeMinimo'};

  const values = entries.map(e => Number(e.vs) || 0);

  if(Math.max(...values)-Math.min(...values) > RANGE) return {error:'EquipeAlcance'};

  const primary = values.indexOf(Math.max(...values));
  // Um acerto vale ao menos um grau
  const degrees = entries.reduce((sum, e, i) => i === primary ? sum : sum+Math.max(1, Number(e.degrees) || 0), 0);
  const bonus = teamAttackBonus(degrees);

  return {primary:primary, degrees:degrees, bonus:bonus, vs:values[primary]+bonus};
}

// Acerto com teste de ataque, ou efeito sem teste (conta como um grau de sucesso)
const dataOf = message => {
  const flags = message.flags?.[SCOPE];

  return flags?.ataque?.hit ? flags.ataque : (flags?.efeitoEquipe ?? null);
};

const authorOf = message => message.speaker?.alias ?? fromUuidSync(dataOf(message)?.actor)?.name ?? '?';

// Acertos recentes contra o alvo marcado que ainda não foram combinados
function candidates(tokenId) {
  const now = Date.now();

  return game.messages.contents
    .filter(m => {
      const data = dataOf(m);

      return data && data.target === tokenId && !m.flags?.[SCOPE]?.equipe && now-m.timestamp <= RECENT && (data.btn ?? []).length;
    })
    .sort((a, b) => b.timestamp-a.timestamp);
}

export async function teamAttack(actor) {
  if(!game.user.isGM) return ui.notifications.warn(t('EquipeSoMestre'));

  const target = game.user.targets.first()?.document;

  if(!target) return ui.notifications.warn(t('EquipeSemAlvo'));

  const list = candidates(target.id);

  if(list.length < 2) return ui.notifications.warn(t('EquipeSemAtaques'));

  const newest = list[0].timestamp;
  const rows = list.map((m, i) => {
    const data = dataOf(m);
    const vs = Math.max(...data.btn.map(b => Number(b.vs) || 0));

    return `<p><label><input type="checkbox" name="pick" value="${i}" ${newest-m.timestamp <= 120000 ? 'checked' : ''}/> ${esc(authorOf(m))} — ${esc(data.name || '—')} (${t('EquipeCD')} ${vs}, ${t('EquipeGraus', {value:data.degrees ?? 1})})</p>`;
  }).join('');
  const picked = await Dialog.prompt({
    title:t('EquipeAtaque'),
    content:`<p>${t('EquipeEscolha', {name:esc(target.name)})}</p>${rows}`,
    callback:html => html.find('[name="pick"]:checked').map((i, el) => Number(el.value)).get(),
    rejectClose:false,
  });

  if(!picked?.length) return;

  const chosen = picked.map(i => list[i]);
  const pair = commonSave(chosen.map(dataOf));

  if(!pair) return ui.notifications.warn(t('EquipeSemPar'));

  const entries = chosen.map(m => {
    const data = dataOf(m);
    const btn = data.btn.find(b => b.typeAtk === pair.typeAtk && b.saveType === pair.saveType);

    return {vs:btn.vs, degrees:data.degrees, message:m, data:data};
  });
  const result = combine(entries);

  if(result.error) return ui.notifications.warn(t(result.error));

  const main = entries[result.primary];
  const rMode = game.settings.get("core", "rollMode");

  await ChatMessage.create(ChatMessage.applyRollMode({
    user:game.user.id,
    speaker:main.message.speaker,
    style:CONST.CHAT_MESSAGE_STYLES.ROLL,
    content:await renderTemplate('systems/mm3e-automated/templates/roll/std.html', {
      flavor:`${t('EquipeAtaque')}: ${main.data.name || '—'}${result.bonus ? ` (+${result.bonus})` : ''}`,
      text:t('EquipeResumo', {names:chosen.map(m => esc(authorOf(m))).join(', '), degrees:result.degrees, bonus:result.bonus}),
      isCombat:true,
      isSuccess:true,
      tgtName:target.name,
      dataAtk:main.data.atk,
      dataStr:main.data.str,
      btn:[{typeAtk:pair.typeAtk, target:target.id, saveType:pair.saveType, vs:result.vs}],
    }),
  }, rMode), {rollMode:rMode});

  // Os ataques combinados deixam de ter os próprios botões de salvamento
  for(const m of chosen) await m.update({[`flags.${SCOPE}.equipe`]:true});
}
