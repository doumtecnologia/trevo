import type { Proposta, PropostaAgendar, RotaComIA } from "./tipos";

const BASE = "Responda em português do Brasil, direto ao ponto. Não invente fatos, números nem fontes; diga quando não souber.";

export function instrucoes(rota: RotaComIA, agora: Date): string {
  const hoje = agora.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "full", timeStyle: "short" });
  switch (rota) {
    case "documento":
      return `${BASE} Você produz documentos profissionais prontos para uso. Marque entre colchetes toda informação que faltar. Hoje: ${hoje}.`;
    case "pesquisa":
      return `${BASE} Use a busca para qualquer fato que possa ter mudado. Responda em até dois parágrafos curtos. Hoje: ${hoje}.`;
    case "imagem":
      return "Gere uma única imagem que atenda ao pedido.";
    case "social":
      return `${BASE} Escreva um único post pronto para publicar. Devolva só o texto do post, sem comentários, títulos ou alternativas. Não invente preço, prazo, cliente nem resultado.`;
    case "agenda":
      return `Extraia um compromisso do pedido. Agora são ${hoje}, fuso -03:00. Devolva só um objeto JSON: `
        + `{"titulo":string,"inicio":"AAAA-MM-DDTHH:MM:00-03:00","fim":"AAAA-MM-DDTHH:MM:00-03:00","local":string,"descricao":string}. `
        + `Sem duração informada, use 1 hora. Se faltar o dia ou a hora, devolva {"falta":"o que a pessoa precisa informar"}.`;
  }
}

/** a resposta da ia é dado externo: só passa o que tem exatamente o formato esperado */
export function lerProposta(rota: "social" | "agenda", texto: string): { proposta: Proposta } | { falta: string } {
  if (rota === "social") {
    const t = texto.trim();
    return t ? { proposta: { texto: t } } : { falta: "a ia não devolveu texto" };
  }
  try {
    const j = JSON.parse(texto.slice(texto.indexOf("{"), texto.lastIndexOf("}") + 1));
    if (typeof j.falta === "string") return { falta: j.falta };
    const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$/;
    const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const p: PropostaAgendar = { titulo: s(j.titulo), inicio: s(j.inicio), fim: s(j.fim), local: s(j.local), descricao: s(j.descricao) };
    const ok = p.titulo && ISO.test(p.inicio) && ISO.test(p.fim) && Date.parse(p.fim) > Date.parse(p.inicio);
    return ok ? { proposta: p } : { falta: "não entendi o dia e a hora" };
  } catch {
    return { falta: "não entendi o dia e a hora" };
  }
}
