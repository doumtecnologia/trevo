-- trevo_ · regras de negócio
-- funções "servidor" só rodam com a chave secreta. funções "pessoa" usam auth.uid().

-- mês corrente no fuso de são paulo
create function public.inicio_do_mes(p_em timestamptz default now())
returns timestamptz language sql stable set search_path = '' as $$
  select date_trunc('month', p_em at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
$$;

-- custo pela tabela vigente no dia. tokens de cache fazem parte dos de entrada.
create function public.calcular_custo(
  p_modelo text, p_entrada integer, p_cache integer, p_saida integer,
  p_imagens integer default 0, p_buscas integer default 0, p_em timestamptz default now()
) returns numeric language plpgsql stable set search_path = '' as $$
declare v public.precos;
begin
  if p_cache > p_entrada then
    raise exception 'tokens de cache não podem passar dos de entrada';
  end if;
  select * into v from public.precos
   where modelo_id = p_modelo
     and vigente_desde <= (p_em at time zone 'America/Sao_Paulo')::date
   order by vigente_desde desc limit 1;
  if not found then raise exception 'sem preço vigente para %', p_modelo; end if;
  return round((
      (p_entrada - p_cache) * v.entrada_milhao
    + p_cache * v.cache_milhao
    + p_saida * v.saida_milhao) / 1000000
    + p_imagens * v.por_imagem
    + p_buscas * v.por_busca, 6);
end $$;

-- reservado e incerto contam: na dúvida, o dinheiro já saiu.
create function public.gasto_do_mes(p_usuario uuid)
returns numeric language sql stable set search_path = '' as $$
  select coalesce(sum(custo_usd), 0)::numeric(12,6) from public.consumos
   where usuario_id = p_usuario and estado <> 'liberado'
     and criado_em >= public.inicio_do_mes()
$$;

create function public.registrar_alerta(p_usuario uuid, p_tipo text, p_gasto numeric, p_teto numeric)
returns boolean language plpgsql set search_path = '' as $$
begin
  insert into public.alertas (usuario_id, mes, tipo, gasto_usd, teto_usd)
  values (p_usuario, (now() at time zone 'America/Sao_Paulo')::date
          - (extract(day from now() at time zone 'America/Sao_Paulo')::int - 1),
          p_tipo, p_gasto, p_teto)
  on conflict do nothing;
  return found;   -- true só na primeira vez do mês
end $$;

-- servidor: teto ---------------------------------------------------------------

-- reserva o pior caso ANTES da chamada. o "for update" enfileira tarefas simultâneas,
-- então duas não passam juntas pelo mesmo resto de saldo.
create function public.reservar_consumo(
  p_tarefa uuid, p_modelo text, p_entrada integer, p_saida integer,
  p_imagens integer default 0, p_buscas integer default 0
) returns jsonb language plpgsql set search_path = '' as $$
declare
  v_usuario uuid; v_teto numeric; v_gasto numeric; v_custo numeric; v_id uuid; v_provedor text;
begin
  select usuario_id into strict v_usuario from public.tarefas where id = p_tarefa and estado = 'executando';
  select provedor_id into strict v_provedor from public.modelos where id = p_modelo and ativo;
  select teto_usd into strict v_teto from public.perfis where usuario_id = v_usuario for update;

  v_gasto := public.gasto_do_mes(v_usuario);
  v_custo := public.calcular_custo(p_modelo, p_entrada, 0, p_saida, p_imagens, p_buscas);

  if v_gasto + v_custo > v_teto then
    return jsonb_build_object('ok', false, 'gasto_usd', v_gasto, 'teto_usd', v_teto, 'previsto_usd', v_custo);
  end if;

  insert into public.consumos (tarefa_id, usuario_id, provedor_id, modelo_id, tokens_entrada, tokens_saida, imagens, buscas, custo_usd)
  values (p_tarefa, v_usuario, v_provedor, p_modelo, p_entrada, p_saida, p_imagens, p_buscas, v_custo)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'consumo_id', v_id, 'previsto_usd', v_custo);
end $$;

