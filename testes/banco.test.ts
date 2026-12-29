import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { custoUsd, precoVigente } from "@/lib/custo";
import type { Preco } from "@/lib/tipos";

let db: PGlite;
let ana: string;
let bia: string;
const CHAVE = "sk-teste-0000000000000000abcd";

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync("testes/supabase-falso.sql", "utf8"));
  for (const f of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
});
beforeEach(async () => {
  await db.exec("reset role; delete from auth.users");
  const r = await db.query<{ id: string }>("insert into auth.users (email) values ('ana@exemplo.com'), ('bia@exemplo.com') returning id");
  ana = r.rows[0]!.id; bia = r.rows[1]!.id;
});

const um = async <T = any>(sql: string, p: unknown[] = []) => Object.values((await db.query<any>(sql, p)).rows[0] ?? {})[0] as T;
async function como<T>(papel: "authenticated" | "anon" | "service_role", id: string | null, f: () => Promise<T>) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? ""]);
  await db.exec(`set role ${papel}`);
  try { return await f(); } finally { await db.exec("reset role"); }
}
const abrir = async (u = ana, ext: string | null = null, rota = "documento") =>
  (await um("select abrir_tarefa($1, 'painel', $2, 'pedido', $3, 'teste')", [u, ext, rota])) as { id: string; nova: boolean };
const reservar = (t: string, modelo = "claude-sonnet-5-6", ent = 1000, sai = 1000) =>
  um("select reservar_consumo($1, $2, $3, $4)", [t, modelo, ent, sai]);
const teto = (v: number) => db.query("update perfis set teto_usd = $1 where usuario_id = $2", [v, ana]);

describe("custo", () => {
  it("banco e tela dão o mesmo número", async () => {
    const precos = (await db.query<any>("select *, vigente_desde::text as vigente_desde from precos")).rows.map((p) => ({
      ...p, entrada_milhao: +p.entrada_milhao, cache_milhao: +p.cache_milhao, saida_milhao: +p.saida_milhao,
      por_imagem: +p.por_imagem, por_busca: +p.por_busca })) as Preco[];
    const usos = [[1000, 0, 1000, 0, 0], [123457, 100001, 7, 0, 0], [3, 3, 3, 1, 2], [0, 0, 0, 0, 0], [999999, 1, 15999, 2, 5]];
    for (const dia of ["2026-12-29T12:00:00Z", "2027-02-01T12:00:00Z"])
      for (const m of new Set(precos.map((p) => p.modelo_id)))
        for (const [entrada, cache, saida, imagens, buscas] of usos as [number, number, number, number, number][]) {
          const sql = Number(await um("select calcular_custo($1,$2,$3,$4,$5,$6,$7::timestamptz)", [m, entrada, cache, saida, imagens, buscas, dia]));
          expect(custoUsd(precoVigente(precos, m, new Date(dia)), { entrada, cache, saida, imagens, buscas }), `${m} ${dia}`).toBeCloseTo(sql, 6);
        }
  });

  it("valores conferidos à mão", async () => {
    const c = (m: string, dia: string, ...u: number[]) => um("select calcular_custo($1,$2,$3,$4,$5,$6,$7::timestamptz)", [m, ...u, dia]).then(Number);
    expect(await c("claude-opus-5-6", "2026-12-28", 100_000, 0, 20_000, 0, 0)).toBe(0.8);
    expect(await c("gemini-3.1-flash-image", "2026-12-28", 0, 0, 0, 1, 0)).toBe(0.067);
  });

  it("preço novo vale a partir da meia-noite de são paulo", async () => {
    const c = (em: string) => um("select calcular_custo('gemini-3.8-flash', 1000000, 0, 0, 0, 0, $1::timestamptz)", [em]).then(Number);
    expect(await c("2026-12-31T23:59:00-03:00")).toBe(0.75);
    expect(await c("2027-01-01T00:01:00-03:00")).toBe(1.5);
  });
});

describe("teto", () => {
  it("reserva antes, acerta depois", async () => {
    const t = await abrir();
    const r = await reservar(t.id);
    expect(r).toMatchObject({ ok: true, previsto_usd: 0.012 });
    const f = await um("select confirmar_consumo($1, 500, 0, 200, 0, 0, 900)", [r.consumo_id]);
    expect(f).toMatchObject({ custo_usd: 0.003, gasto_usd: 0.003, alerta: null });
    await expect(um("select confirmar_consumo($1, 1, 0, 1, 0, 0, 1)", [r.consumo_id])).rejects.toThrow("já encerrado");
  });

  it("a reserva em aberto já ocupa o saldo", async () => {
    await teto(0.02);
    expect((await reservar((await abrir()).id)).ok).toBe(true);
    expect((await reservar((await abrir()).id)).ok).toBe(false);
  });

  it("liberado devolve o saldo; incerto não", async () => {
    await teto(0.02);
    const a = await reservar((await abrir()).id);
    await db.query("select encerrar_consumo($1, 'liberado', '529', 10)", [a.consumo_id]);
    const b = await reservar((await abrir()).id);
    expect(b.ok).toBe(true);
    await db.query("select encerrar_consumo($1, 'incerto', 'tempo', 10)", [b.consumo_id]);
    expect((await reservar((await abrir()).id)).ok).toBe(false);
  });

  it("avisa em 80% uma vez só no mês", async () => {
    await teto(0.03);
    const usar = async () => um("select confirmar_consumo($1, 1000, 0, 1000, 0, 0, 5)", [(await reservar((await abrir()).id)).consumo_id]);
    expect((await usar()).alerta).toBeNull();
    expect((await usar()).alerta).toBe("oitenta");
    await teto(0.04);
    expect((await usar()).alerta).toBeNull();
  });

  it("mês anterior não conta", async () => {
    await teto(0.02);
    await reservar((await abrir()).id);
    await db.query("update consumos set criado_em = inicio_do_mes() - interval '1 second'");
    expect((await reservar((await abrir()).id)).ok).toBe(true);
  });
});

