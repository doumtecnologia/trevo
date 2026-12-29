import type { Preco, RotaComIA, Uso } from "./tipos";

/** dia no fuso de são paulo, AAAA-MM-DD */
export const diaLocal = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export function precoVigente(precos: Preco[], modelo: string, em: Date): Preco {
  const dia = diaLocal(em);
  const p = precos
    .filter((x) => x.modelo_id === modelo && x.vigente_desde <= dia)
    .sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde))[0];
  if (!p) throw new Error(`sem preço vigente para ${modelo}`);
  return p;
}

/**
 * espelho de public.calcular_custo, usado só para mostrar previsão na tela e na demo.
 * quem vale é o banco; testes/banco.test.ts garante que os dois dão o mesmo número.
 */
export function custoUsd(p: Preco, u: Uso): number {
  if (u.cache > u.entrada) throw new Error("tokens de cache não podem passar dos de entrada");
  const v = ((u.entrada - u.cache) * p.entrada_milhao + u.cache * p.cache_milhao + u.saida * p.saida_milhao) / 1e6
    + u.imagens * p.por_imagem + u.buscas * p.por_busca;
  return Math.round(v * 1e6 + 1e-6) / 1e6;
}

/** teto de saída por rota: é ele que torna a reserva um pior caso de verdade */
export const SAIDA_MAXIMA: Record<RotaComIA, number> = {
  documento: 16000, pesquisa: 4000, imagem: 2000, social: 4000, agenda: 3000,
};
const BUSCAS_RESERVADAS = 5;

/** pior caso razoável: 1 token a cada 2,5 caracteres, mais as instruções */
export function estimar(rota: RotaComIA, pedido: string): Uso {
  return {
    entrada: Math.ceil(pedido.length / 2.5) + 700,
    cache: 0,
    saida: SAIDA_MAXIMA[rota],
    imagens: rota === "imagem" ? 1 : 0,
    buscas: rota === "pesquisa" ? BUSCAS_RESERVADAS : 0,
  };
}
