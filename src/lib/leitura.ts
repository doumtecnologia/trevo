import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Aprovacao, Consumo, DadosPainel, RotaComIA, Tarefa } from "./tipos";

const CAMPOS = "id, origem, pedido, rota, motivo_rota, estado, resposta, extras, erro, criado_em, consumos(*), aprovacoes(*)";

const numerar = (c: any): Consumo => ({ ...c, custo_usd: Number(c.custo_usd) }); // eslint-disable-line @typescript-eslint/no-explicit-any

/** aprovacoes.tarefa_id é único, então o postgrest pode devolver objeto em vez de lista */
const montar = ({ consumos, aprovacoes, ...t }: any): Tarefa => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
  ...t,
  consumos: consumos.map(numerar).sort((a: Consumo, b: Consumo) => a.criado_em.localeCompare(b.criado_em)),
  aprovacao: (Array.isArray(aprovacoes) ? aprovacoes[0] : aprovacoes) as Aprovacao ?? null,
});

const PAGINA = 500;

/** o cliente é o da pessoa: o rls filtra */
export async function lerTudo(sb: SupabaseClient): Promise<Tarefa[]> {
  const todas: Tarefa[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await sb.from("tarefas").select(CAMPOS).order("criado_em", { ascending: false }).order("id").range(de, de + PAGINA - 1);
    if (error) throw new Error(error.message);
    todas.push(...data.map(montar));
    if (data.length < PAGINA) return todas;
  }
}

async function lerConsumos(sb: SupabaseClient, desde: string) {
  const data: unknown[] = [];
  for (let de = 0; ; de += PAGINA) {
    const r = await sb.from("consumos").select("*").gte("criado_em", desde).neq("estado", "liberado").order("criado_em").order("id").range(de, de + PAGINA - 1);
    if (r.error) return r;
    data.push(...r.data);
    if (r.data.length < PAGINA) return { data, error: null };
  }
}

export async function lerPainel(sb: SupabaseClient): Promise<DadosPainel> {
  // são paulo não tem horário de verão desde 2019
  const mes = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
  const inicio = `${mes}-01T00:00:00-03:00`;
  const pend = sb.from("tarefas").select(CAMPOS).eq("estado", "aguardando_aprovacao").order("criado_em");

  const r = await Promise.all([
    sb.from("tarefas").select(CAMPOS).order("criado_em", { ascending: false }).limit(50), pend,
    lerConsumos(sb, inicio),
    sb.from("perfis").select("teto_usd, cambio_brl").single(),
    sb.from("provedores").select("id, nome").order("id"),
    sb.from("modelos").select("id, provedor_id, nome, gera_imagem, faz_busca").eq("ativo", true).order("id"),
    sb.from("precos").select("*"),
    sb.from("chaves").select("provedor_id, final, atualizada_em"),
    sb.from("filas").select("rota, modelo_id").order("posicao"),
    sb.rpc("meu_gasto"),
  ]);
  for (const x of r) if (x.error) throw new Error(x.error.message);
  const [ultimas, pendentes, consumos, perfil, provedores, modelos, precos, chaves, filas, gasto] = r.map((x) => x.data) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any

  const vistas = new Set(ultimas.map((t: Tarefa) => t.id));
  const tarefas = [...ultimas, ...pendentes.filter((t: Tarefa) => !vistas.has(t.id))].map(montar);

  const comImagem = tarefas.filter((t) => t.extras.imagem);
  if (comImagem.length) {
    const { data } = await sb.storage.from("imagens").createSignedUrls(comImagem.map((t) => t.extras.imagem!), 3600);
    data?.forEach((d, i) => { if (d.signedUrl) comImagem[i]!.extras.imagem_url = d.signedUrl; });
  }

  const consumo_mes: Consumo[] = consumos.map(numerar);
  const porRota: Record<RotaComIA, string[]> = { pesquisa: [], imagem: [], documento: [], social: [], agenda: [] };
  for (const f of filas) porRota[f.rota as RotaComIA].push(f.modelo_id);
  return {
    tarefas, consumo_mes, provedores, modelos, chaves, filas: porRota,
    gasto_usd: Number(gasto),
    teto_usd: Number(perfil.teto_usd),
    cambio_brl: perfil.cambio_brl === null ? null : Number(perfil.cambio_brl),
    precos: precos.map((p: any) => ({ ...p, entrada_milhao: +p.entrada_milhao, cache_milhao: +p.cache_milhao, saida_milhao: +p.saida_milhao, por_imagem: +p.por_imagem, por_busca: +p.por_busca })), // eslint-disable-line @typescript-eslint/no-explicit-any
  };
}
