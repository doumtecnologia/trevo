import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { ambiente } from "./ambiente";

/** age como a pessoa logada: o rls vale */
export async function clientePessoa() {
  const jarra = await cookies();
  return createServerClient(ambiente.supabaseUrl(), ambiente.supabasePublica(), {
    cookies: {
      getAll: () => jarra.getAll(),
      setAll: (lista) => {
        try { for (const { name, value, options } of lista) jarra.set(name, value, options); }
        catch { /* em server component o cookie é só leitura; o proxy renova a sessão */ }
      },
    },
  });
}

/** passa por cima do rls. só nos módulos do servidor, e sempre com o usuário explícito */
export const clienteServidor = () =>
  createClient(ambiente.supabaseUrl(), ambiente.supabaseSecreta(), { auth: { persistSession: false, autoRefreshToken: false } });

/** confere a sessão com o supabase, não só o cookie */
export async function pessoaLogada() {
  const sb = await clientePessoa();
  const { data } = await sb.auth.getUser();
  return data.user ? { sb, id: data.user.id } : null;
}
