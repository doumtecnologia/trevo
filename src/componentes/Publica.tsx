import Link from "next/link";
import { Marca } from "./Marca";

export function Publica({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="pagina">
        <header><Link href="/" aria-label="trevo_, início" className="marca"><Marca /></Link><Link href="/entrar">entrar</Link></header>
        <main>{children}</main>
      </div>
      <footer className="rodape"><span>simples. funcional. livre.</span><span><Link href="/privacidade">privacidade</Link> · <a href="https://doumtecnologia.com.br">doum tecnologia</a></span></footer>
    </>
  );
}
