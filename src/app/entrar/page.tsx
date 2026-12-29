import type { Metadata } from "next";
import { Publica } from "@/componentes/Publica";
import { FormEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "entrar" };
export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <Publica>
      <section className="estreita">
        <h1>entre sem senha.</h1>
        {erro && <p className="erro" role="alert">esse link expirou ou já foi usado. peça outro abaixo.</p>}
        <FormEntrar />
      </section>
    </Publica>
  );
}
