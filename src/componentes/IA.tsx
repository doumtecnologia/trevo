import type { CSSProperties } from "react";
import { LOGOS } from "./logos";

const COR: Record<string, string> = { claude: "var(--claude)", gemini: "var(--gemini)", muse: "var(--muse)" };
export const corDa = (provedor?: string) => ({ "--cor": (provedor && COR[provedor]) || "var(--fraco)" }) as CSSProperties;

/** decorativo: o nome da ia ou da rota sempre aparece escrito ao lado */
export function IA({ provedor, nome }: { provedor?: string; nome?: string }) {
  const logo = provedor && LOGOS[provedor];
  return (
    <span className={logo ? "ia logo" : "ia"} style={corDa(provedor)} aria-hidden="true">
      {logo ? <img src={logo} alt="" /> : provedor ? (nome ?? provedor)[0]!.toUpperCase() : "$"}
    </span>
  );
}
