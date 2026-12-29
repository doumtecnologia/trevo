export const ROTAS = ["local", "pesquisa", "imagem", "documento", "social", "agenda"] as const;
export type Rota = (typeof ROTAS)[number];
export type RotaComIA = Exclude<Rota, "local">;
export type Origem = "painel" | "telegram" | "whatsapp" | "agenda";

export type EstadoTarefa =
  | "executando" | "concluida" | "aguardando_aprovacao" | "recusada" | "bloqueada" | "erro";

export interface Uso {
  /** inclui os tokens lidos do cache */
  entrada: number;
  cache: number;
  saida: number;
  imagens: number;
  buscas: number;
}

export interface Preco {
  modelo_id: string;
  vigente_desde: string;
  entrada_milhao: number;
  cache_milhao: number;
  saida_milhao: number;
  por_imagem: number;
  por_busca: number;
}

export interface Modelo {
  id: string;
  provedor_id: string;
  nome: string;
  gera_imagem: boolean;
  faz_busca: boolean;
}

export interface Fonte { titulo: string; url: string }

export interface Extras {
  fontes?: Fonte[];
  /** html de sugestões que o google exige exibir junto da resposta com busca */
  sugestoes_html?: string;
  /** caminho no bucket privado */
  imagem?: string;
  /** endereço temporário, preenchido na leitura */
  imagem_url?: string;
}

export interface PropostaPublicar { texto: string }
export interface PropostaAgendar {
  titulo: string;
  /** ISO 8601 com fuso */
  inicio: string;
  fim: string;
  local: string;
  descricao: string;
}
export type Proposta = PropostaPublicar | PropostaAgendar;

export interface Consumo {
  id: string;
  tarefa_id: string;
  provedor_id: string;
  modelo_id: string;
  estado: "reservado" | "confirmado" | "incerto" | "liberado";
  tokens_entrada: number;
  tokens_cache: number;
  tokens_saida: number;
  imagens: number;
  buscas: number;
  custo_usd: number;
  latencia_ms: number | null;
  erro: string | null;
  criado_em: string;
}

export interface Aprovacao {
  id: string;
  tarefa_id: string;
  acao: "publicar" | "agendar";
  proposta: Proposta;
  conteudo: Proposta | null;
  estado: "pendente" | "aprovada" | "executando" | "executada" | "recusada" | "falhou" | "incerta";
  decidida_em: string | null;
  referencia: string | null;
  erro: string | null;
  criado_em: string;
}

export interface Tarefa {
  id: string;
  origem: Origem;
  pedido: string;
  rota: Rota;
  motivo_rota: string;
  estado: EstadoTarefa;
  resposta: string | null;
  extras: Extras;
  erro: string | null;
  criado_em: string;
  consumos: Consumo[];
  aprovacao: Aprovacao | null;
}

export interface Chave { provedor_id: string; final: string; atualizada_em: string }

export interface DadosPainel {
  tarefas: Tarefa[];
  /** gasto do mês calculado pelo banco, não pela lista exibida */
  gasto_usd: number;
  consumo_mes: Consumo[];
  teto_usd: number;
  cambio_brl: number | null;
  provedores: { id: string; nome: string }[];
  modelos: Modelo[];
  precos: Preco[];
  chaves: Chave[];
  filas: Record<RotaComIA, string[]>;
}
