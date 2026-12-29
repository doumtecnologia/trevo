import { SAIDA_MAXIMA } from "./custo";
import { falhaDoStatus, type Falha } from "./rotas";
import type { Fonte, RotaComIA, Uso } from "./tipos";

export interface Pedido { modelo: string; rota: RotaComIA; instrucoes: string; pedido: string; chave: string }
export interface Resposta {
  texto: string;
  uso: Uso;
  fontes?: Fonte[];
  sugestoesHtml?: string;
  imagem?: { base64: string; tipo: string };
}

export class ErroProvedor extends Error {
  constructor(public falha: Falha, mensagem: string, /** pode ter sido cobrado */ public incerto = false) {
    super(mensagem);
  }
}

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

async function chamar(url: string, cabecalhos: Record<string, string>, corpo: unknown, tempoMs: number): Promise<Json> {
  let r: Response;
  try {
    r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...cabecalhos },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(tempoMs),
      redirect: "error",
    });
  } catch (e) {
    const tempo = (e as Error).name === "TimeoutError";
    throw new ErroProvedor(tempo ? "tempo" : "provedor", tempo ? "o provedor não respondeu a tempo" : "sem conexão com o provedor", true);
  }
  if (!r.ok) {
    // a mensagem do provedor pode ecoar o pedido: guarda só o status
    await r.body?.cancel();
    throw new ErroProvedor(falhaDoStatus(r.status), `o provedor respondeu ${r.status}`);
  }
  try { return await r.json(); }
  catch { throw new ErroProvedor("provedor", "resposta interrompida", true); }
}

const n = (v: unknown) => (typeof v === "number" && v > 0 ? Math.round(v) : 0);

async function claude(p: Pedido): Promise<Resposta> {
  const j = await chamar("https://api.anthropic.com/v1/messages",
    { "x-api-key": p.chave, "anthropic-version": "2023-06-01" },
    { model: p.modelo, max_tokens: SAIDA_MAXIMA[p.rota], system: p.instrucoes, messages: [{ role: "user", content: p.pedido }] },
    TEMPO[p.rota]);
  const u = j.usage ?? {};
  const cache = n(u.cache_read_input_tokens);
  return {
    texto: marcarCorte((j.content ?? []).filter((b: Json) => b.type === "text").map((b: Json) => b.text).join("\n\n"), j.stop_reason === "max_tokens"),
    uso: { entrada: n(u.input_tokens) + n(u.cache_creation_input_tokens) + cache, cache, saida: n(u.output_tokens), imagens: 0, buscas: 0 },
  };
}

async function gemini(p: Pedido): Promise<Resposta> {
  const j = await chamar(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(p.modelo)}:generateContent`,
    { "x-goog-api-key": p.chave },
    {
      systemInstruction: { parts: [{ text: p.instrucoes }] },
      contents: [{ role: "user", parts: [{ text: p.pedido }] }],
      ...(p.rota === "pesquisa" ? { tools: [{ google_search: {} }] } : {}),
      generationConfig: p.rota === "imagem"
        ? { responseModalities: ["TEXT", "IMAGE"] }
        : { maxOutputTokens: SAIDA_MAXIMA[p.rota] },
    }, TEMPO[p.rota]);

  const c = j.candidates?.[0] ?? {};
  const partes: Json[] = (c.content?.parts ?? []).filter((x: Json) => !x.thought);
  const g = c.groundingMetadata ?? {};
  const u = j.usageMetadata ?? {};
  const img = partes.find((x) => x.inlineData)?.inlineData;
  // imagem é cobrada por unidade: tira os tokens dela da saída para não cobrar duas vezes
  const tokensImagem = n((u.candidatesTokensDetails ?? []).find((d: Json) => d.modality === "IMAGE")?.tokenCount);
  return {
    texto: marcarCorte(partes.map((x) => x.text ?? "").join(""), c.finishReason === "MAX_TOKENS"),
    uso: {
      entrada: n(u.promptTokenCount) + n(u.toolUsePromptTokenCount),
      cache: n(u.cachedContentTokenCount),
      saida: Math.max(0, n(u.candidatesTokenCount) - tokensImagem) + n(u.thoughtsTokenCount),
      imagens: img ? 1 : 0,
      buscas: (g.webSearchQueries ?? []).filter(Boolean).length,
    },
    fontes: (g.groundingChunks ?? []).filter((x: Json) => /^https?:\/\//.test(x.web?.uri ?? ""))
      .map((x: Json) => ({ titulo: String(x.web.title ?? x.web.uri), url: String(x.web.uri) })),
    sugestoesHtml: g.searchEntryPoint?.renderedContent,
    imagem: img && { base64: img.data, tipo: img.mimeType },
  };
}

async function muse(p: Pedido): Promise<Resposta> {
  const j = await chamar("https://api.meta.ai/v1/chat/completions", { authorization: `Bearer ${p.chave}` },
    {
      model: p.modelo, reasoning_effort: "low", max_completion_tokens: SAIDA_MAXIMA[p.rota],
      messages: [{ role: "system", content: p.instrucoes }, { role: "user", content: p.pedido }],
    }, TEMPO[p.rota]);
  const c = j.choices?.[0] ?? {};
  const u = j.usage ?? {};
  return {
    texto: marcarCorte(c.message?.content ?? "", c.finish_reason === "length"),
    uso: { entrada: n(u.prompt_tokens), cache: n(u.prompt_tokens_details?.cached_tokens), saida: n(u.completion_tokens), imagens: 0, buscas: 0 },
  };
}

const TEMPO: Record<RotaComIA, number> = { documento: 130_000, imagem: 90_000, pesquisa: 45_000, social: 45_000, agenda: 45_000 };

const marcarCorte = (t: string, cortou: boolean) =>
  cortou && t ? `${t}\n\n[a resposta foi cortada no limite de tamanho]` : t;

export const PROVEDORES: Record<string, (p: Pedido) => Promise<Resposta>> = { claude, gemini, muse };
