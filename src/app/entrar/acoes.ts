"use server";
import { redirect } from "next/navigation";
import { ambiente } from "@/lib/ambiente";
import { clientePessoa } from "@/lib/supabase";

type Estado = { email?: string; erro?: string };

export async function enviarLink(_: Estado, f: FormData): Promise<Estado> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { erro: "confira o e-mail" };
  const sb = await clientePessoa();
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${ambiente.site()}/auth/confirmar` } });
  if (error?.status === 429) return { erro: "o link já foi enviado há pouco. espere um minuto antes de pedir outro, ou entre com a senha." };
  // e-mail sem conta recebe a mesma resposta: a tela não revela quem é cadastrado
  if (error) console.error("trevo: link não enviado", { codigo: error.code });
  return { email };
}

export async function confirmarCodigo(_: Estado, f: FormData): Promise<Estado> {
  const sb = await clientePessoa();
  const { error } = await sb.auth.verifyOtp({ email: String(f.get("email")), token: String(f.get("codigo")).trim(), type: "email" });
  if (error) return { erro: "código inválido ou vencido" };
  redirect("/painel");
}

export async function entrarComSenha(_: Estado, f: FormData): Promise<Estado> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const sb = await clientePessoa();
  const { error } = await sb.auth.signInWithPassword({ email, password: String(f.get("senha") ?? "") });
  if (error?.status === 429) return { erro: "muitas tentativas. espere alguns minutos." };
  if (error) return { erro: "e-mail ou senha não conferem" };
  redirect("/painel");
}