-- troca a reserva pelo uso real e devolve o alerta de 80%, se for a primeira vez no mês.
create function public.confirmar_consumo(
  p_consumo uuid, p_entrada integer, p_cache integer, p_saida integer,
  p_imagens integer, p_buscas integer, p_latencia integer
) returns jsonb language plpgsql set search_path = '' as $$
declare c public.consumos; v_teto numeric; v_gasto numeric; v_custo numeric; v_alerta text;
begin
  select * into strict c from public.consumos where id = p_consumo for update;
  if c.estado <> 'reservado' then raise exception 'consumo já encerrado'; end if;
  v_custo := public.calcular_custo(c.modelo_id, p_entrada, p_cache, p_saida, p_imagens, p_buscas, c.criado_em);
  update public.consumos set estado = 'confirmado', tokens_entrada = p_entrada, tokens_cache = p_cache,
    tokens_saida = p_saida, imagens = p_imagens, buscas = p_buscas, custo_usd = v_custo, latencia_ms = p_latencia
   where id = p_consumo;

  select teto_usd into v_teto from public.perfis where usuario_id = c.usuario_id;
  v_gasto := public.gasto_do_mes(c.usuario_id);
  if v_teto > 0 and v_gasto >= v_teto * 0.8
     and public.registrar_alerta(c.usuario_id, 'oitenta', v_gasto, v_teto) then
    v_alerta := 'oitenta';
  end if;
  return jsonb_build_object('custo_usd', v_custo, 'gasto_usd', v_gasto, 'teto_usd', v_teto, 'alerta', v_alerta);
end $$;

-- "liberado": o provedor recusou, não cobrou. "incerto": não respondeu, pode ter cobrado.
create function public.encerrar_consumo(p_consumo uuid, p_estado public.estado_consumo, p_erro text, p_latencia integer)
returns void language plpgsql set search_path = '' as $$
begin
  if p_estado not in ('liberado', 'incerto') then raise exception 'estado inválido'; end if;
  update public.consumos set estado = p_estado, erro = left(p_erro, 500), latencia_ms = p_latencia
   where id = p_consumo and estado = 'reservado';
  if not found then raise exception 'consumo já encerrado'; end if;
end $$;

create function public.bloquear_tarefa(p_tarefa uuid, p_motivo text)
returns boolean language plpgsql set search_path = '' as $$
declare v_usuario uuid; v_teto numeric;
begin
  update public.tarefas set estado = 'bloqueada', erro = p_motivo, concluido_em = now()
   where id = p_tarefa and estado = 'executando' returning usuario_id into strict v_usuario;
  select teto_usd into v_teto from public.perfis where usuario_id = v_usuario;
  return public.registrar_alerta(v_usuario, 'teto', public.gasto_do_mes(v_usuario), v_teto);
end $$;

-- servidor: tarefas --------------------------------------------------------------

-- mesma mensagem duas vezes (o webhook repetiu) devolve a tarefa original, sem gastar.
create function public.abrir_tarefa(
  p_usuario uuid, p_origem text, p_id_externo text, p_pedido text, p_rota public.rota, p_motivo text
) returns jsonb language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  -- o que ficou aberto por queda do servidor vira erro; o custo fica como incerto.
  update public.consumos set estado = 'incerto', erro = 'execução interrompida'
   where usuario_id = p_usuario and estado = 'reservado' and criado_em < now() - interval '15 minutes';
  update public.tarefas set estado = 'erro', erro = 'execução interrompida', concluido_em = now()
   where usuario_id = p_usuario and estado = 'executando' and criado_em < now() - interval '15 minutes';
  update public.aprovacoes set estado = 'incerta', erro = 'execução interrompida; confira no destino'
   where usuario_id = p_usuario and estado = 'executando' and decidida_em < now() - interval '15 minutes';

  insert into public.tarefas (usuario_id, origem, id_externo, pedido, rota, motivo_rota)
  values (p_usuario, p_origem, p_id_externo, p_pedido, p_rota, p_motivo)
  on conflict (usuario_id, origem, id_externo) do nothing returning id into v_id;
  if v_id is not null then return jsonb_build_object('id', v_id, 'nova', true); end if;
  select id into strict v_id from public.tarefas
   where usuario_id = p_usuario and origem = p_origem and id_externo = p_id_externo;
  return jsonb_build_object('id', v_id, 'nova', false);
end $$;

