# fluxos do n8n

Os arquivos não têm nenhum endereço, ID ou credencial real. Importe cada um, troque os marcadores em MAIÚSCULAS e só então ative.

| fluxo | faz o quê |
|---|---|
| `01-entrada-telegram` | mensagem sua vira tarefa e a resposta volta no chat |
| `02-entrada-whatsapp` | o mesmo, pela API oficial do WhatsApp |
| `03-entrada-agenda` | evento "trevo: ..." vira tarefa na hora marcada |
| `04-acao-aprovada` | publica no Facebook ou cria no Google Agenda o que você aprovou |
| `05-avisos` | teto em 80%, teto atingido e ação esperando você |

Para começar, bastam o 04 e o 05.

## credenciais

| nome no fluxo | tipo no n8n | valor |
|---|---|---|
| trevo entrada | Header Auth | nome `Authorization`, valor `Bearer ` + `TREVO_TOKEN_ENTRADA` |
| trevo saída | Header Auth | nome `Authorization`, valor `Bearer ` + `N8N_TOKEN_SAIDA` |
| telegram | Telegram API | token do seu bot |
| whatsapp, whatsapp gatilho | WhatsApp API e WhatsApp Trigger API | conta da Meta |
| google agenda | Google Calendar OAuth2 | conta que recebe os compromissos |
| facebook | Facebook Graph API | token da página, com permissão para publicar |

Depois de ativar o 04 e o 05, copie as URLs **de produção** dos webhooks para `N8N_WEBHOOK_ACAO` e `N8N_WEBHOOK_AVISO`.

## cuidados

- O filtro **sou eu** (01 e 02) impede que outra pessoa gaste o seu saldo. Não ative sem preencher.
- Não ligue nova tentativa automática no 04. Se o destino demorar, repetir pode publicar duas vezes; o painel marca como "incerta" para você conferir.
- Os fluxos não guardam execuções que deram certo, para o conteúdo não ficar em dois lugares. As que falham ficam guardadas para diagnóstico.
