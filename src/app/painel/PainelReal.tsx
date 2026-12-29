"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Painel } from "@/componentes/Painel";
import type { Aba } from "@/lib/abas";
import type { DadosPainel } from "@/lib/tipos";
import * as acoes from "./acoes";

export function PainelReal({ dados, aba: inicial }: { dados: DadosPainel; aba: Aba }) {
  const [aba, setAba] = useState(inicial);
  const router = useRouter();
  // tarefa que chegou pelo telegram ou whatsapp aparece ao voltar para o app
  useEffect(() => {
    const f = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [router]);
  return <Painel dados={dados} acoes={acoes} aba={aba}
    aoMudarAba={(a) => { setAba(a); window.history.replaceState(null, "", `/painel?aba=${a}`); }}
    sair={<form action={acoes.sair}><button className="elo">sair</button></form>}
    exportar={<span className="exportar"><a href="/api/exportar?formato=csv" download>exportar csv</a><a href="/api/exportar?formato=json" download>json</a></span>} />;
}
