import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ABAS_VALIDAS } from "@/lib/abas";
import { lerPainel } from "@/lib/leitura";
import { pessoaLogada } from "@/lib/supabase";
import { PainelReal } from "./PainelReal";

export const metadata: Metadata = { title: "painel" };
export const maxDuration = 300; // vale também para as ações desta página

export default async function PaginaPainel({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const p = await pessoaLogada();
  if (!p) redirect("/entrar");
  const { aba } = await searchParams;
  return <PainelReal dados={await lerPainel(p.sb)} aba={ABAS_VALIDAS.find((a) => a === aba) ?? "rotear"} />;
}
