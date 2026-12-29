import type { Metadata } from "next";
import { Publica } from "@/componentes/Publica";
import { FormEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "entrar" };
export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <Publica>
      <section className="estreita">
        <h1>entrar.</h1>
        {erro && <p className="erro" role="alert">não deu para entrar com esse link. ele vale uma vez e só abre no navegador em que foi pedido. peça outro ou use a senha.</p>}
        <FormEntrar />
      </section>
    </Publica>
  );
}
