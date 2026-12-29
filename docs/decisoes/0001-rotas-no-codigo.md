# 0001 · regras de rota no código, não no n8n

28/12/2026 · aceita

## contexto

O briefing pede que o n8n classifique e roteie, e também que as regras de rota tenham testes.

## decisão

A classificação, o fallback e a chamada às IAs ficam em TypeScript, no projeto. O n8n cuida das pontas: recebe mensagens, publica, agenda e avisa.

## consequências

As regras têm teste, revisão e histórico no git, e valem igual no painel e nas mensagens. O painel funciona sem o n8n, menos para publicar e agendar. Em troca, mudar uma regra exige publicar uma versão nova.
