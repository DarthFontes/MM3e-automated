import { makeActor, check, finish } from "./preparo.mjs";
const { aidBonus } = await import("../../module/helpers/rules.mjs");
const { attackBonus } = await import("../../module/helpers/advantages.mjs");

check([aidBonus(-3), aidBonus(-1), aidBonus(0), aidBonus(1), aidBonus(2), aidBonus(3), aidBonus(5)], [0, 0, 0, 2, 2, 5, 5], 'Ajudar: +2 com um ou dois graus, +5 com três ou mais, nunca penalidade');

// O bônus de ataque vale para um teste só
let actor = makeActor({flags:{ajuda:{kind:'ataque', bonus:5}}});
check(await attackBonus(actor), 5, 'primeiro ataque soma o bônus');
check(await attackBonus(actor), 0, 'o segundo ataque não soma mais');
check(actor.getFlag('x', 'ajuda'), undefined, 'o bônus é consumido');

// O bônus de defesa não é gasto por atacar
actor = makeActor({flags:{ajuda:{kind:'defesa', bonus:2}}});
check(await attackBonus(actor), 0, 'ajuda de defesa não soma no ataque');
check(actor.getFlag('x', 'ajuda')?.bonus, 2, 'ajuda de defesa continua');

finish('ajudar');
