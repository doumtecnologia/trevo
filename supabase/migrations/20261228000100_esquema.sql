-- trevo_ · esquema
-- valores monetários em dólar (moeda em que os provedores cobram), 6 casas.

create type public.rota as enum ('local', 'pesquisa', 'imagem', 'documento', 'social', 'agenda');
create type public.estado_tarefa as enum
  ('executando', 'concluida', 'aguardando_aprovacao', 'recusada', 'bloqueada', 'erro');
create type public.estado_consumo as enum ('reservado', 'confirmado', 'incerto', 'liberado');
create type public.estado_aprovacao as enum
  ('pendente', 'aprovada', 'executando', 'executada', 'recusada', 'falhou', 'incerta');

-- catálogo -------------------------------------------------------------------

create table public.provedores (
  id text primary key,
  nome text not null
);

create table public.modelos (
  id text primary key,                       -- mesmo id usado na api do provedor
  provedor_id text not null references public.provedores,
  nome text not null,
  gera_imagem boolean not null default false,
  faz_busca boolean not null default false,
  ativo boolean not null default true
);

-- preço tem vigência: mudou a tabela do provedor, entra uma linha nova.
-- o histórico continua com o preço que valia no dia.
create table public.precos (
  modelo_id text not null references public.modelos,
  vigente_desde date not null,
  entrada_milhao numeric(12,6) not null check (entrada_milhao >= 0),
  cache_milhao numeric(12,6) not null check (cache_milhao >= 0),
  saida_milhao numeric(12,6) not null check (saida_milhao >= 0),
  por_imagem numeric(12,6) not null default 0 check (por_imagem >= 0),
  por_busca numeric(12,6) not null default 0 check (por_busca >= 0),
  fonte text not null,
  primary key (modelo_id, vigente_desde)
);

-- dados da pessoa ------------------------------------------------------------

create table public.perfis (
  usuario_id uuid primary key references auth.users on delete cascade,
  teto_usd numeric(12,6) not null default 10 check (teto_usd >= 0 and teto_usd <= 100000),
  cambio_brl numeric(8,4) check (cambio_brl > 0),   -- só para exibir em reais
  criado_em timestamptz not null default now()
);

-- a chave em si fica no vault. aqui só o ponteiro e o final, para reconhecer.
create table public.chaves (
  usuario_id uuid not null references auth.users on delete cascade,
  provedor_id text not null references public.provedores,
  segredo_id uuid not null,
  final text not null check (char_length(final) <= 4),
  atualizada_em timestamptz not null default now(),
  primary key (usuario_id, provedor_id)
);

create table public.filas (
  usuario_id uuid not null references auth.users on delete cascade,
  rota public.rota not null check (rota <> 'local'),
  posicao smallint not null check (posicao between 1 and 5),
  modelo_id text not null references public.modelos,
  primary key (usuario_id, rota, posicao),
  unique (usuario_id, rota, modelo_id)
);

create table public.tarefas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users on delete cascade,
  origem text not null default 'painel'
    check (origem in ('painel', 'telegram', 'whatsapp', 'agenda')),
  id_externo text check (char_length(id_externo) <= 200),
  pedido text not null check (char_length(pedido) between 1 and 60000),
  rota public.rota not null,
  motivo_rota text not null,
  estado public.estado_tarefa not null default 'executando',
  resposta text,
  extras jsonb not null default '{}'::jsonb,   -- fontes, sugestões de busca, imagem
  erro text,
  criado_em timestamptz not null default now(),
  concluido_em timestamptz,
  unique (usuario_id, origem, id_externo)      -- mensagem repetida não gera custo novo
);
create index tarefas_usuario_criado on public.tarefas (usuario_id, criado_em desc);

-- uma linha por tentativa: o fallback também aparece na conta.
create table public.consumos (
  id uuid primary key default gen_random_uuid(),
  tarefa_id uuid not null references public.tarefas on delete cascade,
  usuario_id uuid not null references auth.users on delete cascade,
  provedor_id text not null references public.provedores,
  modelo_id text not null references public.modelos,
  estado public.estado_consumo not null default 'reservado',
  tokens_entrada integer not null default 0 check (tokens_entrada >= 0),
  tokens_cache integer not null default 0 check (tokens_cache >= 0),
  tokens_saida integer not null default 0 check (tokens_saida >= 0),
  imagens integer not null default 0 check (imagens >= 0),
  buscas integer not null default 0 check (buscas >= 0),
  custo_usd numeric(12,6) not null default 0 check (custo_usd >= 0),
  latencia_ms integer check (latencia_ms >= 0),
  erro text,
  criado_em timestamptz not null default now()
);
create index consumos_usuario_criado on public.consumos (usuario_id, criado_em desc);
create index consumos_tarefa on public.consumos (tarefa_id);

create table public.aprovacoes (
  id uuid primary key default gen_random_uuid(),
  tarefa_id uuid not null unique references public.tarefas on delete cascade,
  usuario_id uuid not null references auth.users on delete cascade,
  acao text not null check (acao in ('publicar', 'agendar')),
  proposta jsonb not null,          -- o que a ia sugeriu
  conteudo jsonb,                   -- o que a pessoa aprovou, com as edições dela
  estado public.estado_aprovacao not null default 'pendente',
  decidida_em timestamptz,
  executada_em timestamptz,
  referencia text,
  erro text,
  criado_em timestamptz not null default now(),
  -- nada sai de "pendente" para a execução sem uma decisão registrada
  check (estado = 'pendente' or decidida_em is not null),
  check (estado in ('pendente', 'recusada') or conteudo is not null)
);
create index aprovacoes_usuario on public.aprovacoes (usuario_id, criado_em desc);

create table public.alertas (
  usuario_id uuid not null references auth.users on delete cascade,
  mes date not null,
  tipo text not null check (tipo in ('oitenta', 'teto')),
  gasto_usd numeric(12,6) not null,
  teto_usd numeric(12,6) not null,
  criado_em timestamptz not null default now(),
  primary key (usuario_id, mes, tipo)
);
