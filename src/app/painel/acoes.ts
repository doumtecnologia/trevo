"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { processar } from "@/lib/maestro";
import { executarAcao } from "@/lib/n8n";
import { portaSupabase } from "@/lib/porta-supabase";
import { clienteServidor, pessoaLogada } from "@/lib/supabase";
import { ROTAS, type Aprovacao, type Proposta, type RotaComIA } from "@/lib/tipos";

// toda ação é um endereço público: cada uma confere a sessão antes de qualquer coisa.
async function pessoa() {
  const p = await pessoaLogada();
  if (!p) redirect("/entrar");
  return p;
}

/** mensagens que o próprio banco escreveu para a pessoa ler */
const legivel = (e: { code?: string; message: string }) =>
  e.code === "P0001" ? e.message : e.code === "23514" || e.code === "22P02" ? "confira os valores" : "não deu para salvar. tente de novo.";

async function regra(nome: string, args: Record<string, unknown>): Promise<string | null> {
  const { sb } = await pessoa();
  const { error } = await sb.rpc(nome, args);
  if (error) return legivel(error);
  revalidatePath("/painel");
  return null;
}

export async function criar(pedido: string, rota: RotaComIA | null): Promise<string | null> {
  const p = await pessoa();
  if (typeof pedido !== "string" || !pedido.trim() || pedido.length > 60000) return "escreva a tarefa em até 60 mil caracteres";
  if (rota !== null && (!ROTAS.includes(rota) || (rota as string) === "local")) return "rota inválida";
  await processar({ pedido, origem: "painel", rota: rota ?? undefined }, portaSupabase(clienteServidor(), p.id));
  revalidatePath("/painel");
  return null;
}

export async function decidir(id: string, aprovar: boolean, conteudo: Proposta | null): Promise<string | null> {
  const p = await pessoa();
  const { error } = await p.sb.rpc("decidir_aprovacao", { p_aprovacao: id, p_aprovar: aprovar === true, p_conteudo: conteudo });
  if (error) return legivel(error);
  if (aprovar === true) {
    const srv = clienteServidor();
    const { data, error: e } = await srv.rpc("iniciar_acao", { p_aprovacao: id });
    if (e) return "a aprovação foi salva, mas a ação não começou";
    const d = await executarAcao(data as Aprovacao);
    const { error: e2 } = await srv.rpc("encerrar_acao", { p_aprovacao: id, p_estado: d.estado, p_referencia: d.referencia ?? null, p_erro: d.erro ?? null });
    if (e2) console.error("trevo: desfecho não gravado", { aprovacao: id, estado: d.estado });
  }
  revalidatePath("/painel");
  return null;
}

export const guardarChave = async (provedor: string, chave: string) => regra("guardar_chave", { p_provedor: provedor, p_chave: chave });
export const removerChave = async (provedor: string) => regra("remover_chave", { p_provedor: provedor });
export const definirLimites = async (teto: number, cambio: number | null) => regra("definir_limites", { p_teto: teto, p_cambio: cambio });
export const definirFila = async (rota: RotaComIA, modelos: string[]) => regra("definir_fila", { p_rota: rota, p_modelos: modelos });

export async function sair() {
  const p = await pessoaLogada();
  await p?.sb.auth.signOut();
  redirect("/");
}
