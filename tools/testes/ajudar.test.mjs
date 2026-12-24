import { makeActor, check, finish } from "./preparo.mjs";
const { aidBonus } = await import("../../module/helpers/rules.mjs");
const { attackBonus, defenseAidAgainst } = await import("../../module/helpers/advantages.mjs");

check([aidBonus(-3), aidBonus(-1), aidBonus(0), aidBonus(1), aidBonus(2), aidBonus(3), aidBonus(5)], [0, 0, 0, 2, 2, 5, 5], 'Ajudar: +2 com um ou dois graus, +5 com três ou mais, nunca penalidade');

// O bônus de ataque vale para um teste só
let actor = makeActor({flags:{ajuda:{kind:'ataque', bonus:5}}});
check(await attackBonus(actor), 5, 'primeiro ataque soma o bônus');
check(await attackBonus(actor), 0, 'o segundo ataque não soma mais');
check(actor.getFlag('x', 'ajuda'), undefined, 'o bônus é consumido');

// Ataque contra vários alvos: os testes feitos juntos dividem o bônus; depois ele acaba
actor = makeActor({flags:{ajuda:{kind:'ataque', bonus:2}}});
actor.id = 'ajudado';
const realNow = Date.now;
let clock = 1000000;
Date.now = () => clock;
check(await attackBonus(actor), 2, 'primeiro alvo soma o bônus');
check(await attackBonus(actor), 2, 'segundo alvo do mesmo ataque também soma');
clock += 5000;
check(await attackBonus(actor), 0, 'um ataque novo, depois, não soma mais');
Date.now = realNow;

// O bônus de defesa não é gasto por atacar
actor = makeActor({flags:{ajuda:{kind:'defesa', bonus:2}}});
check(await attackBonus(actor), 0, 'ajuda de defesa não soma no ataque');
check(actor.getFlag('x', 'ajuda')?.bonus, 2, 'ajuda de defesa continua');

// Ajuda de defesa ligada a um oponente: só vale contra o ataque dele
globalThis.canvas = {scene:{tokens:{get:id => id === 'foe' ? {actor:{uuid:'Actor.foe'}} : null}}};
const defended = makeActor({flags:{ajuda:{kind:'defesa', bonus:5, opponent:'foe'}}});
check(defenseAidAgainst(defended, {uuid:'Actor.foe'}), 5, 'contra o oponente escolhido soma');
check(defenseAidAgainst(defended, {uuid:'Actor.outro'}), 0, 'contra outro atacante não soma');
check(defenseAidAgainst(makeActor({flags:{ajuda:{kind:'defesa', bonus:5}}}), {uuid:'Actor.foe'}), 0, 'sem oponente a ficha já soma sozinha');

finish('ajudar');
