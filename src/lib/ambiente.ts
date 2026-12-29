import "server-only";

function exigir(nome: string): string {
  const v = process.env[nome];
  if (!v) throw new Error(`falta a variável de ambiente ${nome}`);
  return v;
}

export const ambiente = {
  supabaseUrl: () => exigir("SUPABASE_URL"),
  supabasePublica: () => exigir("SUPABASE_PUBLISHABLE_KEY"),
  supabaseSecreta: () => exigir("SUPABASE_SECRET_KEY"),
  site: () => exigir("TREVO_URL").replace(/\/$/, ""),
  /** quem é o dono das tarefas que chegam pelo n8n */
  dono: () => exigir("TREVO_DONO_ID"),
  /** n8n → trevo */
  tokenEntrada: () => exigir("TREVO_TOKEN_ENTRADA"),
  /** trevo → n8n */
  tokenSaida: () => exigir("N8N_TOKEN_SAIDA"),
  webhookAcao: () => process.env.N8N_WEBHOOK_ACAO || null,
  webhookAviso: () => process.env.N8N_WEBHOOK_AVISO || null,
};