describe("tarefas e aprovações", () => {
  it("mensagem repetida devolve a mesma tarefa", async () => {
    const a = await abrir(ana, "msg-1");
    expect(await abrir(ana, "msg-1")).toEqual({ id: a.id, nova: false });
    expect((await abrir(bia, "msg-1")).nova).toBe(true);
  });

  const propor = async () => {
    const t = await abrir(ana, null, "social");
    await db.query(`select concluir_tarefa($1, 'post', '{}', 'publicar', '{"texto":"post"}')`, [t.id]);
    return { t: t.id, a: await um<string>("select id from aprovacoes where tarefa_id = $1", [t.id]) };
  };
  const decidir = (quem: string, a: string, sim: boolean, c: unknown = null) =>
    como("authenticated", quem, () => db.query("select decidir_aprovacao($1, $2, $3)", [a, sim, c]));

  it("nada executa sem aprovação", async () => {
    const { a } = await propor();
    await expect(db.query("select iniciar_acao($1)", [a])).rejects.toThrow("não está aprovada");
    await expect(db.query("update aprovacoes set estado = 'executada' where id = $1", [a])).rejects.toThrow();
  });

  it("aprova com edição, executa uma vez", async () => {
    const { t, a } = await propor();
    await decidir(ana, a, true, { texto: "post revisado", extra: "x" });
    expect((await db.query<any>("select * from iniciar_acao($1)", [a])).rows[0].conteudo).toEqual({ texto: "post revisado" });
    await expect(db.query("select iniciar_acao($1)", [a])).rejects.toThrow();
    await db.query("select encerrar_acao($1, 'executada', 'post/1', null)", [a]);
    expect(await um("select estado from tarefas where id = $1", [t])).toBe("concluida");
  });

  it("recusada não volta atrás, e outra pessoa não decide", async () => {
    const { a } = await propor();
    await expect(decidir(bia, a, true)).rejects.toThrow("não encontrada");
    await decidir(ana, a, false);
    await expect(decidir(ana, a, true)).rejects.toThrow("já foi decidida");
  });

  it("não aprova texto vazio", async () => {
    const { a } = await propor();
    await expect(decidir(ana, a, true, { texto: "  " })).rejects.toThrow("vazio");
  });
});

describe("acesso", () => {
  it("cada pessoa vê só o que é seu", async () => {
    await abrir(ana); await abrir(bia);
    expect(await como("authenticated", ana, () => um<number>("select count(*)::int from tarefas"))).toBe(1);
    await expect(como("anon", null, () => db.query("select * from tarefas"))).rejects.toThrow("permission denied");
  });

  it("o navegador não escreve direto nem chama função do servidor", async () => {
    const t = await abrir();
    const nega = (sql: string, p: unknown[] = []) => expect(como("authenticated", ana, () => db.query(sql, p)), sql).rejects.toThrow("permission denied");
    await nega("update perfis set teto_usd = 999");
    await nega("insert into consumos (tarefa_id) values ($1)", [t.id]);
    await nega("select ler_chave($1, 'claude')", [ana]);
    await nega("select iniciar_acao($1)", [t.id]);
    await nega("select reservar_consumo($1, 'claude-opus-5-6', 1, 1)", [t.id]);
    await nega("select segredo_id from chaves");
  });

  it("chave: guarda no vault, mostra só o final, troca e apaga junto", async () => {
    const guardar = (c: string) => como("authenticated", ana, () => db.query("select guardar_chave('claude', $1)", [c]));
    await guardar(CHAVE);
    expect(await como("authenticated", ana, () => um("select final from chaves"))).toBe("abcd");
    expect(await como("service_role", null, () => um("select ler_chave($1, 'claude')", [ana]))).toBe(CHAVE);
    expect(await um("select ler_chave($1, 'claude')", [bia])).toBeNull();
    await guardar(CHAVE.replace("abcd", "wxyz"));
    expect(await um("select count(*)::int from vault.secrets")).toBe(1);
    await expect(guardar("curta")).rejects.toThrow("formato inválido");
    await db.query("delete from auth.users where id = $1", [ana]);
    expect(await um("select count(*)::int from vault.secrets")).toBe(0);
  });

  it("fila só aceita modelo que serve para a rota", async () => {
    const f = (r: string, m: string[]) => como("authenticated", ana, () => db.query("select definir_fila($1, $2)", [r, m]));
    await f("documento", ["claude-sonnet-5-6"]);
    await expect(f("imagem", ["claude-opus-5-6"])).rejects.toThrow("não serve");
    await expect(f("pesquisa", ["muse-spark-1.3"])).rejects.toThrow("não serve");
    await expect(f("social", [])).rejects.toThrow("1 a 5");
  });
});
