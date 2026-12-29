/** o trevo: quatro caminhos (uma ia em cada, mais a regra local) e, no centro, a decisão */
export function Simbolo({ tamanho = 26 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden="true">
      <path fill="var(--claude)" d="M12 1h8v8h-8z" />
      <path fill="var(--gemini)" d="M23 12h8v8h-8z" />
      <path fill="var(--muse)" d="M12 23h8v8h-8z" />
      <path fill="var(--texto)" d="M1 12h8v8H1z" />
      <path fill="var(--ambar)" d="M11 11h10v10H11z" />
    </svg>
  );
}
export const Marca = () => <span className="marca"><Simbolo />trevo<b>_</b></span>;
