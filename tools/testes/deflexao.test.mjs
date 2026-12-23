import { makeActor, check, finish, chat, setDie, dialogAnswers } from "./preparo.mjs";

// A cena de mentira: o atacante e o alvo do ataque
globalThis.canvas = {scene:{tokens:{find:fn => [{id:'origem', actor:{uuid:'Actor.atacante'}}, {id:'alvo', actor:{uuid:'Actor.alvo'}}].find(fn)}}};

const { deflect, deflectOutcome, deflectRange, deflector, deflectedBy, chooseGuard, gapBetween, tokenMetres } = await import("../../module/helpers/talents-combat.mjs");

// Faixas de alcance da Deflexão (graduação 8: 60 m, 120 m e 240 m)
check(deflectRange(8, 60), {penalty:0, out:false}, 'curto');
check(deflectRange(8, 61), {penalty:-2, out:false}, 'médio');
check(deflectRange(8, 120), {penalty:-2, out:false}, 'limite do médio');
check(deflectRange(8, 121), {penalty:-5, out:false}, 'longo');
check(deflectRange(8, 241), {penalty:0, out:true}, 'fora de alcance');

// d20 de 10 ou menos conta 10 a mais; empate é do atacante
check(deflectOutcome(5, 8, 22), {total:23, success:true}, 'dado baixo ganha +10');
check(deflectOutcome(15, 8, 23), {total:23, success:false}, 'empate vai ao atacante');
check(deflectOutcome(15, 8, 22), {total:23, success:true}, 'passa por 1');
check(deflectOutcome(10, 0, 20), {total:20, success:false}, 'dado 10 sem bônus empata com 20');

// Poder Deflexão ligado, com ou sem Reflexão e Redirecionar
const power = extras => ({
  id:'d1', type:'pouvoir', name:'Deflexão',
  flags:{preset:'deflexao'},
  getFlag(scope, key) { return this.flags[key]; },
  system:{activate:true, cout:{rang:8}, extras:Object.fromEntries(extras.map((id, n) => [n+1, {mm3mod:id, data:{cout:{value:1}}}]))},
});
const attack = {total:20, actor:'Actor.atacante', target:'alvo', atk:'{}', str:'{}'};

check(deflector(makeActor({items:[power([])]})) !== null, true, 'acha a Deflexão ligada');
const off = power([]);
off.system.activate = false;
check(deflector(makeActor({items:[off]})), null, 'Deflexão desligada não conta');

// Deflexão que dá certo, sem Reflexão: só a mensagem do resultado
chat.length = 0;
setDie(10);
await deflect(attack, makeActor(), power([]), {distance:10});
check(chat.length, 1, 'sem Reflexão: uma mensagem');

// Com Reflexão e Redirecionar: a segunda mensagem oferece o ataque de volta
chat.length = 0;
await deflect(attack, makeActor(), power(['refletir', 'redirecionar']), {distance:10});
check(chat.length, 2, 'com Reflexão: duas mensagens');
const offer = chat.at(-1).flags['mm3e-automated'].refletir;
check([offer.from, offer.redirect], [{token:'origem'}, true], 'oferta guarda o atacante e o Redirecionar');

// Falhou: sem oferta, mesmo com Reflexão
chat.length = 0;
setDie(1);
await deflect({...attack, total:40}, makeActor(), power(['refletir']), {distance:10});
check(chat.length, 1, 'deflexão falhou: sem oferta de reflexão');

// A penalidade de distância entra na rolagem (graduação 8, 100 m = médio, -2)
chat.length = 0;
setDie(10);
await deflect({...attack, total:19}, makeActor(), power([]), {distance:100});
check(chat.at(-1).content.includes('<b>26</b>'), true, 'd20 10 + 8 - 2 + 10 = 26');

// Fora de alcance: nada é rolado
chat.length = 0;
await deflect(attack, makeActor(), power([]), {distance:500});
check(chat.length, 0, 'fora de alcance não rola');

// A deflexão que deu certo marca a mensagem do ataque; a que falhou não marca
chat.length = 0;
setDie(10);
await deflect(attack, makeActor(), power([]), {distance:10, messageId:'msg1'});
check(chat.at(-1).flags['mm3e-automated'].defletido, 'msg1', 'sucesso marca a mensagem do ataque');
chat.length = 0;
setDie(1);
await deflect({...attack, total:40}, makeActor(), power([]), {distance:10, messageId:'msg1'});
check(chat.at(-1).flags, undefined, 'falha não marca nada');

// Quem lê o chat descobre se o ataque foi defletido
const messages = [{id:'a', flags:{}}, {id:'b', flags:{'mm3e-automated':{defletido:'a'}}}];
check([deflectedBy(messages, 'a'), deflectedBy(messages, 'b')], [true, false], 'ataque defletido é reconhecido');

// Escolha de quem defende: nenhum, um só (direto) ou vários (o jogador escolhe)
const tokens = [{id:'t1', name:'Ana', actor:{}}, {id:'t2', name:'Bia', actor:{}}];
check(await chooseGuard([], 't1'), null, 'ninguém com Deflexão');
check((await chooseGuard([tokens[0]], 't2')).id, 't1', 'um só defende sem perguntar');
dialogAnswers.push('t2');
check((await chooseGuard(tokens, 't1')).id, 't2', 'com vários, vale a escolha');
dialogAnswers.push(undefined);
check(await chooseGuard(tokens, 't1'), null, 'cancelar não defende');

// Distância entre tokens (grade de 100 px; 1 casa = 1,5 m, ou seja, 66,67 px por metro)
const perMetre = 100/1.5;
const at = (x, y, w = 1, h = 1) => ({x, y, width:w, height:h});
check(gapBetween(at(0, 0), at(0, 0), 100), 0, 'mesmo lugar');
check(gapBetween(at(0, 0), at(100, 0), 100), 0, 'tokens encostados');
check(gapBetween(at(0, 0), at(400, 0), 100), 300, 'três casas de vão na horizontal');
check(gapBetween(at(0, 0), at(0, 400), 100), 300, 'três casas de vão na vertical');
check(gapBetween(at(0, 0), at(400, 200), 100), 300, 'na diagonal vale o maior vão');
check(gapBetween(at(0, 0, 2, 2), at(500, 0), 100), 300, 'token grande: conta a borda');
check(Math.round(tokenMetres(at(0, 0), at(400, 0), 100, perMetre)*10)/10, 4.5, 'três casas são 4,5 m');
check(tokenMetres(null, at(0, 0), 100, perMetre), 0, 'sem token, distância zero');

finish('deflexao');
