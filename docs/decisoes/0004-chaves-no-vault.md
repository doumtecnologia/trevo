# 0004 · chaves no supabase vault

28/12/2026 · aceita

## contexto

São as chaves da pessoa: vazamento vira conta para ela pagar.

## decisão

A chave entra por função e vai direto ao Vault. Só a função `ler_chave`, liberada apenas para a chave secreta do servidor, devolve o valor. Ela não passa pelo n8n. Apagar a chave ou a conta apaga o segredo.

## consequências

Quem tiver a `SUPABASE_SECRET_KEY` lê tudo. Ela só pode existir nas variáveis de ambiente do servidor.
