import { makeActor, check, finish } from "./preparo.mjs";
const { bonuses, favoriteEnemyMatches } = await import("../../module/helpers/skills.mjs");

const talent = (preset, name, rang = 1) => ({type:'talent', name:name, getFlag:() => preset, system:{rang:rang}});
globalThis.game.user = {targets:{first:() => ({actor:{name:'Robô Gigante'}})}};
globalThis.game.i18n.localize = key => key === 'MM3.VANTAGE.inimigoFavorito.Nom' ? 'Inimigo Favorito' : key;

// Atraente: marcado nos usos de enganar, seduzir e mudar atitude; fora deles, não
let actor = makeActor({items:[talent('atraente', 'Atraente')]});
let list = bonuses(actor, 'persuasion');
check(list.map(b => b.id).filter(Boolean), ['atraente'], 'persuasão oferece Atraente');
check(list[0].auto({id:'Attitude'}), true, 'Atraente em Atitude');
check(list[0].auto({id:'Negocier'}), true, 'Atraente em Negociar');
check(list[0].auto(null), false, 'Atraente na rolagem normal não vem marcado');
check(bonuses(actor, 'duperie')[0].auto({id:'Deguisement'}), false, 'Atraente em Disfarce não vem marcado');
check(bonuses(actor, 'duperie')[0].auto({id:'Mentir'}), true, 'Atraente em Mentir');
check(bonuses(actor, 'athletisme').length, 0, 'Atraente não aparece em Atletismo');

// Atraente com 2 graduações: +5
actor = makeActor({items:[talent('atraente', 'Atraente', 2)]});
check(bonuses(actor, 'persuasion')[0].value, 5, 'Atraente 2: +5');

// Memória Eidética em Especialidade: só nas perguntas
actor = makeActor({items:[talent('memoriaEidetica', 'Memória Eidética')]});
list = bonuses(actor, 'expertise');
check([list[0].auto({id:'Question'}), list[0].auto({id:'Travail'})], [true, false], 'Memória Eidética em perguntas');

// Tolerância Maior em Atletismo: correr e nadar
actor = makeActor({items:[talent('toleranciaMaior', 'Tolerância Maior')]});
list = bonuses(actor, 'athletisme');
check([list[0].auto({id:'Courir'}), list[0].auto({id:'Nager'}), list[0].auto({id:'Sauter'})], [true, true, false], 'Tolerância em correr e nadar');

// Inimigo Favorito: confere o nome da vantagem com o alvo
actor = makeActor({items:[talent('inimigoFavorito', 'Inimigo Favorito (Robôs)')]});
check(favoriteEnemyMatches(actor, {name:'Robô Gigante'}), true, 'robôs contra Robô Gigante');
check(favoriteEnemyMatches(actor, {name:'Soldado'}), false, 'robôs contra Soldado');
check(favoriteEnemyMatches(actor, null), false, 'sem alvo');
check(favoriteEnemyMatches(makeActor({items:[talent('inimigoFavorito', 'Inimigo Favorito')]}), {name:'Inimigo Qualquer'}), false, 'vantagem sem nome do inimigo não casa');
check(bonuses(actor, 'intimidation')[0].auto(null), true, 'Inimigo Favorito marcado contra o alvo certo');

// Trabalho em Equipe e Ambiente Favorito não vêm marcados
actor = makeActor({items:[talent('trabalhoEquipe', 'Trabalho em Equipe'), talent('ambienteFavorito', 'Ambiente Favorito')]});
list = bonuses(actor, 'perception');
check(list.map(b => b.id), ['trabalhoEquipe'], 'Ambiente Favorito não é bônus de perícia');
check(list.map(b => b.auto), [null], 'sem automação sem contexto claro');

finish('bonus-pericia');
