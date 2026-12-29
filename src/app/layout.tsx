import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "./estilo.css";
import type { Metadata, Viewport } from "next";
import { Instalavel } from "@/componentes/Instalavel";

export const metadata: Metadata = {
  title: { default: "doum trevo · a rota certa para cada tarefa", template: "%s · doum trevo" },
  description: "Recebe a tarefa, escolhe a IA, mostra o custo e pede aprovação antes de publicar ou agendar.",
  appleWebApp: { capable: true, title: "trevo_", statusBarStyle: "black-translucent" },
  icons: { icon: "/icones/icone.svg", apple: "/icones/icone-180.png" },
};
export const viewport: Viewport = { themeColor: "#141312", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}<Instalavel /></body></html>;
}
