import { estimar } from "./custo";
import { instrucoes, lerProposta } from "./instrucoes";
import { ErroProvedor, PROVEDORES, type Pedido, type Resposta } from "./provedores";
import { classificar, tentaProximo } from "./rotas";
import type { EstadoTarefa, Extras, Origem, Proposta, Rota, RotaComIA, Uso } from "./tipos";

/** tudo o que o maestro precisa do mundo. nos testes, vira uma versão em memória. */
export interface Porta {
  contexto(): Promise<{ gastoUsd: number; tetoUsd: number }>;
  abrir(t: { origem: Origem; idExterno: string | null; pedido: string; rota: Rota; motivo: string }): Promise<{ id: string; nova: boolean }>;
  ler(id: string): Promise<Resultado>;
  fila(rota: RotaComIA): Promise<{ modelo: string; provedor: string }[]>;
  chave(provedor: string): Promise<string | null>;
  reservar(tarefa: string, modelo: string, uso: Uso): Promise<{ ok: boolean; consumoId?: string }>;
  confirmar(consumo: string, uso: Uso, latenciaMs: number): Promise<{ alerta: string | null }>;
  encerrar(consumo: string, estado: "liberado" | "incerto", erro: string, latenciaMs: number): Promise<void>;
  bloquear(tarefa: string, motivo: string): Promise<boolean>;
  falhar(tarefa: string, erro: string): Promise<void>;
  concluir(tarefa: string, resposta: string, extras: Extras, acao?: { tipo: "publicar" | "agendar"; proposta: Proposta }): Promise<void>;
  guardarImagem(tarefa: string, imagem: { base64: string; tipo: string }): Promise<string>;
  avisar(tipo: "oitenta" | "teto" | "aprovacao"): Promise<void>;
  chamar?(provedor: string, p: Pedido): Promise<Resposta>;
}

export interface Resultado { id: string; estado: EstadoTarefa; rota: Rota; resposta: string | null; erro: string | null }

export interface Entrada { pedido: string; origem: Origem; idExterno?: string | null; rota?: RotaComIA }

export async function processar(e: Entrada, porta: Porta, agora = new Date()): Promise<Resultado> {
  const ctx = await porta.contexto();
  const d = e.rota
    ? { rota: e.rota as Rota, motivo: "você escolheu", pedido: e.pedido.trim(), local: undefined }
    : classificar(e.pedido, { agora, ...ctx });

  const { id, nova } = await porta.abrir({
    origem: e.origem, idExterno: e.idExterno ?? null, pedido: d.pedido, rota: d.rota, motivo: d.motivo,
  });
  if (!nova) return porta.ler(id);

  try {
    if (d.rota === "local") await porta.concluir(id, d.local!, {});
    else await executar(id, d.rota, d.pedido, porta, agora);
  } catch (erro) {
    console.error("trevo: falha inesperada", { tarefa: id, erro: (erro as Error).message });
    await porta.falhar(id, "falha interna; veja o log do servidor");
  }
  return porta.ler(id);
}

async function executar(id: string, rota: RotaComIA, pedido: string, porta: Porta, agora: Date) {
  const fila = await porta.fila(rota);
  const uso = estimar(rota, pedido);
  const falhas: string[] = [];
  let soTeto = true;

  for (const { modelo, provedor } of fila) {
    const chave = await porta.chave(provedor);
    if (!chave) { falhas.push(`${modelo}: sem chave conectada`); soTeto = false; continue; }

    const reserva = await porta.reservar(id, modelo, uso);
    if (!reserva.ok) { falhas.push(`${modelo}: não cabe no teto`); continue; }
    soTeto = false;

    const inicio = performance.now();
    const passou = () => Math.round(performance.now() - inicio);
    let r: Resposta;
    try {
      r = await (porta.chamar ?? ((p, x) => PROVEDORES[p]!(x)))(provedor, { modelo, rota, pedido, chave, instrucoes: instrucoes(rota, agora) });
    } catch (erro) {
      const f = erro instanceof ErroProvedor ? erro : new ErroProvedor("provedor", "resposta em formato inesperado", true);
      await porta.encerrar(reserva.consumoId!, f.incerto ? "incerto" : "liberado", f.message, passou());
      falhas.push(`${modelo}: ${f.message}`);
      if (!tentaProximo(f.falha)) break;
      continue;
    }

    const { alerta } = await porta.confirmar(reserva.consumoId!, r.uso, passou());
    if (alerta) await porta.avisar("oitenta");

    // respondeu e cobrou, mas veio vazio (filtro do provedor, por exemplo): tenta o próximo
    if (rota === "imagem" ? !r.imagem : !r.texto.trim()) { falhas.push(`${modelo}: resposta vazia`); continue; }
    return entregar(id, rota, r, porta);
  }

  if (fila.length && soTeto) {
    if (await porta.bloquear(id, "o teto do mês não comporta esta tarefa")) await porta.avisar("teto");
  } else {
    await porta.falhar(id, falhas.join(" · ") || "a rota está sem modelo na fila");
  }
}

async function entregar(id: string, rota: RotaComIA, r: Resposta, porta: Porta) {
  if (rota === "social" || rota === "agenda") {
    const p = lerProposta(rota, r.texto);
    if ("falta" in p) return porta.concluir(id, `Faltou informação: ${p.falta}`, {});
    await porta.concluir(id, rota === "social" ? r.texto.trim() : "Compromisso pronto para conferir.", {},
      { tipo: rota === "social" ? "publicar" : "agendar", proposta: p.proposta });
    return porta.avisar("aprovacao");
  }
  const extras: Extras = {};
  if (r.fontes?.length) extras.fontes = r.fontes;
  if (r.sugestoesHtml) extras.sugestoes_html = r.sugestoesHtml;
  if (r.imagem) extras.imagem = await porta.guardarImagem(id, r.imagem);
  await porta.concluir(id, r.texto.trim() || "Imagem pronta.", extras);
}
