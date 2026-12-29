import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Porta } from "./maestro";
import { avisar } from "./n8n";

/** liga o maestro ao banco. toda chamada leva o dono da tarefa. */
export function portaSupabase(sb: SupabaseClient, usuario: string): Porta {
  const rpc = async (nome: string, args: Record<string, unknown>) => {
    const { data, error } = await sb.rpc(nome, args);
    if (error) throw new Error(`${nome}: ${error.message}`);
    return data;
  };
  const ok = <T>({ data, error }: { data: T | null; error: { message: string } | null }): T => {
    if (error) throw new Error(error.message);
    return data as T;
  };

  return {
    async contexto() {
      const [gasto, perfil] = await Promise.all([
        rpc("gasto_do_mes", { p_usuario: usuario }),
        sb.from("perfis").select("teto_usd").eq("usuario_id", usuario).single().then(ok),
      ]);
      return { gastoUsd: Number(gasto), tetoUsd: Number(perfil.teto_usd) };
    },
    abrir: (t) => rpc("abrir_tarefa", {
      p_usuario: usuario, p_origem: t.origem, p_id_externo: t.idExterno, p_pedido: t.pedido, p_rota: t.rota, p_motivo: t.motivo,
    }),
    ler: async (id) => ok(await sb.from("tarefas").select("id, estado, rota, resposta, erro").eq("id", id).eq("usuario_id", usuario).single()),
    async fila(rota) {
      const linhas = ok(await sb.from("filas").select("modelo_id, modelos(provedor_id, ativo)")
        .eq("usuario_id", usuario).eq("rota", rota).order("posicao")) as unknown as
        { modelo_id: string; modelos: { provedor_id: string; ativo: boolean } }[];
      return linhas.filter((l) => l.modelos.ativo).map((l) => ({ modelo: l.modelo_id, provedor: l.modelos.provedor_id }));
    },
    chave: (provedor) => rpc("ler_chave", { p_usuario: usuario, p_provedor: provedor }),
    async reservar(tarefa, modelo, u) {
      const r = await rpc("reservar_consumo", {
        p_tarefa: tarefa, p_modelo: modelo, p_entrada: u.entrada, p_saida: u.saida, p_imagens: u.imagens, p_buscas: u.buscas,
      });
      return { ok: r.ok, consumoId: r.consumo_id };
    },
    confirmar: (consumo, u, ms) => rpc("confirmar_consumo", {
      p_consumo: consumo, p_entrada: u.entrada, p_cache: Math.min(u.cache, u.entrada), p_saida: u.saida,
      p_imagens: u.imagens, p_buscas: u.buscas, p_latencia: ms,
    }),
    encerrar: (consumo, estado, erro, ms) => rpc("encerrar_consumo", { p_consumo: consumo, p_estado: estado, p_erro: erro, p_latencia: ms }),
    bloquear: (tarefa, motivo) => rpc("bloquear_tarefa", { p_tarefa: tarefa, p_motivo: motivo }),
    falhar: (tarefa, erro) => rpc("falhar_tarefa", { p_tarefa: tarefa, p_erro: erro }),
    concluir: (tarefa, resposta, extras, acao) => rpc("concluir_tarefa", {
      p_tarefa: tarefa, p_resposta: resposta, p_extras: extras, p_acao: acao?.tipo ?? null, p_proposta: acao?.proposta ?? null,
    }),
    async guardarImagem(tarefa, img) {
      const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[img.tipo];
      if (!ext) throw new Error("tipo de imagem inesperado");
      const caminho = `${usuario}/${tarefa}.${ext}`;
      const { error } = await sb.storage.from("imagens").upload(caminho, Buffer.from(img.base64, "base64"), { contentType: img.tipo });
      if (error) throw new Error(`imagem: ${error.message}`);
      return caminho;
    },
    avisar,
  };
}
