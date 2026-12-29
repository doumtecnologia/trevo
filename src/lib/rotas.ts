import type { Rota } from "./tipos";

export const NOME_ROTA: Record<Rota, string> = {
  local: "regra local",
  pesquisa: "pesquisa rápida",
  imagem: "imagem",
  documento: "documento sério",
  social: "redes sociais",
  agenda: "agenda",
};

export const ATALHO: Record<string, Rota> = {
  busca: "pesquisa", pesquisa: "pesquisa",
  img: "imagem", imagem: "imagem",
  doc: "documento", documento: "documento",
  social: "social", post: "social",
  agenda: "agenda",
};

/** minúsculas e sem acento, para a regra não depender de como a pessoa digita */
export const normalizar = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------- regra local

/** calculadora pequena, sem eval: + - * / parênteses e "x% de y" */
export function calcular(expressao: string): number | null {
  let s = expressao.replace(/(\d)\s*[x×]\s*(?=[\d(])/gi, "$1*").replace(/÷/g, "/").replace(/\s+/g, "");
  // formato brasileiro: ponto de milhar só quando agrupa três dígitos; vírgula é decimal
  s = s.replace(/\d[\d.,]*/g, (n) =>
    /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(n) || n.includes(",") ? n.replace(/\./g, "").replace(",", ".") : n);
  let i = 0;
  const fator = (): number => {
    if (s[i] === "-") { i++; return -fator(); }
    if (s[i] === "(") {
      i++;
      const v = soma();
      if (s[i++] !== ")") throw 0;
      return v;
    }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (!m) throw 0;
    i += m[0].length;
    let v = Number(m[0]);
    if (s[i] === "%") {
      i++; v /= 100;
      if (s.startsWith("de", i)) { i += 2; v *= fator(); }
    }
    return v;
  };
  const termo = (): number => {
    let v = fator();
    while (s[i] === "*" || s[i] === "/") v = s[i++] === "*" ? v * fator() : v / fator();
    return v;
  };
  const soma = (): number => {
    let v = termo();
    while (s[i] === "+" || s[i] === "-") v = s[i++] === "+" ? v + termo() : v - termo();
    return v;
  };
  try {
    const v = soma();
    return i === s.length && Number.isFinite(v) ? v : null;
  } catch { return null; }
}

export interface Contexto { agora: Date; gastoUsd: number; tetoUsd: number }

/** responde sem ia, ou null quando não é rotineiro */
export function resolverLocal(pedido: string, c: Contexto): string | null {
  const t = normalizar(pedido).replace(/[?!.]+$/, "");
  const fuso = { timeZone: "America/Sao_Paulo" } as const;

  if (/^(que horas sao|que hora e|horas?)( agora)?$/.test(t))
    return c.agora.toLocaleTimeString("pt-BR", { ...fuso, hour: "2-digit", minute: "2-digit" });
  if (/^(que dia e hoje|qual a data( de hoje)?|data de hoje|hoje e que dia)$/.test(t))
    return c.agora.toLocaleDateString("pt-BR", { ...fuso, dateStyle: "full" });
  if (/^(quanto (eu )?(ja )?gastei( (com|em) ias?)?( (esse|este|neste|nesse|no) mes)?|gasto do mes|status|consumo do mes)$/.test(t)) {
    const p = c.tetoUsd > 0 ? ` (${Math.round((c.gastoUsd / c.tetoUsd) * 100)}% do teto)` : "";
    return `US$ ${c.gastoUsd.toFixed(2)} de US$ ${c.tetoUsd.toFixed(2)} neste mês${p}`.replace(/(\d)\.(\d)/g, "$1,$2");
  }
  const conta = pedido.trim().toLowerCase().replace(/^(quanto (é|e|da|dá)|calcul(e|ar?))\s+/, "").replace(/[?=\s]+$/, "");
  if (/\d/.test(conta) && /[+\-*/x×÷%]/.test(conta.slice(1)) && !/^\d{1,4}([/-]\d{1,4}){1,2}$/.test(conta)) {
    const v = calcular(conta);
    if (v !== null) return v.toLocaleString("pt-BR", { maximumFractionDigits: 6 });
  }
  return null;
}

// --------------------------------------------------------------- classificação

export interface Decisao { rota: Rota; motivo: string; pedido: string; local?: string }

const CRIAR = "(cri|ger|faz|fac|desenh|mont|prepar|escrev|redij|quero|preciso)\\w*";

/** ordem importa: da intenção mais específica para a mais geral */
const REGRAS: { rota: Rota; motivo: string; re: RegExp }[] = [
  { rota: "agenda", motivo: "pede um compromisso",
    re: /^(agend|marc|remarc)\w*\b|\b(coloc|adicion|inclu|poe|ponha|bot)\w* .*\b(na|no) (minha |meu )?(agenda|calendario)\b|^(me )?lembr\w*\b/ },
  { rota: "social", motivo: "é texto para rede social",
    re: /\b(post|posts|postar|postagem|legenda|carrossel|hashtags?|story|stories|reels?|instagram|facebook|linkedin|tiktok|rede social|redes sociais)\b/ },
  { rota: "imagem", motivo: "pede uma imagem",
    re: new RegExp(`\\b(${CRIAR}) .{0,30}\\b(imagem|imagens|foto|ilustracao|desenho|logo|logotipo|banner|icone|arte|cartaz)\\b|^desenh\\w*\\b|^(imagem|ilustracao|foto) (de|do|da|com)\\b`) },
  { rota: "documento", motivo: "é trabalho profissional",
    re: /\b(contrato|proposta|relatorio|parecer|laudo|ata|politica|procedimento|documento|documentacao|escopo|plano de|analise|analis\w+|revis\w+|codigo|script|sql|orcamento|apresentacao|termo de|manual|e-?mail|carta|oficio|planilha|projeto)\b/ },
];

export function classificar(pedidoBruto: string, contexto: Contexto): Decisao {
  const pedido = pedidoBruto.trim();

  const atalho = /^\/([a-z]+)\s+([\s\S]+)$/i.exec(pedido);
  const forcada = atalho && ATALHO[atalho[1]!.toLowerCase()];
  if (forcada) return { rota: forcada, motivo: `atalho /${atalho[1]!.toLowerCase()}`, pedido: atalho[2]!.trim() };

  const local = resolverLocal(pedido, contexto);
  if (local !== null) return { rota: "local", motivo: "é rotineiro, custo zero", pedido, local };

  const t = normalizar(pedido);
  for (const r of REGRAS) if (r.re.test(t)) return { rota: r.rota, motivo: r.motivo, pedido };

  // texto colado longo pede leitura cuidadosa; o resto é consulta
  if (pedido.length > 1500) return { rota: "documento", motivo: "o texto é longo", pedido };
  return { rota: "pesquisa", motivo: "é uma consulta", pedido };
}

// -------------------------------------------------------------------- fallback

export type Falha = "provedor" | "chave" | "tempo" | "pedido" | "teto";

/**
 * tenta o próximo quando o problema é do provedor, da chave ou do saldo (um modelo
 * mais barato pode caber). pedido inválido falharia igual em todos: para.
 */
export const tentaProximo = (f: Falha) => f !== "pedido";

export function falhaDoStatus(status: number): Falha {
  if (status === 401 || status === 402 || status === 403) return "chave";
  if (status === 404 || status === 408 || status === 429 || status >= 500) return "provedor";
  return "pedido";
}
