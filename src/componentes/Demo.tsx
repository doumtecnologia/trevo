"use client";

import { useState } from "react";
import type { Aba } from "@/lib/abas";
import { custoUsd, precoVigente } from "@/lib/custo";
import { dadosDemo } from "@/lib/dados-demo";
import { paraCsv } from "@/lib/exportar";
import { classificar } from "@/lib/rotas";
import type { Consumo, DadosPainel, Proposta, RotaComIA, Tarefa } from "@/lib/tipos";
import { Painel, type Acoes } from "./Painel";

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const FICTICIA: Record<RotaComIA, string> = {
  documento: "Documento de exemplo\n\nAqui entraria o texto do modelo forte, completo e pronto para revisar. Na demo, nenhuma IA é chamada.",
  pesquisa: "Resposta de exemplo. No uso real, vem um resumo curto com os links das fontes consultadas.",
  imagem: "Imagem de exemplo. No uso real, ela aparece aqui e fica guardada no seu armazenamento privado.",
  social: "este é um post de exemplo.\n\nna versão de verdade, o texto vem do modelo escolhido e só sai daqui com a sua aprovação.",
  agenda: "Compromisso pronto para conferir.",
};
const USO: Record<RotaComIA, [number, number, number, number]> = { documento: [700, 1800, 0, 0], pesquisa: [300, 280, 0, 2], imagem: [40, 0, 1, 0], social: [180, 420, 0, 0], agenda: [240, 180, 0, 0] };

/** semArquivo: onde a página não pode baixar nada, como em uma prévia incorporada */
export function Demo({ inicio, semArquivo }: { inicio?: React.ReactNode; semArquivo?: boolean }) {
  const [d, setD] = useState<DadosPainel>(() => dadosDemo());
  const [aba, setAba] = useState<Aba>("rotear");
  const mudar = (f: (x: DadosPainel) => DadosPainel) => { setD(f); return null; };

  const acoes: Acoes = {
    async criar(pedido, forcada) {
      const agora = new Date();
      const c = classificar(pedido, { agora, gastoUsd: d.gasto_usd, tetoUsd: d.teto_usd });
      const rota = forcada ?? c.rota;
      const id = crypto.randomUUID();
      const t: Tarefa = { id, origem: "painel", pedido: forcada ? pedido.trim() : c.pedido, rota, motivo_rota: forcada ? "você escolheu" : c.motivo, estado: "concluida",
        resposta: c.local ?? null, extras: {}, erro: null, criado_em: agora.toISOString(), consumos: [], aprovacao: null };
      if (rota === "local") return mudar((x) => ({ ...x, tarefas: [t, ...x.tarefas] }));
      await espera(900);
      const modelo_id = d.filas[rota][0]!;
      const [entrada, saida, imagens, buscas] = USO[rota];
      const custo_usd = custoUsd(precoVigente(d.precos, modelo_id, agora), { entrada, cache: 0, saida, imagens, buscas });
      if (d.gasto_usd + custo_usd > d.teto_usd)
        return mudar((x) => ({ ...x, tarefas: [{ ...t, estado: "bloqueada", erro: "o teto do mês não comporta esta tarefa" }, ...x.tarefas] }));
      const consumo: Consumo = { id: id + "c", tarefa_id: id, provedor_id: d.modelos.find((m) => m.id === modelo_id)!.provedor_id, modelo_id, estado: "confirmado",
        tokens_entrada: entrada, tokens_cache: 0, tokens_saida: saida, imagens, buscas, custo_usd, latencia_ms: 900, erro: null, criado_em: t.criado_em };
      const amanha = new Date(agora.getTime() + 864e5).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
      const proposta: Proposta | null = rota === "social" ? { texto: FICTICIA.social }
        : rota === "agenda" ? { titulo: t.pedido.slice(0, 80), inicio: `${amanha}T10:00:00-03:00`, fim: `${amanha}T11:00:00-03:00`, local: "", descricao: "" } : null;
      const pronta: Tarefa = { ...t, resposta: FICTICIA[rota], consumos: [consumo], estado: proposta ? "aguardando_aprovacao" : "concluida",
        aprovacao: proposta && { id: id + "a", tarefa_id: id, acao: rota === "social" ? "publicar" : "agendar", proposta, conteudo: null, estado: "pendente", decidida_em: null, referencia: null, erro: null, criado_em: t.criado_em } };
      return mudar((x) => ({ ...x, tarefas: [pronta, ...x.tarefas], consumo_mes: [...x.consumo_mes, consumo], gasto_usd: x.gasto_usd + custo_usd }));
    },
    async decidir(id, aprovar, conteudo) {
      await espera(400);
      return mudar((x) => ({ ...x, tarefas: x.tarefas.map((t) => t.aprovacao?.id !== id ? t : { ...t, estado: aprovar ? "concluida" : "recusada",
        aprovacao: { ...t.aprovacao, estado: aprovar ? "executada" : "recusada", conteudo, decidida_em: new Date().toISOString(), referencia: aprovar ? "simulado na demo" : null } }) }));
    },
    guardarChave: async () => "na demo as chaves são de mentira. não cole uma chave real aqui.",
    removerChave: async (p) => mudar((x) => ({ ...x, chaves: x.chaves.filter((c) => c.provedor_id !== p) })),
    definirLimites: async (teto_usd, cambio_brl) => mudar((x) => ({ ...x, teto_usd, cambio_brl })),
    definirFila: async (rota, modelos) => mudar((x) => ({ ...x, filas: { ...x.filas, [rota]: modelos } })),
  };

  const baixar = () => {
    const url = URL.createObjectURL(new Blob([paraCsv(d.tarefas)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "trevo-demo.csv" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <Painel dados={d} acoes={acoes} aba={aba} aoMudarAba={setAba}
    aviso={<p className="faixa">demonstração com dados fictícios. nada é enviado. {inicio}</p>}
    exportar={!semArquivo && <button type="button" className="secundario" onClick={baixar}>exportar csv</button>} />;
}
