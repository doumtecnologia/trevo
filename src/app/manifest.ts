import type { MetadataRoute } from "next";

export default (): MetadataRoute.Manifest => ({
  name: "doum trevo", short_name: "trevo_", description: "a rota certa para cada tarefa",
  lang: "pt-BR", start_url: "/painel", scope: "/", display: "standalone",
  background_color: "#141312", theme_color: "#141312",
  icons: [
    { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
});
