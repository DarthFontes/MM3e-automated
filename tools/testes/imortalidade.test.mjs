import { check, finish } from "./preparo.mjs";
const { timeSeconds, returnSeconds, remaining, durationText } = await import("../../module/helpers/imortalidade.mjs");

check(timeSeconds(19), 2592000, 'graduação de tempo 19 é um mês');
check(timeSeconds(0), 6, 'graduação de tempo 0 é 6 segundos');
check(timeSeconds(8), 1800, 'graduação de tempo 8 é 30 minutos (exemplo do livro: Imortalidade 11)');
check(returnSeconds(11), 1800, 'Imortalidade 11 volta em 30 minutos');
check(returnSeconds(20) <= 6, true, 'com 20 graduações volta em menos de uma rodada');
check(remaining(11, 0, 600), 1200, 'faltam 20 minutos depois de 10');
check(remaining(11, 0, 5000), 0, 'passado o tempo, não falta nada');
check(durationText(90), '2 min', 'duração em minutos');
check(durationText(7200), '2 h', 'duração em horas');

finish('imortalidade');
