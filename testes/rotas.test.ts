import { describe, expect, it } from "vitest";
import { calcular, classificar, falhaDoStatus, resolverLocal, tentaProximo } from "@/lib/rotas";

const ctx = { agora: new Date("2026-12-28T22:07:00-03:00"), gastoUsd: 4.2, tetoUsd: 10 };
const rota = (p: string) => classificar(p, ctx).rota;

describe("classificação", () => {
  it.each([
    ["agende reunião com o contador amanhã às 10h", "agenda"],
    ["me lembre de pagar o DAS dia 20", "agenda"],
    ["coloca o dentista na minha agenda sexta 14h", "agenda"],
    ["escreva um post sobre backup testado", "social"],
    ["legenda para a foto do rack novo", "social"],
    ["crie uma imagem de um rack organizado", "imagem"],
    ["desenhe um ícone de servidor", "imagem"],
    ["faça uma logo para o projeto", "imagem"],
    ["faça uma proposta de suporte para uma cooperativa", "documento"],
    ["revise este contrato", "documento"],
    ["qual a última versão estável do Zabbix?", "pesquisa"],
    ["dólar hoje", "pesquisa"],
    ["que horas são?", "local"],
    ["quanto gastei esse mês?", "local"],
    ["15% de 1.250,00", "local"],
  ])("%s → %s", (pedido, esperado) => expect(rota(pedido)).toBe(esperado));

  it("não confunde palavras parecidas", () => {
    expect(rota("qual a marca de nobreak mais usada?")).toBe("pesquisa");
    expect(rota("quem foi o arquiteto do Copan?")).toBe("pesquisa");
    expect(rota("o que aconteceu em 28/12/2026?")).toBe("pesquisa");
  });

  it("atalho manda mais que a regra, e sai do pedido", () => {
    expect(classificar("/doc post sobre backup", ctx)).toMatchObject({ rota: "documento", pedido: "post sobre backup" });
    expect(classificar("/etc/hosts serve pra quê", ctx).rota).toBe("pesquisa");
  });

  it("texto longo vai para o modelo forte", () => expect(rota("palavra ".repeat(300))).toBe("documento"));
});

describe("regra local", () => {
  it.each([
    ["2+2*3", 8], ["(2+3)*4", 20], ["10% de 200", 20], ["1.250,50*2", 2501],
    ["3 x 4", 12], ["10/4", 2.5], ["-5+2", -3], ["1.5*2", 3],
  ])("%s = %d", (e, v) => expect(calcular(e)).toBeCloseTo(v, 9));

  it.each(["1/0", "2+", "(2", "2 dois", "alert(1)"])("recusa %s", (e) => expect(calcular(e)).toBeNull());

  it("mostra o gasto e a hora de são paulo", () => {
    expect(resolverLocal("quanto gastei?", ctx)).toBe("US$ 4,20 de US$ 10,00 neste mês (42% do teto)");
    expect(resolverLocal("que horas são", ctx)).toBe("22:07");
  });
});

describe("fallback", () => {
  it.each([[401, "chave"], [403, "chave"], [429, "provedor"], [500, "provedor"], [529, "provedor"], [404, "provedor"], [400, "pedido"], [413, "pedido"]])(
    "status %d é falha de %s", (s, f) => expect(falhaDoStatus(s)).toBe(f));
  it("só o pedido inválido interrompe a fila", () => {
    expect(tentaProximo("pedido")).toBe(false);
    for (const f of ["provedor", "chave", "tempo", "teto"] as const) expect(tentaProximo(f)).toBe(true);
  });
});
