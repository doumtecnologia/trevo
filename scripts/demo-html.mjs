// gera dist/demo.html: a demo inteira em um arquivo só, para mostrar sem hospedar.
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";

const r = await build({
  stdin: {
    contents: `
      import "@fontsource/ibm-plex-sans/latin-400.css"; import "@fontsource/ibm-plex-sans/latin-500.css";
      import "@fontsource/jetbrains-mono/latin-400.css"; import "@fontsource/jetbrains-mono/latin-700.css";
      import "./src/app/estilo.css";
      import { createRoot } from "react-dom/client"; import { Demo } from "./src/componentes/Demo";
      createRoot(document.getElementById("app")).render(<Demo semArquivo />);`,
    resolveDir: process.cwd(), loader: "tsx",
  },
  bundle: true, minify: true, write: false, outdir: "dist", format: "iife", jsx: "automatic", target: "es2022",
  loader: { ".woff2": "dataurl", ".woff": "empty" }, alias: { "@": "./src" }, define: { "process.env.NODE_ENV": '"production"' },
});
const [js, css] = [".js", ".css"].map((e) => r.outputFiles.find((f) => f.path.endsWith(e)).text);
mkdirSync("dist", { recursive: true });
writeFileSync("dist/demo.html", `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>doum trevo · demonstração</title><meta name="claude:search" content="Demonstração interativa do doum trevo, um painel que recebe uma tarefa, escolhe a rota de IA, mostra o custo e pede aprovação antes de publicar ou agendar. Tem cinco seções: rotear, aprovar, histórico, consumo e ajustes. Visual escuro com âmbar e letra de terminal, com dados fictícios."><style>${css}</style></head><body><div id="app"></div><script>${js.replaceAll("</script", "<\\/script")}</script></body></html>`);
