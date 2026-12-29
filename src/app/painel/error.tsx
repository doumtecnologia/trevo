"use client";
export default function Falha({ reset }: { reset: () => void }) {
  return <main className="pagina"><h1>o painel não abriu.</h1><p>Não deu para ler os seus dados agora. Suas tarefas continuam guardadas.</p><button className="principal" onClick={reset}>tentar de novo</button></main>;
}
