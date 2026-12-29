/** o trevo: quatro caminhos e, no centro, a decisão */
export function Simbolo({ tamanho = 22 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden="true">
      <path fill="currentColor" d="M12 1h8v8h-8zM12 23h8v8h-8zM1 12h8v8H1zM23 12h8v8h-8z" />
      <path fill="none" stroke="var(--ambar)" strokeWidth="2.5" d="M12.25 12.25h7.5v7.5h-7.5z" />
    </svg>
  );
}
export const Marca = () => <span className="marca"><Simbolo />trevo<b>_</b></span>;
