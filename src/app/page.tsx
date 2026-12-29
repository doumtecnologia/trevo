import Link from "next/link";
import { Publica } from "@/componentes/Publica";

export default function Inicio() {
  return (
    <Publica>
      <section className="abertura">
        <h1>a rota certa para cada tarefa.</h1>
        <p>Você escreve o que precisa. O trevo_ escolhe qual das suas IAs resolve melhor, mostra quanto custou e só publica ou agenda com a sua aprovação.</p>
        <div className="acoes"><Link className="principal" href="/demo">ver a demo</Link><Link className="secundario" href="/entrar">entrar</Link></div>
      </section>
      <section className="console" aria-label="exemplo de rotas">
        <header>trevo: ~</header>
        <pre>
          <span className="cifrao">$</span> trevo rotas{"\n"}
          documento sério   claude{"\n"}
          pesquisa rápida   gemini, com fontes{"\n"}
          imagem            gemini{"\n"}
          redes sociais     muse, com aprovação{"\n"}
          agenda            muse, com aprovação{"\n"}
          conta e data      regra local, <span className="ok">custo zero</span>
        </pre>
      </section>
      <section className="colunas">
        <div><h2>suas chaves</h2><p>Você paga direto ao provedor. Sem revenda de tokens, sem licença que prende.</p></div>
        <div><h2>teto de verdade</h2><p>O pior custo é reservado antes de cada chamada. Aviso em 80%, bloqueio em 100%.</p></div>
        <div><h2>a documentação é sua</h2><p>Código aberto, decisões escritas e histórico exportável. Você roda no seu Supabase.</p></div>
      </section>
    </Publica>
  );
}
