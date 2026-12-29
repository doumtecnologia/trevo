import { afterEach, describe, expect, it, vi } from "vitest";
import { PROVEDORES } from "@/lib/provedores";

const base = { modelo: "m", instrucoes: "i", pedido: "p", chave: "segredo" };
const responder = (corpo: unknown, status = 200) => {
  const f = vi.fn(async (_url: string, _op: RequestInit) => new Response(JSON.stringify(corpo), { status }));
  vi.stubGlobal("fetch", f);
  return f;
};
afterEach(() => vi.unstubAllGlobals());

describe("adaptadores", () => {
  it("claude: soma o cache à entrada", async () => {
    const f = responder({ content: [{ type: "thinking" }, { type: "text", text: "oi" }], stop_reason: "end_turn",
      usage: { input_tokens: 10, cache_read_input_tokens: 90, output_tokens: 5 } });
    expect(await PROVEDORES.claude!({ ...base, rota: "documento" })).toEqual({ texto: "oi", uso: { entrada: 100, cache: 90, saida: 5, imagens: 0, buscas: 0 } });
    expect(f.mock.calls[0]![1].headers).toMatchObject({ "x-api-key": "segredo" });
  });

  it("gemini: conta raciocínio como saída e cada busca feita", async () => {
    const f = responder({
      candidates: [{ content: { parts: [{ text: "pensando", thought: true }, { text: "7.4" }] }, groundingMetadata: {
        webSearchQueries: ["zabbix", "zabbix lts"], searchEntryPoint: { renderedContent: "<div/>" },
        groundingChunks: [{ web: { uri: "https://zabbix.com", title: "zabbix.com" } }, { web: { uri: "javascript:alert(1)", title: "x" } }] } }],
      usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 8, thoughtsTokenCount: 30 } });
    const r = await PROVEDORES.gemini!({ ...base, rota: "pesquisa" });
    expect(r).toMatchObject({ texto: "7.4", uso: { entrada: 20, saida: 38, buscas: 2 }, fontes: [{ url: "https://zabbix.com" }] });
    expect(r.fontes).toHaveLength(1);
    expect(f.mock.calls[0]![0]).not.toContain("segredo");
  });

  it("gemini: imagem é cobrada por unidade, sem repetir os tokens", async () => {
    responder({ candidates: [{ content: { parts: [{ inlineData: { data: "AA==", mimeType: "image/png" } }] } }],
      usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 1130, candidatesTokensDetails: [{ modality: "IMAGE", tokenCount: 1120 }] } });
    expect((await PROVEDORES.gemini!({ ...base, rota: "imagem" })).uso).toMatchObject({ saida: 10, imagens: 1 });
  });

  it("muse: lê o formato chat completions", async () => {
    responder({ choices: [{ message: { content: "post" }, finish_reason: "stop" }], usage: { prompt_tokens: 12, completion_tokens: 40 } });
    expect(await PROVEDORES.muse!({ ...base, rota: "social" })).toMatchObject({ texto: "post", uso: { entrada: 12, saida: 40 } });
  });

  it("erro não vaza o corpo da resposta", async () => {
    responder({ error: "pedido: dado sigiloso" }, 429);
    await expect(PROVEDORES.claude!({ ...base, rota: "documento" })).rejects.toMatchObject({ falha: "provedor", incerto: false, message: "o provedor respondeu 429" });
  });

  it("queda de conexão é custo incerto", async () => {
    vi.stubGlobal("fetch", async () => { throw new TypeError("fetch failed"); });
    await expect(PROVEDORES.muse!({ ...base, rota: "social" })).rejects.toMatchObject({ falha: "provedor", incerto: true });
  });
});
