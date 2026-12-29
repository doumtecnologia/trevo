import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ambiente } from "@/lib/ambiente";
import { processar } from "@/lib/maestro";
import { NOME_ROTA } from "@/lib/rotas";
import { portaSupabase } from "@/lib/porta-supabase";
import { clienteServidor } from "@/lib/supabase";
import type { Origem } from "@/lib/tipos";

export const maxDuration = 300;

const resumo = (s: string) => createHash("sha256").update(s).digest();
const ORIGENS: Origem[] = ["telegram", "whatsapp", "agenda"];

/** porta de entrada do n8n. aprovar por aqui não existe: isso é só no painel, com login. */
export async function POST(req: Request) {
  if (!timingSafeEqual(resumo(req.headers.get("authorization") ?? ""), resumo(`Bearer ${ambiente.tokenEntrada()}`)))
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });

  const j = await req.json().catch(() => null);
  const pedido = typeof j?.pedido === "string" ? j.pedido.trim() : "";
  const idExterno = j?.id_externo == null ? "" : String(j.id_externo);
  if (!pedido || pedido.length > 60000 || !ORIGENS.includes(j.origem) || !idExterno || idExterno.length > 200)
    return NextResponse.json({ erro: "envie pedido, origem (telegram, whatsapp ou agenda) e id_externo" }, { status: 400 });

  const r = await processar({ pedido, origem: j.origem, idExterno }, portaSupabase(clienteServidor(), ambiente.dono()));
  const link = `${ambiente.site()}/painel?aba=${r.estado === "aguardando_aprovacao" ? "aprovar" : "historico"}`;
  const texto = {
    concluida: r.rota === "imagem" ? `imagem pronta: ${link}` : r.resposta,
    aguardando_aprovacao: `${r.resposta}\n\nconfira e aprove: ${link}`,
    executando: "essa tarefa ainda está em execução.",
    bloqueada: "o teto do mês não comporta esta tarefa.",
    recusada: "essa tarefa foi recusada.",
    erro: `não deu certo: ${r.erro}`,
  }[r.estado];
  return NextResponse.json({ id: r.id, estado: r.estado, rota: NOME_ROTA[r.rota], texto, link });
}
