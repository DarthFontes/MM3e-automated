/**
 * Extras de ataque do Livro Básico: Multiataque, Penetrante (contra Resistência Impenetrável),
 * Efeito Secundário, Contagioso, Indireto e Seletivo.
 */
import { modsOf } from "./modifiers-list.mjs";

const SCOPE = 'mm3e-automated';
const t = (key, data) => data ? game.i18n.format(`MM3.EXTRAS.${key}`, data) : game.i18n.localize(`MM3.EXTRAS.${key}`);
const esc = text => foundry.utils.escapeHTML(String(text ?? ''));

// Extras do poder ou da arma que gerou o ataque
export function extrasOf(actor, atk) {
  const item = actor?.items?.get?.(atk?.links?.pwr || atk?.auto);
  const mods = item ? modsOf(item) : [];
  const has = id => mods.some(m => m.id === id);
  const weapons = item?.getFlag?.(SCOPE, 'arma') ?? [];

  return {
    multi:has('multiataque') || !!atk?.multi || weapons.some(w => w.multi),
    penetrating:mods.filter(m => m.id === 'penetrante').reduce((acc, m) => acc+m.rank, 0),
    secondary:has('efeitoSecundario'),
    contagious:has('contagioso'),
    indirect:has('indireto'),
    // Ricochetear supera cobertura como o Indireto; Sonífero troca Incapacitado por Adormecido
    ricochet:has('ricochetear'),
    homing:mods.filter(m => m.id === 'teleguiado').reduce((acc, m) => acc+m.rank, 0),
    sleepy:has('sonifero'),
    selective:has('seletivo'),
    intangible:mods.filter(m => m.id === 'afetaIntangivel').reduce((acc, m) => acc+m.rank, 0),
    // Descritores do poder (lista da ficha), para as imunidades a descritores
    descriptors:Object.values(item?.system?.descripteurs ?? {}).map(String).filter(Boolean).join('; '),
  };
}

// Multiataque num só alvo: a CD sobe +2 com 2 graus de sucesso e +5 com 3 ou mais.
export const multiBonus = degrees => degrees >= 3 ? 5 : (degrees >= 2 ? 2 : 0);

// Maior graduação de Impenetrável entre os poderes ligados (ou a do veículo)
export function imperviousOf(actor) {
  let best = Number(actor?.flags?.[SCOPE]?.impenetravel) || 0;

  for(const item of actor?.items ?? []) {
    if(item.type !== 'pouvoir' || !item.system.activate) continue;
    if(!modsOf(item).some(m => m.id === 'impenetravel')) continue;

    best = Math.max(best, Number(item.system.cout?.rang) || 0);
  }

  return best;
}

/**
 * CD depois da Resistência Impenetrável. O efeito com graduação até metade dela (para cima)
 * é ignorado, a não ser pela graduação de Penetrante. O bônus do Multiataque não ajuda a passar.
 * Devolve {vs, ignored, note}.
 */
export function impervious(target, atk, kind, vs) {
  const save = atk?.save?.[kind];
  const rating = save?.type === 'robustesse' ? imperviousOf(target) : 0;

  if(!rating) return {vs:vs, ignored:false, note:''};

  const base = Number(save.defense) || 0;
  const rank = Number(vs)-base-(Number(atk.multiBonus) || 0);

  if(rank > Math.ceil(rating/2)) return {vs:vs, ignored:false, note:''};

  const through = Math.min(Number(atk.extras?.penetrating) || 0, rank);

  if(through > 0) return {vs:base+through, ignored:false, note:t('Penetrou', {rank:through})};

  return {vs:vs, ignored:true, note:t('Ignorado', {rank:rating})};
}

const speaker = actor => ChatMessage.getSpeaker({actor:actor});

export async function sayImpervious(target, note) {
  await ChatMessage.create({speaker:speaker(target), content:`<p>${esc(note)}</p>`});
}

// Botões de resistência de um efeito já lançado, contra um alvo
export async function postSave(actor, {name, btn, atk, str, target, text}) {
  const token = canvas.scene?.tokens.find(tk => tk.id === target);

  if(!token) return;

  const content = await renderTemplate('systems/mm3e-automated/templates/roll/std.html', {
    flavor:name,
    isCombat:true,
    isSuccess:true,
    tgtName:token.name,
    text:text,
    dataAtk:atk,
    dataStr:str,
    btn:btn.map(b => ({...b, target:target})),
  });

  await ChatMessage.create({speaker:speaker(actor), content:content});
}

