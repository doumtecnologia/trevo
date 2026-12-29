"use client";
import { useActionState } from "react";
import { confirmarCodigo, enviarLink } from "./acoes";

export function FormEntrar() {
  const [envio, enviar, enviando] = useActionState(enviarLink, {});
  const [conf, confirmar, confirmando] = useActionState(confirmarCodigo, {});
  if (!envio.email) return (
    <form action={enviar}>
      <label>seu e-mail<input name="email" type="email" autoComplete="email" required /></label>
      {envio.erro && <p className="erro" role="alert">{envio.erro}</p>}
      <button className="principal" disabled={enviando}>{enviando ? "enviando…" : "receber link"}</button>
    </form>
  );
  return (
    <form action={confirmar}>
      <p>se {envio.email} tiver conta, o e-mail chega em instantes. abra o link, ou digite aqui o código que veio nele (melhor no app instalado).</p>
      <input type="hidden" name="email" value={envio.email} />
      <label>código<input name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6,10}" required /></label>
      {conf.erro && <p className="erro" role="alert">{conf.erro}</p>}
      <button className="principal" disabled={confirmando}>{confirmando ? "conferindo…" : "entrar"}</button>
    </form>
  );
}
