import { check, finish } from "./preparo.mjs";
const { maxRange } = await import("../../module/helpers/area.mjs");

check([maxRange(1), maxRange(5), maxRange(10)], [30, 150, 300], 'alcance longo = graduação x 30 m');
check([maxRange(0), maxRange(undefined), maxRange(-2)], [0, 0, 0], 'sem graduação não há limite calculado');

finish('area-alcance');
