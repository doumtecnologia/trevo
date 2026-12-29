import { describe, expect, it } from "vitest";
import { lerProposta } from "@/lib/instrucoes";
import { processar, type Porta } from "@/lib/maestro";
import { ErroProvedor, type Resposta } from "@/lib/provedores";

const uso = { entrada: 100, cache: 0, saida: 50, imagens: 0, buscas: 0 };
const texto = (t: string): Resposta => ({ texto: t, uso });

function montar(op: { respostas?: Record<string, Resposta | Error>; cabe?: (m: string) => boolean; semChave?: string[]; repetida?: boolean; fila?: [string, string][] } = {}) {
  const log: string[] = [];
  const t: any = { id: "t1", estado: "executando", rota: "", resposta: null, erro: null };
  const porta: Porta = {
    contexto: async () => ({ gastoUsd: 0, tetoUsd: 10 }),
    abrir: async (x) => { t.rota = x.rota; return { id: "t1", nova: !op.repetida }; },
    ler: async () => t,
    fila: async () => (op.fila ?? [["a", "claude"], ["b", "gemini"]]).map(([modelo, provedor]) => ({ modelo, provedor })),
    chave: async (p) => (op.semChave?.includes(p) ? null : "k"),
    reservar: async (_, m) => { const ok = op.cabe?.(m) ?? true; log.push(`reservar ${m} ${ok}`); return { ok, consumoId: m }; },
    confirmar: async (c) => { log.push(`confirmar ${c}`); return { alerta: null }; },
    encerrar: async (c, e) => void log.push(`${e} ${c}`),
    bloquear: async () => { t.estado = "bloqueada"; return true; },
    falhar: async (_, e) => { t.estado = "erro"; t.erro = e; },
    concluir: async (_, r, __, acao) => { t.estado = acao ? "aguardando_aprovacao" : "concluida"; t.resposta = r; if (acao) log.push(`propor ${acao.tipo}`); },
    guardarImagem: async () => "u/t1.png",
    avisar: async (x) => void log.push(`avisar ${x}`),
    chamar: async (_, p) => { log.push(`chamar ${p.modelo}`); const r = op.respostas?.[p.modelo] ?? texto("ok"); if (r instanceof Error) throw r; return r; },
  };
  return { porta, log };
}
const doc = { pedido: "relatório", origem: "painel", rota: "documento" } as const;

describe("maestro", () => {
  it("regra local não chama ia nem reserva saldo", async () => {
    const { porta, log } = montar();
    expect(await processar({ pedido: "2+2", origem: "painel" }, porta)).toMatchObject({ rota: "local", estado: "concluida", resposta: "4" });
    expect(log).toEqual([]);
  });

  it("provedor caiu: libera a reserva e usa o próximo", async () => {
    const { porta, log } = montar({ respostas: { a: new ErroProvedor("provedor", "o provedor respondeu 529") } });
    expect((await processar(doc, porta)).estado).toBe("concluida");
    expect(log).toEqual(["reservar a true", "chamar a", "liberado a", "reservar b true", "chamar b", "confirmar b"]);
  });

  it("sem resposta conta como custo incerto", async () => {
    const { porta, log } = montar({ respostas: { a: new ErroProvedor("tempo", "x", true) } });
    await processar(doc, porta);
    expect(log).toContain("incerto a");
  });

  it("não cabe no teto: tenta o mais barato antes de bloquear", async () => {
    const { porta, log } = montar({ cabe: (m) => m === "b" });
    expect((await processar(doc, porta)).estado).toBe("concluida");
    expect(log).not.toContain("chamar a");
  });

  it("teto estourado: bloqueia sem chamar ninguém", async () => {
    const { porta, log } = montar({ cabe: () => false });
    expect((await processar(doc, porta)).estado).toBe("bloqueada");
    expect(log.some((l) => l.startsWith("chamar"))).toBe(false);
    expect(log).toContain("avisar teto");
  });

  it("pedido inválido não gasta a fila", async () => {
    const { porta, log } = montar({ respostas: { a: new ErroProvedor("pedido", "o provedor respondeu 400") } });
    expect((await processar(doc, porta)).estado).toBe("erro");
    expect(log).not.toContain("chamar b");
  });

  it("sem chave pula para o próximo; sem nenhuma, explica", async () => {
    expect((await processar(doc, montar({ semChave: ["claude"] }).porta)).estado).toBe("concluida");
    const r = await processar(doc, montar({ semChave: ["claude", "gemini"] }).porta);
    expect(r).toMatchObject({ estado: "erro", erro: "a: sem chave conectada · b: sem chave conectada" });
  });

  it("social e agenda param na aprovação", async () => {
    const s = montar();
    expect((await processar({ pedido: "post sobre backup", origem: "painel" }, s.porta)).estado).toBe("aguardando_aprovacao");
    expect(s.log).toContain("propor publicar");
    const json = '```json\n{"titulo":"reunião","inicio":"2026-12-30T10:00:00-03:00","fim":"2026-12-30T11:00:00-03:00"}\n```';
    const a = montar({ respostas: { a: texto(json) } });
    await processar({ pedido: "agende reunião", origem: "painel" }, a.porta);
    expect(a.log).toContain("propor agendar");
  });

  it("mensagem repetida não executa de novo", async () => {
    const { porta, log } = montar({ repetida: true });
    await processar(doc, porta);
    expect(log).toEqual([]);
  });
});

describe("proposta de agenda", () => {
  it.each(["não sei", '{"titulo":"x"}', '{"titulo":"x","inicio":"amanhã","fim":"depois"}',
    '{"titulo":"x","inicio":"2026-12-30T11:00:00-03:00","fim":"2026-12-30T10:00:00-03:00"}'])("recusa %s", (t) =>
    expect(lerProposta("agenda", t)).toHaveProperty("falta"));
});