/**
 * Depois que o efeito alcança um alvo: agenda o Efeito Secundário e oferece o Contágio.
 * atk e str já vêm em texto (o mesmo que vai nos botões).
 */
export async function afterEffect(actor, {extras, name, btn, atk, str, target}) {
  if(!btn.length) return;

  const title = name || actor.name;

  if(extras.secondary) {
    const combat = game.combat?.started ? game.combat : null;

    if(combat && combat.combatants.some(c => c.actor?.id === actor.id)) {
      const id = JSON.parse(atk)._id;
      const list = (actor.getFlag(SCOPE, 'secundario') ?? []).filter(e => e.id !== id || e.target !== target);

      // Não se acumula: um novo acerto só adia o segundo efeito.
      await actor.setFlag(SCOPE, 'secundario', [...list, {id:id, target:target, combat:combat.id, round:combat.round, name:title, btn:btn, atk:atk, str:str}]);
    } else await ChatMessage.create({speaker:speaker(actor), content:`<p>${t('SecundarioFora')}</p>`});
  }

  if(extras.contagious) {
    await ChatMessage.create({
      speaker:speaker(actor),
      content:`<h3>${esc(title)}</h3><p>${t('Contagio')}</p><button type="button" class="btnContagio">${t('Contagiar')}</button>`,
      flags:{[SCOPE]:{contagio:{actor:actor.uuid, name:title, btn:btn, atk:atk, str:str}}},
    });
  }
}

// Seletivo: escolher quem da área é afetado (de saída, quem não é do mesmo lado do atacante)
export async function chooseSelective(ids, own) {
  if(!ids.length) return ids;

  const side = own?.document?.disposition ?? own?.disposition;
  const rows = ids.map(id => {
    const token = canvas.scene.tokens.find(tk => tk.id === id);
    const checked = side === undefined || token?.disposition !== side ? 'checked' : '';

    return `<p><label><input type="checkbox" name="${id}" ${checked}/> ${esc(token?.name)}</label></p>`;
  }).join('');

  return await Dialog.prompt({
    title:t('Seletivo'),
    content:`<p>${t('Escolha')}</p>${rows}`,
    callback:html => ids.filter(id => html.find(`input[name="${id}"]`).prop('checked')),
    rejectClose:false,
  });
}

export function registerAttackExtras() {
  // Efeito Secundário: repete no fim do turno do atacante, na rodada seguinte.
  Hooks.on('updateCombat', async (combat, changed, options) => {
    if(game.users.activeGM?.id !== game.user.id) return;
    if(!('turn' in changed) && !('round' in changed)) return;
    if(options.direction !== 1) return;

    const actor = combat.combatants.get(combat.previous?.combatantId)?.actor;
    const list = actor?.getFlag(SCOPE, 'secundario') ?? [];
    const due = list.filter(e => e.combat === combat.id && combat.previous.round > e.round);

    if(!due.length) return;

    await actor.setFlag(SCOPE, 'secundario', list.filter(e => !due.includes(e)));

    for(const entry of due) await postSave(actor, {...entry, name:`${entry.name} — ${t('Secundario')}`});
  });

  Hooks.on('renderChatMessage', (message, html) => {
    const data = message.flags?.[SCOPE]?.contagio;

    if(!data) return;

    html.find('button.btnContagio').click(async () => {
      const targets = [...game.user.targets].map(tk => tk.document.id);

      if(!targets.length) return ui.notifications.warn(t('Marque'));

      const actor = await fromUuid(data.actor);

      const infected = data.infected ?? [];
      const fresh = [];

      for(const target of targets) {
        const token = canvas.scene?.tokens.get(target);

        if(infected.includes(target)) {
          ui.notifications.warn(t('JaContagiado', {name:token?.name ?? ''}));
          continue;
        }

        fresh.push(target);
        await postSave(actor, {...data, target:target});
      }

      if(!fresh.length) return;

      const all = [...infected, ...fresh];
      const names = all.map(id => esc(canvas.scene?.tokens.get(id)?.name)).join(', ');

      // O mestre guarda a lista; quem clica pode não ter permissão de editar a mensagem
      if(message.isOwner) await message.update({content:`${message.content.replace(/<p class="mm3-infected">.*?<\/p>/, '')}<p class="mm3-infected">${t('Contagiados', {list:names})}</p>`, [`flags.${SCOPE}.contagio.infected`]:all});
    });
  });
}
