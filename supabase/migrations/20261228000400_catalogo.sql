-- trevo_ · catálogo de modelos e preços (us$ por milhão de tokens)
-- conferido em 28/12/2026. mudou o preço? nova migração com nova vigência, sem editar esta.

insert into public.provedores (id, nome) values
  ('claude', 'Claude'), ('gemini', 'Gemini'), ('muse', 'Muse');

insert into public.modelos (id, provedor_id, nome, gera_imagem, faz_busca) values
  ('claude-opus-5-6',             'claude', 'Claude Opus 5.6',        false, false),
  ('claude-sonnet-5-6',           'claude', 'Claude Sonnet 5.6',      false, false),
  ('gemini-3.8-flash',            'gemini', 'Gemini 3.8 Flash',       false, true),
  ('gemini-3.5-flash-lite',       'gemini', 'Gemini 3.5 Flash-Lite',  false, true),
  ('gemini-3.1-flash-image',      'gemini', 'Gemini 3.1 Flash Image', true,  false),
  ('gemini-3.1-flash-lite-image', 'gemini', 'Gemini 3.1 Flash-Lite Image', true, false),
  ('muse-spark-1.3',              'muse',   'Muse Spark 1.3',         false, false);

insert into public.precos (modelo_id, vigente_desde, entrada_milhao, cache_milhao, saida_milhao, por_imagem, por_busca, fonte) values
  ('claude-opus-5-6',             '2026-12-21', 4.00, 0.20,  20.00, 0,      0,     'https://platform.claude.com/docs/en/about-claude/pricing'),
  ('claude-sonnet-5-6',           '2026-12-21', 2.00, 0.10,  10.00, 0,      0,     'https://platform.claude.com/docs/en/about-claude/pricing'),
  -- preço promocional até 31/12/2026; dobra em 01/01/2027
  ('gemini-3.8-flash',            '2026-12-01', 0.75, 0.075,  3.75, 0,      0.014, 'https://aistudio.google.com/docs/pricing'),
  ('gemini-3.8-flash',            '2027-01-01', 1.50, 0.15,   7.50, 0,      0.014, 'https://aistudio.google.com/docs/pricing'),
  ('gemini-3.5-flash-lite',       '2026-12-01', 0.30, 0.03,   2.50, 0,      0.014, 'https://aistudio.google.com/docs/pricing'),
  -- imagem em 1k. desconto de cache não é aplicado (cobra como entrada cheia, para cima)
  ('gemini-3.1-flash-image',      '2026-12-01', 0.50, 0.50,   3.00, 0.067,  0.014, 'https://aistudio.google.com/docs/pricing'),
  ('gemini-3.1-flash-lite-image', '2026-12-01', 0.25, 0.25,   1.50, 0.0336, 0.014, 'https://aistudio.google.com/docs/pricing'),
  ('muse-spark-1.3',              '2026-12-01', 1.25, 0.15,   4.25, 0,      0,     'https://dev.meta.ai/docs/pricing-rate-limits');
