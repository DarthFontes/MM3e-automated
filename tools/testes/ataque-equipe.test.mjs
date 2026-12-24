import { check, finish } from "./preparo.mjs";
const { commonSave, combine, teamAttackBonus } = await import("../../module/helpers/equipe-ataque.mjs");

check([teamAttackBonus(0), teamAttackBonus(1), teamAttackBonus(2), teamAttackBonus(3), teamAttackBonus(6)], [0, 2, 2, 5, 5], 'bônus: +2 com 1 ou 2 graus, +5 com 3 ou mais');

// Salvamento comum
const dano = vs => ({typeAtk:'dmg', saveType:'robustesse', vs:vs});
const afl = vs => ({typeAtk:'affliction', saveType:'volonte', vs:vs});
check(commonSave([{btn:[dano(20)]}, {btn:[dano(22)]}]), {typeAtk:'dmg', saveType:'robustesse'}, 'dano contra Resistência é comum');
check(commonSave([{btn:[dano(20), afl(18)]}, {btn:[afl(19)]}]), {typeAtk:'affliction', saveType:'volonte'}, 'só a aflição é comum');
check(commonSave([{btn:[dano(20)]}, {btn:[{typeAtk:'dmg', saveType:'volonte', vs:20}]}]), null, 'dano resistido por defesas diferentes não combina');
check(commonSave([{btn:[dano(20)]}, {btn:[afl(18)]}]), null, 'efeitos diferentes não combinam');
check(commonSave([{btn:[dano(20), afl(18)]}, {btn:[dano(21), afl(19)]}]), {typeAtk:'dmg', saveType:'robustesse'}, 'com dano e aflição em comum, o dano vem primeiro');

// Combinação: a maior graduação é a principal; os graus dos outros dão o bônus
check(combine([{vs:20, degrees:1}]), {error:'EquipeMinimo'}, 'um ataque só não combina');
check(combine([{vs:20, degrees:1}, {vs:26, degrees:1}]), {error:'EquipeAlcance'}, 'mais de 5 de diferença');
check(combine([{vs:20, degrees:1}, {vs:25, degrees:1}]), {primary:1, degrees:1, bonus:2, vs:27}, 'diferença de 5 vale; um grau dos outros: +2');
check(combine([{vs:20, degrees:2}, {vs:20, degrees:1}, {vs:19, degrees:1}]), {primary:0, degrees:2, bonus:2, vs:22}, 'empate: o primeiro é o principal; graus dos outros somam');
check(combine([{vs:20, degrees:3}, {vs:22, degrees:1}]), {primary:1, degrees:3, bonus:5, vs:27}, 'os graus do ataque principal não entram na soma');
check(combine([{vs:20, degrees:0}, {vs:21, degrees:undefined}, {vs:21, degrees:0}]), {primary:1, degrees:2, bonus:2, vs:23}, 'um acerto sem grau registrado vale um grau');

finish('ataque-equipe');
