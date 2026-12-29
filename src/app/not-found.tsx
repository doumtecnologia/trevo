import Link from "next/link";
import { Publica } from "@/componentes/Publica";
export default function NaoEncontrada() {
  return <Publica><h1>esta rota não existe.</h1><p><Link href="/">voltar ao início</Link></p></Publica>;
}
