/**
 * Faixas de alcance de um efeito à distância (Livro Básico): curto = graduação x 7,5 m sem
 * penalidade, médio = graduação x 15 m com -2, longo = graduação x 30 m com -5. Além disso,
 * fora de alcance. Usada pelos ataques (alcance.mjs) e pela Deflexão.
 */
export function rangeBand(rank, metres) {
  const r = Number(rank) || 0;

  if(r <= 0) return {mod:0, band:null};
  if(metres <= r*7.5+0.01) return {mod:0, band:'curto'};
  if(metres <= r*15+0.01) return {mod:-2, band:'medio'};
  if(metres <= r*30+0.01) return {mod:-5, band:'longo'};

  return {out:true, max:r*30};
}
