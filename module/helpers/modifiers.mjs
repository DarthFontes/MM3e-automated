/**
 * Extras e falhas (capítulo Modificadores do Livro Básico).
 * Automatiza o que tem efeito mecânico na hora do ataque; o restante aparece como lembrete.
 */
import { setStatus, hasStatus } from "./common.mjs";
import { addStatuses } from "./manoeuvres.mjs";
import { syncAttaque } from "./attaques.mjs";
import { MODIFIERS, modsOf, modFlag } from "./modifiers-list.mjs";
import { dissipate, resistible, sideEffect, uncontrollable, retroButton, addModifierButtons } from "./modificadores-extras.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.MODIFICADOR.${key}`, data) : game.i18n.localize(`MM3.MODIFICADOR.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

export const hasMod = (item, id) => modsOf(item).some(m => m.id === id);
const rankOfMod = (list, id) => list.filter(m => m.id === id).reduce((acc, m) => acc+m.rank, 0);

// Poder que gera o ataque; a opção Área do extra liga a área do ataque.
export const areaFromMods = item => hasMod(item, 'area');

// Bônus e penalidade de ataque dados por Acurado e Impreciso
export const attackMod = item => {
  const list = modsOf(item);

  return 2*rankOfMod(list, 'acurado')-2*rankOfMod(list, 'impreciso');
};

async function fatigue(actor) {
  if(hasStatus(actor, 'exhausted')) return setStatus(actor, 'neutralized');
  if(hasStatus(actor, 'tired')) return setStatus(actor, 'exhausted');

  return setStatus(actor, 'tired');
}

/**
 * Chamado antes de rolar o ataque de um poder.
 * Devolve {ok, bonus}: ok=false quando o efeito não funciona (Inconstante).
 */
// Um ataque contra vários alvos rola uma vez por alvo: o uso é contado uma só vez.
const recent = new Map();

export async function useModifiers(actor, atk) {
  const key = `${actor?.id}.${atk?._id ?? atk?.links?.pwr}`;
  const last = recent.get(key);

  if(last && Date.now()-last.time < 5000) return last.result;

  const result = await run(actor, atk);

  recent.set(key, {time:Date.now(), result:result});

  return result;
}

async function run(actor, atk) {
  const item = actor?.items?.get(atk?.links?.pwr);
  const list = item ? modsOf(item) : [];

  if(!list.length) return {ok:true, bonus:0};

  const lines = [];
  let ok = true;

  // Incontrolável: quem faz o efeito funcionar é o mestre
  if(list.some(m => m.id === 'incontrolavel') && !await uncontrollable(actor, item)) return {ok:false, bonus:0};

  if(list.some(m => m.id === 'inconstante')) {
    const roll = new Roll('1d20');
    await roll.evaluate();

    if(roll.total <= 10) ok = false;

    lines.push(t(ok ? 'Constante' : 'Falhou', {roll:roll.total}));
  }

  if(ok) {
    if(list.some(m => m.id === 'cansativo')) {
      await fatigue(actor);
      lines.push(t('Cansou'));
    }

    if(list.some(m => m.id === 'distracao')) {
      const combatant = game.combat?.combatants.find(c => c.actor?.id === actor.id);

      await addStatuses(actor, ['vulnerability'], combatant?.uuid);
      lines.push(t('Distraido'));
    }

    // Resistível: o efeito ganha um salvamento contra os alvos marcados
    if(list.some(m => m.id === 'resistivel')) await resistible(actor, item, lines);

    // Retroalimentação: botão para quando a manifestação sofrer dano
    if(list.some(m => m.id === 'retroalimentacao')) await retroButton(actor, item);

    // Efeito Colateral que ocorre sempre (-2) vem do mestre; o de falha vem do ataque errado (ver rollAtkTgt)
    const bonus = attackMod(item);

    if(bonus) lines.push(t('BonusAtaque', {bonus:(bonus > 0 ? '+' : '')+bonus}));
  }

  // Lembretes dos demais modificadores (uma vez por ataque)
  const done = new Set(['ricochetear', 'sonifero', 'teleguiado', 'dissipacao', 'resistivel', 'retroalimentacao', 'incontrolavel', 'acurado', 'impreciso', 'area', 'cansativo', 'distracao', 'inconstante', 'multiataque', 'penetrante', 'efeitoSecundario', 'contagioso', 'indireto', 'seletivo', 'afetaIntangivel']);

  for(const mod of list) {
    if(done.has(mod.id)) continue;

    done.add(mod.id);
    lines.push(`<b>${esc(t(`${mod.id}.Nom`))}</b> — ${esc(t(`${mod.id}.Desc`))}`);
  }

  if(lines.length) {
    await ChatMessage.create({
      speaker:ChatMessage.getSpeaker({actor:actor}),
      content:`<h3>${esc(item.name)}</h3>${lines.map(l => `<p>${l}</p>`).join('')}`,
    });
  }

  // Dissipação: cada uso tira 1 graduação do efeito
  if(ok && list.some(m => m.id === 'dissipacao')) await dissipate(actor, item);

  return {ok:ok, bonus:ok ? attackMod(item) : 0};
}

/* ---------- Biblioteca ---------- */

export async function createModifiers(folder) {
  let total = 0;

  for(const mod of MODIFIERS) {
    const name = t(`${mod.id}.Nom`);

    if(game.items.some(i => i.folder?.id === folder.id && i.name === name)) continue;

    await Item.create({
      name:name,
      type:'modificateur',
      img:'systems/mm3e-automated/assets/icons/modificateur.svg',
      folder:folder.id,
      system:{type:mod.type, description:`<p>${esc(t(`${mod.id}.Desc`))}</p>`, cout:{fixe:mod.fixe, rang:!mod.fixe, value:mod.value}},
      flags:{[SCOPE]:{mod:mod.id}},
    });

    total++;
  }

  return total;
}

export { modFlag };

// Efeito Colateral: a falha do ataque (errar) dispara o efeito escolhido pelo mestre
export async function sideEffectOnMiss(actor, atk) {
  const item = actor?.items?.get(atk?.links?.pwr);

  if(item && hasMod(item, 'efeitoColateral')) await sideEffect(actor, item, 'miss');
}

export async function sideEffectOnResist(actor, atk) {
  const item = actor?.items?.get(atk?.links?.pwr);

  if(item && hasMod(item, 'efeitoColateral')) await sideEffect(actor, item, 'resist');
}

export function registerModifiers() {
  Hooks.on('renderChatMessage', (message, html) => addModifierButtons(message, html));

  // Mudar os modificadores de um poder de ataque atualiza o ataque ligado a ele.
  Hooks.on('updateItem', async (item, changes, options, userId) => {
    if(userId !== game.user.id || item.type !== 'pouvoir' || !item.parent) return;

    if(foundry.utils.hasProperty(changes, 'system.extras') || foundry.utils.hasProperty(changes, 'system.defauts')) await syncAttaque(item);
  });
}
