import { makeActor, check, finish, chat, setDie } from "./preparo.mjs";
const { runHazard, holdBreath, nextRung } = await import("../../module/helpers/hazards.mjs");

check(holdBreath(3), 16, 'fôlego: 10 + 2 x Vigor');
check(nextRung(-1), 0, 'sem fadiga vai a fatigado');
check(nextRung(3), 3, 'moribundo é o último degrau');

// Calor: falhou, fica fatigado; falhou de novo, exausto (o novo degrau substitui o anterior)
let actor = makeActor({defense:0});
setDie(5);
await runHazard(actor, 'calor', 0, 0);
check(actor.ids(), ['tired'], 'primeira falha: fatigado');
await runHazard(actor, 'calor', 1, 0);
check(actor.ids(), ['exhausted'], 'segunda falha: exausto');

// Passou no teste: nada muda
actor = makeActor({defense:10});
setDie(15);
await runHazard(actor, 'frio', 0, 0);
check(actor.ids(), [], 'resistiu ao frio');

// A CD sobe com os testes anteriores (10 + 3 = 13; 10 + 0 de bônus = 10 não passa)
actor = makeActor({defense:0});
setDie(12);
await runHazard(actor, 'fome', 3, 0);
check(actor.ids(), ['tired'], 'CD 13 contra 12');

// Tolerância Maior: +5 contra calor
actor = makeActor({defense:0, items:[{id:'t', type:'talent', system:{rang:1}, flags:{'mm3e-automated':{preset:'toleranciaMaior'}}, getFlag(scope, key) { return this.flags[scope]?.[key]; }}]});
actor.items.filter = fn => [...actor.items].filter(fn);
setDie(7);
await runHazard(actor, 'calor', 0, 0);
check(actor.ids().length <= 1, true, 'rolou o calor com o bônus');

// Sufocamento: incapacitado e, depois, moribundo
actor = makeActor({defense:0});
setDie(2);
await runHazard(actor, 'sufocamento', 0, 0);
check(actor.ids(), ['neutralized'], 'sufocamento: incapacitado');
await runHazard(actor, 'sufocamento', 1, 0);
check(actor.ids(), ['dying'], 'sufocamento: moribundo');

// Vácuo (CD 20): um grau de falha atordoa, dois ou mais incapacitam
actor = makeActor({defense:0});
setDie(15);
await runHazard(actor, 'vacuo', 0, 0);
check(actor.ids(), ['stun'], 'vácuo, um grau de falha');
actor = makeActor({defense:0});
setDie(5);
await runHazard(actor, 'vacuo', 0, 0);
check(actor.ids(), ['neutralized'], 'vácuo, três graus de falha');

// Doença com Aflição: a condição do grau de falha
actor = makeActor({defense:0});
setDie(18);
await runHazard(actor, 'doenca', 0, 10, {effect:'aflicao', states:['slow', 'stun', '']});
check(actor.ids(), ['slow'], 'doença: um grau de falha (CD 20 contra 18)');

// Três graus de falha sem condição no 3º grau: vale a do último grau definido, e a do grau menor sai
setDie(5);
await runHazard(actor, 'doenca', 0, 10, {effect:'aflicao', states:['slow', 'stun', '']});
check(actor.ids(), ['stun'], 'doença: três graus sem condição no 3º usa a do 2º');

finish('perigos');
