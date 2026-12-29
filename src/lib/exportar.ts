import type { Tarefa } from "./tipos";

/** aspas sempre, e um apóstrofo no que o excel leria como fórmula */
const celula = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export const COLUNAS = [
  "tarefa_id", "criado_em", "origem", "rota", "motivo_rota", "estado", "pedido",
  "aprovacao", "decidida_em", "consumo_id", "provedor", "modelo", "estado_consumo",
  "tokens_entrada", "tokens_cache", "tokens_saida", "imagens", "buscas", "custo_usd", "latencia_ms",
] as const;

/** uma linha por tentativa de consumo; tarefa sem consumo ocupa uma linha */
export function paraCsv(tarefas: Tarefa[]): string {
  const linhas = tarefas.flatMap((t) => (t.consumos.length ? t.consumos : [null]).map((c) => [
    t.id, t.criado_em, t.origem, t.rota, t.motivo_rota, t.estado, t.pedido,
    t.aprovacao?.estado, t.aprovacao?.decidida_em, c?.id, c?.provedor_id, c?.modelo_id, c?.estado,
    c?.tokens_entrada, c?.tokens_cache, c?.tokens_saida, c?.imagens, c?.buscas, c?.custo_usd, c?.latencia_ms,
  ].map(celula).join(",")));
  return "\uFEFF" + [COLUNAS.map(celula).join(","), ...linhas].join("\r\n") + "\r\n";
}
