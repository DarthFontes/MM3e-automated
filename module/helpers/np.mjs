/**
 * Limites de Nível de Poder (Livro Básico, capítulo 1):
 *  - modificador de perícia ≤ NP + 10;
 *  - bônus de ataque + graduação de efeito ≤ 2 × NP; efeito sem teste de ataque ≤ NP;
 *  - Esquiva + Resistência, Aparar + Resistência e Fortitude + Vontade ≤ 2 × NP.
 * As defesas contam pelo valor permanente (sem ferimentos, condições e bônus temporários).
 * Personagens do mestre não são restritos: o aviso ao editar vale só para fichas de jogadores.
 */
const t = (key, data) => data ? game.i18n.format(`MM3.NP.${key}`, data) : game.i18n.localize(`MM3.NP.${key}`);
const loc = key => game.i18n.localize(key);

const SKIP = ['new'];

function defense(actor, key) {
  const d = actor.system.defense?.[key];

  return Number(d?.limiteNP ?? d?.total) || 0;
}

function attackEffect(atk) {
  return Number(atk.effet) || Math.max(Number(atk.save?.dmg?.effet) || 0, Number(atk.save?.affliction?.effet) || 0);
}

/**
 * Lista de conferências: {group, label, detail, value, limit, over}. null sem NP definido.
 */
export function npChecks(actor) {
  const np = Number(actor?.system?.puissance) || 0;

  if(!np || actor.type !== 'personnage') return null;

  const checks = [];
  const add = (group, label, value, limit, detail='') => checks.push({group:group, label:label, detail:detail, value:value, limit:limit, over:value > limit});

  // Perícias (inclusive as de combate e Especialidades)
  for(const [key, comp] of Object.entries(actor.system.competence ?? {})) {
    if(SKIP.includes(key) || !CONFIG.MM3.competences[key]) continue;

    const name = loc(CONFIG.MM3.competences[key]);

    if(comp?.list) {
      for(const sub of Object.values(comp.list)) {
        if(!sub || typeof sub !== 'object') continue;

        add('pericia', `${name}: ${sub.label || '—'}`, Number(sub.total) || 0, np+10);
      }
    } else add('pericia', name, Number(comp?.total) || 0, np+10);
  }

  // Ataques
  for(const atk of Object.values(actor.system.attaque ?? {})) {
    if(!atk || typeof atk !== 'object') continue;

    const effect = attackEffect(atk);
    const bonus = Number(atk.attaque) || 0;
    const label = atk.label || '—';

    // Sem teste de ataque (área, percepção, efeitos sem ataque): o efeito sozinho até o NP
    if(atk.settings?.noatk || atk.area?.has) add('ataque', label, effect, np, t('SoEfeito', {effect:effect}));
    else add('ataque', label, bonus+effect, 2*np, t('AtaqueEfeito', {bonus:bonus, effect:effect}));
  }

  // Defesas
  const dodge = defense(actor, 'esquive');
  const parry = defense(actor, 'parade');
  const tough = defense(actor, 'robustesse');
  const fort = defense(actor, 'vigueur');
  const will = defense(actor, 'volonte');
  const name = key => loc(CONFIG.MM3.defenses[key]);

  add('defesa', `${name('esquive')} + ${name('robustesse')}`, dodge+tough, 2*np, `${dodge} + ${tough}`);
  add('defesa', `${name('parade')} + ${name('robustesse')}`, parry+tough, 2*np, `${parry} + ${tough}`);
  add('defesa', `${name('vigueur')} + ${name('volonte')}`, fort+will, 2*np, `${fort} + ${will}`);

  return {np:np, checks:checks, over:checks.filter(c => c.over)};
}

// Contexto da aba Limites de NP
export function npContext(actor) {
  const result = npChecks(actor);

  if(!result) return {np:0, count:0, groups:[]};

  const groups = ['defesa', 'ataque', 'pericia'].map(id => ({
    id:id,
    label:t(`Grupo.${id}`),
    rows:result.checks.filter(c => c.group === id).sort((a, b) => (b.value-b.limit)-(a.value-a.limit)),
  })).filter(g => g.rows.length);

  return {np:result.np, count:result.over.length, groups:groups};
}

/* ---------- Aviso ao editar ---------- */

const last = new Map();
const timers = new Map();

function check(actor, userId) {
  if(!actor || actor.type !== 'personnage' || userId !== game.user.id || !actor.hasPlayerOwner) return;

  clearTimeout(timers.get(actor.id));
  timers.set(actor.id, setTimeout(() => {
    const result = npChecks(actor);
    const now = new Set((result?.over ?? []).map(c => `${c.group}:${c.label}`));
    const before = last.get(actor.id) ?? new Set();
    const fresh = (result?.over ?? []).filter(c => !before.has(`${c.group}:${c.label}`));

    last.set(actor.id, now);

    if(!fresh.length) return;

    ui.notifications.warn(t('Estourou', {name:actor.name, np:result.np, list:fresh.map(c => `${c.label} (${c.value}/${c.limit})`).join(', ')}));
  }, 300));
}

export function registerNP() {
  Hooks.on('updateActor', (actor, changes, options, userId) => check(actor, userId));

  for(const hook of ['createItem', 'updateItem', 'deleteItem']) {
    Hooks.on(hook, (item, ...rest) => check(item.parent, rest[rest.length-1]));
  }

  // Ao abrir a ficha pela primeira vez, guarda o que já estava acima do limite (não avisa de novo).
  Hooks.on('renderActorSheet', sheet => {
    const actor = sheet.actor;

    if(actor?.type === 'personnage' && !last.has(actor.id)) last.set(actor.id, new Set((npChecks(actor)?.over ?? []).map(c => `${c.group}:${c.label}`)));
  });
}
