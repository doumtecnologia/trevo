import type { NextRequest } from "next/server";
import { paraCsv } from "@/lib/exportar";
import { lerTudo } from "@/lib/leitura";
import { pessoaLogada } from "@/lib/supabase";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const p = await pessoaLogada();
  if (!p) return Response.json({ erro: "entre na sua conta" }, { status: 401 });
  const json = req.nextUrl.searchParams.get("formato") === "json";
  const tarefas = await lerTudo(p.sb);
  const dia = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return new Response(json ? JSON.stringify(tarefas, null, 2) : paraCsv(tarefas), { headers: {
    "content-type": json ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="trevo-${dia}.${json ? "json" : "csv"}"`,
    "cache-control": "private, no-store",
  } });
}
