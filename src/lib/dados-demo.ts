import type { Consumo, DadosPainel, Tarefa } from "./tipos";

/** tudo aqui é inventado. nenhuma chamada sai do navegador na demo. */
export function dadosDemo(agora = new Date()): DadosPainel {
  const ha = (min: number) => new Date(agora.getTime() - min * 60e3).toISOString();
  let n = 0;
  const c = (modelo_id: string, min: number, custo_usd: number, x: Partial<Consumo> = {}): Consumo => ({
    id: `c${++n}`, tarefa_id: "", provedor_id: modelo_id.split("-")[0]!, modelo_id, estado: "confirmado", tokens_entrada: 900, tokens_cache: 0,
    tokens_saida: 600, imagens: 0, buscas: 0, custo_usd, latencia_ms: 4200, erro: null, criado_em: ha(min), ...x });
  const t = (id: string, min: number, x: Partial<Tarefa> & Pick<Tarefa, "pedido" | "rota" | "motivo_rota">): Tarefa => ({
    id, origem: "painel", estado: "concluida", resposta: null, extras: {}, erro: null, criado_em: ha(min), consumos: [], aprovacao: null, ...x });
  const dia = new Date(agora.getTime() + 2 * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

  const tarefas: Tarefa[] = [
    t("t1", 6, { pedido: "post sobre a importância de testar o backup", rota: "social", motivo_rota: "é texto para rede social", estado: "aguardando_aprovacao",
      resposta: "x", consumos: [c("muse-spark-1.3", 6, 0.002565, { tokens_entrada: 180, tokens_saida: 550, latencia_ms: 3100 })],
      aprovacao: { id: "a1", tarefa_id: "t1", acao: "publicar", estado: "pendente", conteudo: null, decidida_em: null, referencia: null, erro: null, criado_em: ha(6),
        proposta: { texto: "backup que nunca foi restaurado é só uma esperança.\n\nescolha um arquivo hoje, restaure em outra máquina e anote quanto tempo levou. se não deu certo, melhor descobrir agora." } } }),
    t("t2", 48, { pedido: "marca uma visita na Cooperativa Exemplo às 9h", rota: "agenda", motivo_rota: "pede um compromisso", origem: "telegram", estado: "aguardando_aprovacao",
      resposta: "Compromisso pronto para conferir.", consumos: [c("muse-spark-1.3", 48, 0.001163, { tokens_entrada: 250, tokens_saida: 200, latencia_ms: 1900 })],
      aprovacao: { id: "a2", tarefa_id: "t2", acao: "agendar", estado: "pendente", conteudo: null, decidida_em: null, referencia: null, erro: null, criado_em: ha(48),
        proposta: { titulo: "visita na Cooperativa Exemplo", inicio: `${dia}T09:00:00-03:00`, fim: `${dia}T10:00:00-03:00`, local: "", descricao: "" } } }),
    t("t3", 95, { pedido: "proposta de suporte para uma cooperativa de 30 pessoas", rota: "documento", motivo_rota: "é trabalho profissional",
      resposta: "Proposta de suporte — Cooperativa Exemplo\n\n1. Situação\nTrinta pessoas dependem de um servidor sem monitoramento e de um backup que nunca foi testado.\n\n2. O que entra\nMonitoramento, backup com teste mensal de restauração e chamados com prazo.\n\n3. Investimento\n[valor mensal a definir]",
      consumos: [
        c("claude-opus-5-6", 95, 0, { estado: "liberado", erro: "o provedor respondeu 529", latencia_ms: 800, tokens_entrada: 0, tokens_saida: 0 }),
        c("claude-sonnet-5-6", 95, 0.02392, { tokens_entrada: 760, tokens_saida: 2240, latencia_ms: 21400 })] }),
    t("t4", 180, { pedido: "15% de 1.250,00", rota: "local", motivo_rota: "é rotineiro, custo zero", resposta: "187,5" }),
    t("t5", 1500, { pedido: "o que muda entre restic e borg?", rota: "pesquisa", motivo_rota: "é uma consulta", origem: "whatsapp",
      resposta: "Os dois fazem backup criptografado e sem repetir dados. O restic grava direto em vários tipos de armazenamento na nuvem; o borg costuma pedir um servidor com ssh do outro lado.",
      extras: { fontes: [{ titulo: "restic.net", url: "https://restic.net" }, { titulo: "borgbackup.org", url: "https://www.borgbackup.org" }] },
      consumos: [c("gemini-3.8-flash", 1500, 0.029475, { tokens_entrada: 300, tokens_saida: 333, buscas: 2, latencia_ms: 2600 })] }),
  ];
  for (const x of tarefas) for (const y of x.consumos) y.tarefa_id = x.id;

  const consumo_mes = [
    ...tarefas.flatMap((x) => x.consumos.filter((y) => y.estado !== "liberado")),
    c("claude-opus-5-6", 3000, 2.184, { tokens_entrada: 96000, tokens_saida: 90000, latencia_ms: 38000 }),
    c("claude-opus-5-6", 4000, 1.96, { tokens_entrada: 90000, tokens_saida: 80000, latencia_ms: 35000 }),
    c("gemini-3.1-flash-image", 3500, 0.067, { tokens_entrada: 40, tokens_saida: 0, imagens: 1, latencia_ms: 9800 }),
    c("gemini-3.8-flash", 5000, 0.41, { tokens_entrada: 60000, tokens_saida: 40000, buscas: 15, latencia_ms: 2900 }),
  ];
  const p = (modelo_id: string, e: number, ca: number, s: number, por_imagem = 0, por_busca = 0) =>
    ({ modelo_id, vigente_desde: "2026-12-01", entrada_milhao: e, cache_milhao: ca, saida_milhao: s, por_imagem, por_busca });
  return {
    tarefas, consumo_mes, gasto_usd: consumo_mes.reduce((s, x) => s + x.custo_usd, 0), teto_usd: 10, cambio_brl: null,
    provedores: [{ id: "claude", nome: "Claude" }, { id: "gemini", nome: "Gemini" }, { id: "muse", nome: "Muse" }],
    modelos: [
      { id: "claude-opus-5-6", provedor_id: "claude", nome: "Claude Opus 5.6", gera_imagem: false, faz_busca: false },
      { id: "claude-sonnet-5-6", provedor_id: "claude", nome: "Claude Sonnet 5.6", gera_imagem: false, faz_busca: false },
      { id: "gemini-3.8-flash", provedor_id: "gemini", nome: "Gemini 3.8 Flash", gera_imagem: false, faz_busca: true },
      { id: "gemini-3.5-flash-lite", provedor_id: "gemini", nome: "Gemini 3.5 Flash-Lite", gera_imagem: false, faz_busca: true },
      { id: "gemini-3.1-flash-image", provedor_id: "gemini", nome: "Gemini 3.1 Flash Image", gera_imagem: true, faz_busca: false },
      { id: "gemini-3.1-flash-lite-image", provedor_id: "gemini", nome: "Gemini 3.1 Flash-Lite Image", gera_imagem: true, faz_busca: false },
      { id: "muse-spark-1.3", provedor_id: "muse", nome: "Muse Spark 1.3", gera_imagem: false, faz_busca: false },
    ],
    precos: [
      p("claude-opus-5-6", 4, .2, 20), p("claude-sonnet-5-6", 2, .1, 10), p("muse-spark-1.3", 1.25, .15, 4.25),
      p("gemini-3.8-flash", .75, .075, 3.75, 0, .014), p("gemini-3.5-flash-lite", .3, .03, 2.5, 0, .014),
      p("gemini-3.1-flash-image", .5, .5, 3, .067, .014), p("gemini-3.1-flash-lite-image", .25, .25, 1.5, .0336, .014),
    ],
    chaves: ["claude", "gemini", "muse"].map((provedor_id) => ({ provedor_id, final: "demo", atualizada_em: ha(9000) })),
    filas: {
      documento: ["claude-opus-5-6", "claude-sonnet-5-6"], pesquisa: ["gemini-3.8-flash", "gemini-3.5-flash-lite"],
      imagem: ["gemini-3.1-flash-image", "gemini-3.1-flash-lite-image"], social: ["muse-spark-1.3", "gemini-3.8-flash"], agenda: ["muse-spark-1.3", "gemini-3.8-flash"],
    },
  };
}
