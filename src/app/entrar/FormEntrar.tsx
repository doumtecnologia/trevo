"use client";
import { useActionState, useState } from "react";
import { confirmarCodigo, entrarComSenha, enviarLink } from "./acoes";

const Erro = ({ children }: { children?: string }) => children ? <p className="erro" role="alert">{children}</p> : null;

export function FormEntrar() {
  const [comSenha, setComSenha] = useState(false);
  const [envio, enviar, enviando] = useActionState(enviarLink, {});
  const [conf, confirmar, confirmando] = useActionState(confirmarCodigo, {});
  const [senha, entrar, entrando] = useActionState(entrarComSenha, {});

  if (comSenha) return (
    <form action={entrar}>
      <label>seu e-mail<input name="email" type="email" autoComplete="username" required /></label>
      <label>senha<input name="senha" type="password" autoComplete="current-password" required /></label>
      <Erro>{senha.erro}</Erro>
      <button className="principal" disabled={entrando}>{entrando ? "entrando…" : "entrar"}</button>
      <button type="button" className="elo" onClick={() => setComSenha(false)}>receber link por e-mail</button>
    </form>
  );
  if (!envio.email) return (
    <form action={enviar}>
      <label>seu e-mail<input name="email" type="email" autoComplete="username" required /></label>
      <Erro>{envio.erro}</Erro>
      <button className="principal" disabled={enviando}>{enviando ? "enviando…" : "receber link"}</button>
      <button type="button" className="elo" onClick={() => setComSenha(true)}>entrar com senha</button>
    </form>
  );
  return (
    <form action={confirmar}>
      <p>se {envio.email} tiver conta, o e-mail chega em instantes. abra o link <strong>neste mesmo navegador</strong>. se vier um código no e-mail, dá para digitar aqui.</p>
      <input type="hidden" name="email" value={envio.email} />
      <label>código<input name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6,10}" required /></label>
      <Erro>{conf.erro}</Erro>
      <button className="principal" disabled={confirmando}>{confirmando ? "conferindo…" : "entrar"}</button>
      <button type="button" className="elo" onClick={() => setComSenha(true)}>entrar com senha</button>
    </form>
  );
}
