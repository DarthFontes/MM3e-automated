import { check, finish } from "./preparo.mjs";
const { rangeBand } = await import("../../module/helpers/alcance-regra.mjs");

check(rangeBand(4, 30), {mod:0, band:'curto'}, 'até graduação x 7,5 m: sem penalidade');
check(rangeBand(4, 31), {mod:-2, band:'medio'}, 'até graduação x 15 m: -2');
check(rangeBand(4, 60), {mod:-2, band:'medio'}, 'limite do alcance médio');
check(rangeBand(4, 61), {mod:-5, band:'longo'}, 'até graduação x 30 m: -5');
check(rangeBand(4, 120), {mod:-5, band:'longo'}, 'limite do alcance longo');
check(rangeBand(4, 121), {out:true, max:120}, 'além do alcance longo: fora de alcance');
check(rangeBand(0, 500), {mod:0, band:null}, 'sem graduação não limita');

finish('alcance');
