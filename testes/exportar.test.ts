import { expect, it } from "vitest";
import { dadosDemo } from "@/lib/dados-demo";
import { COLUNAS, paraCsv } from "@/lib/exportar";

it("uma linha por tentativa, com fórmula neutralizada", () => {
  const { tarefas } = dadosDemo();
  tarefas[0]!.pedido = '=HYPERLINK("x")';
  const linhas = paraCsv(tarefas.map((t) => ({ ...t, pedido: t.pedido.replace(/\n/g, " ") }))).trim().split("\r\n");
  expect(linhas).toHaveLength(1 + tarefas.reduce((s, t) => s + Math.max(1, t.consumos.length), 0));
  expect(linhas[0]!.split(",")).toHaveLength(COLUNAS.length);
  expect(linhas[1]).toContain(`"'=HYPERLINK(""x"")"`);
});
