-- trevo_ · acesso
-- a pessoa lê só o que é dela e nunca escreve direto: toda mudança passa por função.

do $$ declare t text; begin
  foreach t in array array['provedores','modelos','precos','perfis','chaves','filas',
                           'tarefas','consumos','aprovacoes','alertas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['provedores','modelos','precos'] loop
    execute format('create policy "catálogo visível" on public.%I for select to authenticated using (true)', t);
  end loop;
  foreach t in array array['perfis','chaves','filas','tarefas','consumos','aprovacoes','alertas'] loop
    execute format('create policy "só o que é seu" on public.%I for select to authenticated using (usuario_id = (select auth.uid()))', t);
  end loop;
end $$;

-- o ponteiro do segredo não interessa ao navegador
revoke select on public.chaves from authenticated;
grant select (usuario_id, provedor_id, final, atualizada_em) on public.chaves to authenticated;

-- no postgres toda função nasce pública. fecha tudo e abre uma a uma.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function
  public.meu_gasto(),
  public.guardar_chave(text, text),
  public.remover_chave(text),
  public.definir_limites(numeric, numeric),
  public.definir_fila(public.rota, text[]),
  public.decidir_aprovacao(uuid, boolean, jsonb)
to authenticated;

-- imagens geradas: bucket privado, uma pasta por pessoa. só o servidor grava.
insert into storage.buckets (id, name, public) values ('imagens', 'imagens', false) on conflict do nothing;
create policy "trevo: só as suas imagens" on storage.objects for select to authenticated
  using (bucket_id = 'imagens' and (storage.foldername(name))[1] = (select auth.uid())::text);
