import type { MetadataRoute } from "next";

export default (): MetadataRoute.Manifest => ({
  name: "doum trevo", short_name: "trevo_", description: "a rota certa para cada tarefa",
  lang: "pt-BR", start_url: "/painel", scope: "/", display: "standalone",
  background_color: "#ffffff", theme_color: "#ffffff",
  icons: [
    { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
});
