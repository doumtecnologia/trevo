import "server-only";
import { ambiente } from "./ambiente";
import type { Aprovacao } from "./tipos";

const postar = (url: string, corpo: unknown, ms: number) => fetch(url, {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${ambiente.tokenSaida()}` },
  body: JSON.stringify(corpo),
  signal: AbortSignal.timeout(ms),
  redirect: "error",
});

export type Desfecho = { estado: "executada" | "falhou" | "incerta"; referencia?: string; erro?: string };

/** na dúvida, "incerta": repetir sozinho poderia publicar duas vezes */
export async function executarAcao(a: Aprovacao): Promise<Desfecho> {
  const url = ambiente.webhookAcao();
  if (!url) return { estado: "falhou", erro: "o n8n ainda não está configurado" };
  try {
    const r = await postar(url, { id: a.id, acao: a.acao, conteudo: a.conteudo }, 60_000);
    if ([401, 403, 404].includes(r.status)) return { estado: "falhou", erro: `o n8n recusou a chamada (${r.status})` };
    const j = await r.json().catch(() => null);
    if (r.ok && j?.ok === true) return { estado: "executada", referencia: String(j.referencia ?? "") };
    if (r.ok && j?.ok === false) return { estado: "falhou", erro: String(j.erro ?? "o destino recusou") };
    return { estado: "incerta", erro: "o n8n não confirmou; confira no destino" };
  } catch {
    return { estado: "incerta", erro: "o n8n não respondeu; confira no destino" };
  }
}

const TEXTO = {
  oitenta: "trevo_: você passou de 80% do teto deste mês.",
  teto: "trevo_: teto do mês atingido. novas tarefas que não cabem no saldo ficam bloqueadas.",
  aprovacao: "trevo_: tem uma ação esperando a sua aprovação.",
};

/** aviso que falha não derruba a tarefa: o painel mostra a mesma informação */
export async function avisar(tipo: keyof typeof TEXTO) {
  const url = ambiente.webhookAviso();
  if (!url) return;
  const aba = tipo === "aprovacao" ? "aprovar" : "consumo";
  try { await postar(url, { tipo, texto: TEXTO[tipo], link: `${ambiente.site()}/painel?aba=${aba}` }, 8_000); }
  catch { console.error("trevo: aviso não entregue", { tipo }); }
}
