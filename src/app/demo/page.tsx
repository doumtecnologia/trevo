import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Demo } from "@/componentes/Demo";

export const metadata: Metadata = { title: "demonstração" };
export default async function PaginaDemo() {
  await connection(); // as datas fictícias são relativas a agora
  return <Demo inicio={<Link href="/">sair da demo</Link>} />;
}
