/**
 * Ambiente falso do Foundry para os testes fora dele: globais simples, um personagem de
 * mentira (efeitos, itens, flags) e um registro das mensagens de chat criadas.
 */
const fake = () => new Proxy(function() {}, {
  get:(t, k) => k === Symbol.toPrimitive ? () => '' : (k === Symbol.iterator ? function*() {} : (k === 'then' ? undefined : fake())),
  apply:() => fake(),
  construct:() => fake(),
});

for(const n of ['canvas', 'Actor', 'Item', 'FormApplication', 'ActorSheet', 'ItemSheet', 'Application', 'Combat', 'Token', 'TokenDocument', 'ActiveEffect',
  'DataModel', 'fromUuid', 'renderTemplate', 'loadTemplates', 'CONST', 'TextEditor', 'jQuery', 'Handlebars', 'document']) globalThis[n] ??= fake();

globalThis.$ = fake();
globalThis.localStorage = {getItem:() => null, setItem() {}};
globalThis.window = globalThis;

export const chat = [];
export const dialogAnswers = [];

globalThis.game = {
  version:'13.0.0',
  i18n:{localize:key => key, format:key => key},
  settings:{get:key => key === 'typeroll' ? '1D20' : false},
};
globalThis.CONFIG = {
  statusEffects:['tired', 'exhausted', 'neutralized', 'dying', 'stun', 'dazed', 'slow', 'prone', 'vulnerability'].map(id => ({id:id, name:id, label:id})),
  sounds:{dice:''},
  MM3:{LIST:{Competences:['athletisme', 'new', 'perception']}, competences:{athletisme:'Atletismo', perception:'Percepção'}, defenses:{}, caracteristiques:{}},
};
globalThis.foundry = {utils:{escapeHTML:t => String(t), deepClone:o => JSON.parse(JSON.stringify(o ?? null))}};
globalThis.Hooks = {on() {}, once() {}};
globalThis.ui = {notifications:{warn() {}, info() {}}};
globalThis.ChatMessage = {create:async data => { chat.push(data); return data; }, getSpeaker:() => ({})};

// Dialog.prompt devolve a próxima resposta combinada no teste
globalThis.Dialog = class { static async prompt() { return dialogAnswers.shift(); } };

// d20 fixo: o teste decide o resultado (o último número da fórmula é o bônus)
export let die = 10;
export const setDie = n => { die = n; };
globalThis.Roll = class {
  constructor(formula) { this.formula = formula; }
  async evaluate() { this.total = die+(Number(String(this.formula).split('+').pop()) || 0); return this; }
};

// Personagem de mentira
export function makeActor({flags = {}, items = [], defense = 0, immunities = []} = {}) {
  const store = {...flags};
  const effects = [];
  const list = items.map(i => ({
    ...i,
    update:async data => { for(const [k, v] of Object.entries(data)) foundry.utils.setProperty?.(i, k, v); i.updates = [...(i.updates ?? []), data]; },
  }));

  const actor = {
    name:'Herói',
    uuid:'Actor.herói',
    system:{defense:{vigueur:{total:defense}}, caracteristique:{endurance:{total:3}}},
    effects,
    items:Object.assign(list, {get:id => list.find(i => i.id === id)}),
    getFlag:(scope, key) => store[key],
    setFlag:async (scope, key, value) => { store[key] = value; },
    unsetFlag:async (scope, key) => { delete store[key]; },
    createEmbeddedDocuments:async (type, data) => {
      for(const d of data) {
        const effect = {statuses:new Set(d.statuses ?? []), delete:async () => { effects.splice(effects.indexOf(effect), 1); }};
        effects.push(effect);
      }
    },
    ids:() => effects.flatMap(e => [...e.statuses]),
  };

  actor.flags = store;

  return actor;
}

let failures = 0;
export const check = (actual, expected, label) => {
  if(JSON.stringify(actual) !== JSON.stringify(expected)) {
    failures++;
    console.log(`FALHA ${label}: veio ${JSON.stringify(actual)}, esperava ${JSON.stringify(expected)}`);
  }
};
export const finish = name => { console.log(`${failures} falhas (${name})`); process.exit(failures ? 1 : 0); };
