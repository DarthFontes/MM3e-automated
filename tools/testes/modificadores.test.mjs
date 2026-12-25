import { makeActor, check, finish } from "./preparo.mjs";
const { failDegrees, damageStates, dissipate } = await import("../../module/helpers/modificadores-extras.mjs");

check([failDegrees(20, 15), failDegrees(15, 15), failDegrees(14, 15), failDegrees(10, 15), failDegrees(9, 15)], [0, 0, 1, 1, 2], 'graus de falha de 5 em 5');
check([damageStates(1), damageStates(2), damageStates(3), damageStates(4), damageStates(9)], [[], ['dazed'], ['chanceling'], ['neutralized'], ['neutralized']], 'condições do dano por grau');

// Dissipação: cada uso tira 1 graduação e guarda a graduação cheia para recuperar
globalThis.ChatMessage = {create:async () => {}, getSpeaker:() => ({})};
const item = {name:'Rajada', system:{cout:{rang:5}, activate:true}, flags:{}, updates:[],
  getFlag(scope, key) { return this.flags[key]; },
  async update(data) { this.updates.push(data); for(const [k, v] of Object.entries(data)) { if(k === 'system.cout.rang') this.system.cout.rang = v; else if(k === 'system.activate') this.system.activate = v; else if(k.startsWith('flags.')) this.flags[k.split('.').at(-1)] = v; } },
};
const actor = makeActor({});
check(await dissipate(actor, item), 4, 'a graduação cai para 4');
check(item.flags.dissipacao.max, 5, 'a graduação cheia fica guardada');
check(await dissipate(actor, item), 3, 'cai de novo');
check(item.flags.dissipacao.max, 5, 'a graduação cheia não muda');
item.system.cout.rang = 1;
await dissipate(actor, item);
check([item.system.cout.rang, item.system.activate], [0, false], 'ao zerar, o efeito é desligado');

// Teleguiado pendente: só ataques errados, do mesmo atacante e recentes
const { pendingHoming } = await import('../../module/helpers/talents-combat.mjs');
globalThis.fromUuidSync = () => null;
const miss = (extra = {}) => ({timestamp:1000, flags:{'mm3e-automated':{ataque:{hit:false, actor:'Actor.a', atk:JSON.stringify({type:'combatdistance', links:{pwr:'p'}}), ...extra}}}});
check(pendingHoming([miss()], 'Actor.a', 2000).length, 0, 'sem o extra Teleguiado não há tentativa pendente');
check(pendingHoming([miss({hit:true})], 'Actor.a', 2000).length, 0, 'ataque que acertou não conta');
check(pendingHoming([miss({actor:'Actor.b'})], 'Actor.a', 2000).length, 0, 'ataque de outro personagem não conta');
check(pendingHoming([miss()], 'Actor.a', 1000+30*60*1000).length, 0, 'ataque antigo não conta');

finish('modificadores');