-- com p_acao, a tarefa para e espera a pessoa. sem p_acao, termina aqui.
create function public.concluir_tarefa(
  p_tarefa uuid, p_resposta text, p_extras jsonb default '{}'::jsonb,
  p_acao text default null, p_proposta jsonb default null
) returns void language plpgsql set search_path = '' as $$
declare v_usuario uuid;
begin
  update public.tarefas set resposta = p_resposta, extras = coalesce(p_extras, '{}'::jsonb),
    estado = case when p_acao is null then 'concluida' else 'aguardando_aprovacao' end::public.estado_tarefa,
    concluido_em = case when p_acao is null then now() end
   where id = p_tarefa and estado = 'executando' returning usuario_id into strict v_usuario;
  if p_acao is not null then
    insert into public.aprovacoes (tarefa_id, usuario_id, acao, proposta)
    values (p_tarefa, v_usuario, p_acao, p_proposta);
  end if;
end $$;

create function public.falhar_tarefa(p_tarefa uuid, p_erro text)
returns void language sql set search_path = '' as $$
  update public.tarefas set estado = 'erro', erro = left(p_erro, 1000), concluido_em = now()
   where id = p_tarefa and estado = 'executando'
$$;

-- servidor: execução do que foi aprovado -------------------------------------------

-- só anda se estiver "aprovada", e só uma vez.
create function public.iniciar_acao(p_aprovacao uuid)
returns public.aprovacoes language plpgsql set search_path = '' as $$
declare a public.aprovacoes;
begin
  update public.aprovacoes set estado = 'executando'
   where id = p_aprovacao and estado = 'aprovada' returning * into a;
  if not found then raise exception 'ação não está aprovada'; end if;
  return a;
end $$;

create function public.encerrar_acao(p_aprovacao uuid, p_estado public.estado_aprovacao, p_referencia text, p_erro text)
returns void language plpgsql set search_path = '' as $$
declare v_tarefa uuid;
begin
  if p_estado not in ('executada', 'falhou', 'incerta') then raise exception 'estado inválido'; end if;
  update public.aprovacoes set estado = p_estado, referencia = left(p_referencia, 500), erro = left(p_erro, 500),
    executada_em = case when p_estado = 'executada' then now() end
   where id = p_aprovacao and estado = 'executando' returning tarefa_id into v_tarefa;
  if not found then raise exception 'ação não está em execução'; end if;
  update public.tarefas set estado = case when p_estado = 'executada' then 'concluida' else 'erro' end::public.estado_tarefa,
    erro = p_erro, concluido_em = now() where id = v_tarefa;
end $$;

-- servidor: chaves -------------------------------------------------------------------

create function public.ler_chave(p_usuario uuid, p_provedor text)
returns text language sql stable security definer set search_path = '' as $$
  select s.decrypted_secret from public.chaves c
    join vault.decrypted_secrets s on s.id = c.segredo_id
   where c.usuario_id = p_usuario and c.provedor_id = p_provedor
$$;

-- pessoa -----------------------------------------------------------------------------

create function public.exigir_pessoa() returns uuid language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'entre na sua conta' using errcode = '42501'; end if;
  return v;
end $$;

-- total do mês somado no banco: a tela não depende de quantas linhas ela carregou.
create function public.meu_gasto() returns numeric
language sql stable security definer set search_path = '' as $$
  select public.gasto_do_mes(public.exigir_pessoa())
$$;

