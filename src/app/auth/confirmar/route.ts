import { NextResponse, type NextRequest } from "next/server";
import { ambiente } from "@/lib/ambiente";
import { clientePessoa } from "@/lib/supabase";

/** token_hash funciona em qualquer navegador; code só no que pediu o link */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const sb = await clientePessoa();
  const hash = q.get("token_hash"), code = q.get("code");
  const { error } = hash ? await sb.auth.verifyOtp({ token_hash: hash, type: "email" })
    : code ? await sb.auth.exchangeCodeForSession(code) : { error: true };
  return NextResponse.redirect(`${ambiente.site()}${error ? "/entrar?erro=1" : "/painel"}`);
}
