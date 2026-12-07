/**
 * Tokens vinculados: a ficha aberta pelo token e a da aba Atores passam a ser o mesmo
 * personagem. Um token desvinculado guarda uma cópia à parte, que não conversa com o ator.
 *
 *  - Atores novos já nascem com o token vinculado (configuração do mundo).
 *  - Uma vez por mundo, os atores e tokens existentes são vinculados, exceto quando o
 *    mesmo ator aparece mais de uma vez numa cena (capangas ficam como estão).
 */
const SCOPE = 'mm3e-automated';
const TYPES = ['personnage', 'vehicule', 'qg'];
const t = (key, data) => data ? game.i18n.format(`MM3.TOKENS.${key}`, data) : game.i18n.localize(`MM3.TOKENS.${key}`);

const enabled = () => game.settings.get(SCOPE, 'vincularTokens');

// Atores que aparecem mais de uma vez na mesma cena: provavelmente capangas
function repeated() {
  const ids = new Set();

  for(const scene of game.scenes) {
    const count = {};

    for(const token of scene.tokens) {
      if(!token.actorId) continue;

      count[token.actorId] = (count[token.actorId] ?? 0)+1;
    }

    for(const [id, n] of Object.entries(count)) if(n > 1) ids.add(id);
  }

  return ids;
}

async function linkExisting() {
  const skip = repeated();
  let actors = 0;
  let tokens = 0;

  for(const actor of game.actors) {
    if(!TYPES.includes(actor.type) || skip.has(actor.id) || actor.prototypeToken.actorLink) continue;

    await actor.update({'prototypeToken.actorLink':true});
    actors++;
  }

  for(const scene of game.scenes) {
    const updates = scene.tokens
      .filter(token => !token.actorLink && token.actor && TYPES.includes(token.actor.type) && token.actorId && !skip.has(token.actorId) && game.actors.has(token.actorId))
      .map(token => ({_id:token.id, actorLink:true}));

    if(!updates.length) continue;

    await scene.updateEmbeddedDocuments('Token', updates);
    tokens += updates.length;
  }

  await game.settings.set(SCOPE, 'tokensVinculados', true);

  if(actors || tokens || skip.size) ui.notifications.info(t('Vinculados', {actors:actors, tokens:tokens, skipped:skip.size}), {permanent:true});
}

export function registerTokens() {
  game.settings.register(SCOPE, 'vincularTokens', {
    name:'MM3.TOKENS.Config',
    hint:'MM3.TOKENS.ConfigAjuda',
    scope:'world',
    config:true,
    type:Boolean,
    default:true,
  });

  game.settings.register(SCOPE, 'tokensVinculados', {scope:'world', config:false, type:Boolean, default:false});

  // Ator novo: token vinculado, salvo se quem criou já escolheu.
  Hooks.on('preCreateActor', (actor, data) => {
    if(!enabled() || !TYPES.includes(actor.type)) return;
    if(foundry.utils.hasProperty(data, 'prototypeToken.actorLink')) return;

    actor.updateSource({'prototypeToken.actorLink':true});
  });

  Hooks.once('ready', async () => {
    if(!game.user.isGM || game.users.activeGM?.id !== game.user.id) return;
    if(!enabled() || game.settings.get(SCOPE, 'tokensVinculados')) return;

    try {
      await linkExisting();
    } catch(err) {
      console.error('MM3 | vincular tokens', err);
    }
  });
}