create function public.guardar_chave(p_provedor text, p_chave text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_usuario uuid := public.exigir_pessoa(); v_segredo uuid; v_chave text := btrim(p_chave);
begin
  if char_length(v_chave) not between 20 and 500 or v_chave ~ '\s' then
    raise exception 'chave em formato inválido';
  end if;
  select segredo_id into v_segredo from public.chaves
   where usuario_id = v_usuario and provedor_id = p_provedor for update;
  if found then
    perform vault.update_secret(v_segredo, v_chave);
    update public.chaves set final = right(v_chave, 4), atualizada_em = now()
     where usuario_id = v_usuario and provedor_id = p_provedor;
  else
    v_segredo := vault.create_secret(v_chave, 'trevo:' || v_usuario || ':' || p_provedor, 'chave de api do trevo_');
    insert into public.chaves (usuario_id, provedor_id, segredo_id, final)
    values (v_usuario, p_provedor, v_segredo, right(v_chave, 4));
  end if;
end $$;

create function public.remover_chave(p_provedor text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.chaves where usuario_id = public.exigir_pessoa() and provedor_id = p_provedor;
end $$;

-- apagar a linha (ou a conta inteira) apaga o segredo do vault junto.
create function public.apagar_segredo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where id = old.segredo_id;
  return old;
end $$;
create trigger chaves_apagar_segredo after delete on public.chaves
  for each row execute function public.apagar_segredo();

create function public.definir_limites(p_teto numeric, p_cambio numeric default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.perfis set teto_usd = p_teto, cambio_brl = p_cambio where usuario_id = public.exigir_pessoa();
end $$;

create function public.definir_fila(p_rota public.rota, p_modelos text[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_usuario uuid := public.exigir_pessoa();
begin
  if coalesce(array_length(p_modelos, 1), 0) not between 1 and 5 then
    raise exception 'a fila precisa de 1 a 5 modelos';
  end if;
  if exists (
    select 1 from unnest(p_modelos) as f(id) left join public.modelos m on m.id = f.id and m.ativo
     where m.id is null
        or m.gera_imagem <> (p_rota = 'imagem')
        or (p_rota = 'pesquisa' and not m.faz_busca)
  ) then raise exception 'há modelo que não serve para esta rota'; end if;
  delete from public.filas where usuario_id = v_usuario and rota = p_rota;
  insert into public.filas (usuario_id, rota, posicao, modelo_id)
  select v_usuario, p_rota, f.n, f.id from unnest(p_modelos) with ordinality as f(id, n);
end $$;

-- a única porta de saída de "pendente". exige a pessoa logada no painel.
create function public.decidir_aprovacao(p_aprovacao uuid, p_aprovar boolean, p_conteudo jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.aprovacoes; v jsonb;
begin
  select * into a from public.aprovacoes
   where id = p_aprovacao and usuario_id = public.exigir_pessoa() for update;
  if not found then raise exception 'aprovação não encontrada'; end if;
  if a.estado <> 'pendente' then raise exception 'essa ação já foi decidida'; end if;

  if not p_aprovar then
    update public.aprovacoes set estado = 'recusada', decidida_em = now() where id = a.id;
    update public.tarefas set estado = 'recusada', concluido_em = now() where id = a.tarefa_id;
    return;
  end if;

  v := coalesce(p_conteudo, a.proposta);
  if a.acao = 'publicar' then
    if coalesce(btrim(v->>'texto'), '') = '' then raise exception 'o texto está vazio'; end if;
    v := jsonb_build_object('texto', v->>'texto');
  else
    if coalesce(btrim(v->>'titulo'), '') = '' then raise exception 'falta o título'; end if;
    if (v->>'fim')::timestamptz <= (v->>'inicio')::timestamptz
       or (v->>'fim') is null or (v->>'inicio') is null then
      raise exception 'o fim precisa ser depois do início';
    end if;
    v := jsonb_build_object('titulo', v->>'titulo', 'inicio', v->>'inicio', 'fim', v->>'fim',
                            'local', coalesce(v->>'local', ''), 'descricao', coalesce(v->>'descricao', ''));
  end if;
  update public.aprovacoes set estado = 'aprovada', decidida_em = now(), conteudo = v where id = a.id;
end $$;

-- conta nova: perfil e filas padrão ------------------------------------------------

create function public.preparar_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (usuario_id) values (new.id);
  insert into public.filas (usuario_id, rota, posicao, modelo_id) values
    (new.id, 'documento', 1, 'claude-opus-5-6'),
    (new.id, 'documento', 2, 'claude-sonnet-5-6'),
    (new.id, 'pesquisa',  1, 'gemini-3.8-flash'),
    (new.id, 'pesquisa',  2, 'gemini-3.5-flash-lite'),
    (new.id, 'imagem',    1, 'gemini-3.1-flash-image'),
    (new.id, 'imagem',    2, 'gemini-3.1-flash-lite-image'),
    (new.id, 'social',    1, 'muse-spark-1.3'),
    (new.id, 'social',    2, 'gemini-3.8-flash'),
    (new.id, 'agenda',    1, 'muse-spark-1.3'),
    (new.id, 'agenda',    2, 'gemini-3.8-flash');
  return new;
end $$;
create trigger trevo_preparar_conta after insert on auth.users
  for each row execute function public.preparar_conta();
