import { makeActor, check, finish } from "./preparo.mjs";
const { favoriteBonus } = await import("../../module/helpers/advantages.mjs");

check(favoriteBonus(makeActor(), 'ataque'), 0, 'sem escolha não soma');
check(favoriteBonus(makeActor({flags:{ambienteFavorito:'ataque'}}), 'ataque'), 2, 'escolheu ataque: +2 no ataque');
check(favoriteBonus(makeActor({flags:{ambienteFavorito:'ataque'}}), 'defesa'), 0, 'escolheu ataque: nada na defesa');
check(favoriteBonus(makeActor({flags:{ambienteFavorito:'defesa'}}), 'defesa'), 2, 'escolheu defesa: +2 na defesa');
check(favoriteBonus(makeActor({flags:{ambienteFavorito:'defesa'}}), 'ataque'), 0, 'escolheu defesa: nada no ataque');
check(favoriteBonus(null, 'ataque'), 0, 'sem personagem');

finish('ambiente-favorito');
