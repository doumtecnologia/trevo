"use client";

import { useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { ABAS_VALIDAS as ABAS, type Aba } from "@/lib/abas";
import { custoUsd, estimar, precoVigente } from "@/lib/custo";
import { classificar, NOME_ROTA } from "@/lib/rotas";
import type { Aprovacao, DadosPainel, EstadoTarefa, Proposta, PropostaAgendar, PropostaPublicar, Rota, RotaComIA, Tarefa } from "@/lib/tipos";
import { brl, inteiro, quando, segundos, usd } from "./formato";
import { corDa, IA } from "./IA";
import { Marca } from "./Marca";

const NOME_ABA: Record<Aba, string> = { rotear: "rotear", aprovar: "aprovar", historico: "histórico", consumo: "consumo", ajustes: "ajustes" };
const ROTAS_IA: RotaComIA[] = ["pesquisa", "imagem", "documento", "social", "agenda"];

/** devolve a mensagem de erro, ou null se deu certo */
type Acao<A extends unknown[]> = (...a: A) => Promise<string | null>;
export interface Acoes {
  criar: Acao<[pedido: string, rota: RotaComIA | null]>;
  decidir: Acao<[id: string, aprovar: boolean, conteudo: Proposta | null]>;
  guardarChave: Acao<[provedor: string, chave: string]>;
  removerChave: Acao<[provedor: string]>;
  definirLimites: Acao<[teto: number, cambio: number | null]>;
  definirFila: Acao<[rota: RotaComIA, modelos: string[]]>;
}

interface Props {
  dados: DadosPainel;
  acoes: Acoes;
  aba: Aba;
  aoMudarAba: (a: Aba) => void;
  /** faixa da demo, botão de sair, link de exportar */
  aviso?: ReactNode;
  sair?: ReactNode;
  exportar: ReactNode;
}

function useAcao() {
  const [ocupado, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const rodar = (f: () => Promise<string | null>, depois?: () => void) => {
    setErro(null);
    iniciar(async () => {
      let e: string | null;
      try { e = await f(); } catch { e = "não deu para falar com o servidor. confira a conexão e tente de novo."; }
      if (e) setErro(e); else depois?.();
    });
  };
  return { ocupado, erro, rodar };
}
const Erro = ({ children }: { children: string | null }) => children ? <p className="erro" role="alert">{children}</p> : null;

export function Painel({ dados, acoes, aba, aoMudarAba, aviso, sair, exportar }: Props) {
  const pendentes = dados.tarefas.filter((t) => t.aprovacao?.estado === "pendente");
  return (
    <div className="casca">
      {aviso}
      <header className="topo">
        <Marca />
        <nav className="abas" aria-label="seções">
          {ABAS.map((a) => (
            <button key={a} type="button" aria-current={a === aba ? "page" : undefined} onClick={() => { aoMudarAba(a); window.scrollTo(0, 0); }}>
              {NOME_ABA[a]}
              {a === "aprovar" && pendentes.length > 0 && <span className="conta" aria-label={`${pendentes.length} pendentes`}>{pendentes.length}</span>}
            </button>
          ))}
        </nav>
        {sair}
      </header>
      <main className="conteudo">
        {aba === "rotear" && <Rotear dados={dados} acoes={acoes} aoMudarAba={aoMudarAba} />}
        {aba === "aprovar" && <Aprovar pendentes={pendentes} dados={dados} acoes={acoes} />}
        {aba === "historico" && <Historico dados={dados} exportar={exportar} aoMudarAba={aoMudarAba} />}
        {aba === "consumo" && <Consumo dados={dados} />}
        {aba === "ajustes" && <Ajustes dados={dados} acoes={acoes} />}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------- rotear

function Rotear({ dados, acoes, aoMudarAba }: Pick<Props, "dados" | "acoes" | "aoMudarAba">) {
  const [pedido, setPedido] = useState("");
  const [forcada, setForcada] = useState<RotaComIA | null>(null);
  const { ocupado, erro, rodar } = useAcao();

  const agora = new Date();
  const d = pedido.trim() ? classificar(pedido, { agora, gastoUsd: dados.gasto_usd, tetoUsd: dados.teto_usd }) : null;
  const rota: Rota | null = forcada ?? d?.rota ?? null;
  const modelo = rota && rota !== "local" ? dados.filas[rota][0] : undefined;
  const previsto = modelo && rota && rota !== "local" && pedido.trim()
    ? custoUsd(precoVigente(dados.precos, modelo, agora), estimar(rota, pedido)) : null;
  const provedor = dados.modelos.find((m) => m.id === modelo)?.provedor_id;
  const semChave = provedor && !dados.chaves.some((c) => c.provedor_id === provedor);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (pedido.trim() && !ocupado) rodar(() => acoes.criar(pedido, forcada), () => { setPedido(""); setForcada(null); });
  };

  return (
    <>
      <h1>o que você precisa?</h1>
      <form onSubmit={enviar} className="pedido">
        <label htmlFor="pedido" className="so-leitor">tarefa</label>
        <textarea id="pedido" value={pedido} maxLength={60000} rows={4} disabled={ocupado}
          placeholder="ex.: proposta de suporte para uma cooperativa de 30 pessoas"
          onChange={(e) => setPedido(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) enviar(e); }} />
        <div className="caminhos" role="group" aria-label="rota">
          {ROTAS_IA.map((r) => (
            <button key={r} type="button" disabled={ocupado} aria-pressed={forcada === r} data-ativa={rota === r || undefined}
              onClick={() => setForcada(forcada === r ? null : r)}>
              <IA provedor={dados.modelos.find((m) => m.id === dados.filas[r][0])?.provedor_id} />{NOME_ROTA[r]}
            </button>
          ))}
        </div>
        <output className="linha-rota" aria-live="polite">
          <span className="cifrao">$ </span>
          {!rota ? <span className="fraco">a rota aparece aqui enquanto você escreve</span>
            : rota === "local" ? <>regra local · <span className="ok">custo zero</span></>
            : <>{NOME_ROTA[rota]} · {modelo ?? "fila vazia"}{previsto !== null && <> · até {usd(previsto)}</>}
                <span className="fraco"> · {forcada ? "você escolheu" : d?.motivo}</span></>}
        </output>
        {semChave && <p className="nota">falta conectar o {dados.provedores.find((p) => p.id === provedor)?.nome}. <button type="button" className="elo" onClick={() => aoMudarAba("ajustes")}>conectar chave</button></p>}
        <Erro>{erro}</Erro>
        <button className="principal" disabled={ocupado || !pedido.trim()}>{ocupado ? "executando…" : "enviar tarefa"}</button>
      </form>

      <Medidor dados={dados} />

      <h2>últimas tarefas</h2>
      {dados.tarefas.length === 0 ? <p className="vazio">nada por aqui ainda. escreva a primeira tarefa acima.</p>
        : <ul className="lista">{[...dados.tarefas].sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, 5).map((t, i) => <LinhaTarefa key={t.id} t={t} aberta={i === 0} aoMudarAba={aoMudarAba} />)}</ul>}
    </>
  );
}

function Medidor({ dados }: { dados: DadosPainel }) {
  const { gasto_usd: g, teto_usd: t, cambio_brl: c } = dados;
  const parte = t > 0 ? g / t : 1;
  const situacao = parte >= 1 ? "teto atingido: novas tarefas ficam bloqueadas" : parte >= 0.8 ? "passou de 80% do teto" : null;
  return (
    <section className="medidor" aria-label="gasto do mês">
      <p><strong>{usd(g)}</strong> de {usd(t)} neste mês{c ? <span className="fraco"> · cerca de {brl(g * c)}</span> : null}</p>
      <div className="trilho" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(parte * 100))} aria-label="parte do teto usada">
        <div style={{ width: `${Math.min(100, parte * 100)}%` }} /><span className="marco" />
      </div>
      {situacao && <p className="atencao">! {situacao}</p>}
    </section>
  );
}

// --------------------------------------------------------------------- tarefas

const ESTADO: Record<EstadoTarefa, string> = {
  executando: "executando", concluida: "ok", aguardando_aprovacao: "esperando você", recusada: "recusada", bloqueada: "bloqueada", erro: "erro",
};

function LinhaTarefa({ t, aberta, aoMudarAba }: { t: Tarefa; aberta?: boolean; aoMudarAba: (a: Aba) => void }) {
  const custo = t.consumos.reduce((s, c) => s + (c.estado === "liberado" ? 0 : c.custo_usd), 0);
  const a = t.aprovacao;
  const efetivo = (a?.conteudo ?? a?.proposta) as Proposta | undefined;
  return (
    <li>
      <details open={aberta}>
        <summary>
          <IA provedor={t.consumos.at(-1)?.provedor_id} />
          <div><span className="pedido-curto">{t.pedido}</span>
          <span className="meta">
            <span className={`estado ${t.estado}`}>{ESTADO[t.estado]}</span>
            <span>{NOME_ROTA[t.rota]}</span><span>{custo ? usd(custo) : "custo zero"}</span><span>{quando(t.criado_em)}</span>
          </span></div>
        </summary>
        <div className="detalhe">
          {t.extras.imagem_url && <img src={t.extras.imagem_url} alt={`imagem gerada para: ${t.pedido.slice(0, 120)}`} />}
          {a && efetivo ? <Conteudo acao={a.acao} c={efetivo} /> : t.resposta && <div className="resposta">{t.resposta}</div>}
          {t.erro && <p className="erro">{t.erro}</p>}
          {t.extras.fontes && <ul className="fontes" aria-label="fontes">{t.extras.fontes.map((f, i) => <li key={i}><a href={f.url} target="_blank" rel="noreferrer">{f.titulo}</a></li>)}</ul>}
          {t.extras.sugestoes_html && <iframe title="sugestões da busca do google" className="sugestoes" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={`<base target="_blank">${t.extras.sugestoes_html}`} />}
          <p className="acoes">
            {t.resposta && t.rota !== "imagem" && a?.acao !== "agendar" && <Copiar texto={a?.acao === "publicar" ? (efetivo as PropostaPublicar).texto : t.resposta} />}
            {a?.estado === "pendente" && <button type="button" className="elo" onClick={() => aoMudarAba("aprovar")}>conferir e aprovar</button>}
          </p>
          <pre className="trilha">{[
            `rota      ${NOME_ROTA[t.rota]}: ${t.motivo_rota}`,
            ...(t.origem !== "painel" ? [`origem    ${t.origem}`] : []),
            ...t.consumos.map((c) => `${{ confirmado: "ok     ", reservado: "rodando", incerto: "incerto", liberado: "falhou " }[c.estado]}   ${c.modelo_id} · `
              + (c.estado === "confirmado" ? `${inteiro(c.tokens_entrada + c.tokens_saida)} tokens${c.buscas ? ` · ${c.buscas} ${c.buscas === 1 ? "busca" : "buscas"}` : ""}${c.imagens ? ` · ${c.imagens} ${c.imagens === 1 ? "imagem" : "imagens"}` : ""} · ${usd(c.custo_usd)}` : c.erro ?? "")
              + (c.latencia_ms !== null ? ` · ${segundos(c.latencia_ms)}` : "")),
            ...(a ? [`aprovação ${a.estado}${a.decidida_em ? ` em ${quando(a.decidida_em)}` : ""}${a.referencia ? ` · ${a.referencia}` : ""}`] : []),
          ].join("\n")}</pre>
        </div>
      </details>
    </li>
  );
}

function Conteudo({ acao, c }: { acao: Aprovacao["acao"]; c: Proposta }) {
  if (acao === "publicar") return <div className="resposta">{(c as PropostaPublicar).texto}</div>;
  const e = c as PropostaAgendar;
  return <dl className="ficha"><dt>título</dt><dd>{e.titulo}</dd><dt>início</dt><dd>{quando(e.inicio)}</dd><dt>fim</dt><dd>{quando(e.fim)}</dd>{e.local && <><dt>local</dt><dd>{e.local}</dd></>}{e.descricao && <><dt>descrição</dt><dd>{e.descricao}</dd></>}</dl>;
}

function Copiar({ texto }: { texto: string }) {
  const [msg, setMsg] = useState("copiar texto");
  useEffect(() => { if (msg !== "copiar texto") { const t = setTimeout(() => setMsg("copiar texto"), 2000); return () => clearTimeout(t); } }, [msg]);
  return <button type="button" className="elo" onClick={() => navigator.clipboard.writeText(texto).then(() => setMsg("copiado"), () => setMsg("não deu para copiar"))}>{msg}</button>;
}

// --------------------------------------------------------------------- aprovar

function Aprovar({ pendentes, dados, acoes }: { pendentes: Tarefa[]; dados: DadosPainel; acoes: Acoes }) {
  const decididas = dados.tarefas.filter((t) => t.aprovacao && t.aprovacao.estado !== "pendente")
    .sort((a, b) => (b.aprovacao!.decidida_em ?? "").localeCompare(a.aprovacao!.decidida_em ?? "")).slice(0, 10);
  return (
    <>
      <h1>nada sai sem você.</h1>
      <p className="guia">confira, ajuste o que quiser e aprove. só então o n8n publica ou agenda.</p>
      {pendentes.length === 0 ? <p className="vazio">nenhuma ação esperando.</p>
        : pendentes.map((t) => <Cartao key={t.id} t={t} acoes={acoes} />)}
      {decididas.length > 0 && <>
        <h2>já decididas</h2>
        <ul className="simples">{decididas.map((t) => <li key={t.id}><span className="pedido-curto">{t.pedido}</span><span className="meta"><span>{t.aprovacao!.estado}</span><span>{quando(t.aprovacao!.decidida_em!)}</span></span></li>)}</ul>
      </>}
    </>
  );
}

/** o campo datetime-local não tem fuso: mostra e grava sempre em são paulo (-03:00) */
const paraCampo = (iso: string) => new Date(Date.parse(iso) - 3 * 3600e3).toISOString().slice(0, 16);
const doCampo = (v: string) => `${v}:00-03:00`;

function Cartao({ t, acoes }: { t: Tarefa; acoes: Acoes }) {
  const a = t.aprovacao!;
  const [c, setC] = useState<Proposta>(a.proposta);
  const { ocupado, erro, rodar } = useAcao();
  const post = c as PropostaPublicar, ev = c as PropostaAgendar;
  const campo = (k: keyof PropostaAgendar) => ({ value: ev[k], onChange: (e: { target: { value: string } }) => setC({ ...ev, [k]: e.target.value }) });
  const data = (k: "inicio" | "fim") => ({ type: "datetime-local", required: true, value: paraCampo(ev[k]),
    onChange: (e: { target: { value: string } }) => { if (e.target.value) setC({ ...ev, [k]: doCampo(e.target.value) }); } });
  const valido = a.acao === "publicar" ? !!post.texto.trim() : !!ev.titulo.trim() && Date.parse(ev.fim) > Date.parse(ev.inicio);

  return (
    <form className="cartao" style={corDa(t.consumos.at(-1)?.provedor_id)} onSubmit={(e) => { e.preventDefault(); rodar(() => acoes.decidir(a.id, true, c)); }}>
      <p className="rotulo">{a.acao === "publicar" ? "publicar na página do facebook" : "criar no google agenda"}</p>
      <p className="fraco">pedido: {t.pedido}</p>
      {a.acao === "publicar" ? (
        <label>texto do post<textarea rows={8} value={post.texto} onChange={(e) => setC({ texto: e.target.value })} /></label>
      ) : (
        <div className="campos">
          <label className="largo">título<input {...campo("titulo")} required /></label>
          <label>início<input {...data("inicio")} /></label>
          <label>fim<input {...data("fim")} /></label>
          <label className="largo">local<input {...campo("local")} /></label>
          <label className="largo">descrição<textarea rows={2} {...campo("descricao")} /></label>
        </div>
      )}
      <Erro>{erro}</Erro>
      <div className="acoes">
        <button className="principal" disabled={ocupado || !valido}>{ocupado ? "enviando…" : a.acao === "publicar" ? "aprovar e publicar" : "aprovar e agendar"}</button>
        <button type="button" className="secundario" disabled={ocupado} onClick={() => rodar(() => acoes.decidir(a.id, false, null))}>recusar</button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------- histórico

function Historico({ dados, exportar, aoMudarAba }: Pick<Props, "dados" | "exportar" | "aoMudarAba">) {
  const [rota, setRota] = useState<Rota | "">("");
  const [estado, setEstado] = useState<EstadoTarefa | "">("");
  const lista = dados.tarefas.filter((t) => (!rota || t.rota === rota) && (!estado || t.estado === estado))
    .sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  return (
    <>
      <h1>o que já passou por aqui.</h1>
      <div className="filtros">
        <label>rota<select value={rota} onChange={(e) => setRota(e.target.value as Rota | "")}><option value="">todas</option>{Object.entries(NOME_ROTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>situação<select value={estado} onChange={(e) => setEstado(e.target.value as EstadoTarefa | "")}><option value="">todas</option>{Object.entries(ESTADO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {exportar}
      </div>
      <p className="fraco">as 50 tarefas mais recentes. a exportação traz tudo.</p>
      {lista.length === 0 ? <p className="vazio">nenhuma tarefa com esse filtro.</p>
        : <ul className="lista">{lista.map((t) => <LinhaTarefa key={t.id} t={t} aoMudarAba={aoMudarAba} />)}</ul>}
    </>
  );
}

// --------------------------------------------------------------------- consumo

function Consumo({ dados }: { dados: DadosPainel }) {
  const modelo = Object.fromEntries(dados.modelos.map((m) => [m.id, m]));
  const grupos = new Map<string, { custo: number; tokens: number; vezes: number; ms: number; cronometradas: number }>();
  for (const c of dados.consumo_mes) {
    const g = grupos.get(c.modelo_id) ?? { custo: 0, tokens: 0, vezes: 0, ms: 0, cronometradas: 0 };
    g.custo += c.custo_usd; g.tokens += c.tokens_entrada + c.tokens_saida; g.vezes++;
    if (c.latencia_ms !== null) { g.ms += c.latencia_ms; g.cronometradas++; }
    grupos.set(c.modelo_id, g);
  }
  const linhas = [...grupos].sort((a, b) => b[1].custo - a[1].custo);
  const maior = Math.max(...linhas.map(([, g]) => g.custo), 1e-9);
  const incerto = dados.consumo_mes.filter((c) => c.estado === "incerto").reduce((s, c) => s + c.custo_usd, 0);
  return (
    <>
      <h1>quanto custou.</h1>
      <Medidor dados={dados} />
      <h2>por modelo, neste mês</h2>
      {linhas.length === 0 ? <p className="vazio">nenhum gasto neste mês.</p> : (
        <ul className="barras">{linhas.map(([m, g]) => (
          <li key={m}>
            <p><span className="com-ia"><IA provedor={modelo[m]?.provedor_id} />{modelo[m]?.nome ?? m}</span><strong>{usd(g.custo)}</strong></p>
            <div className="barra" aria-hidden="true" style={corDa(modelo[m]?.provedor_id)}><div style={{ width: `${(g.custo / maior) * 100}%` }} /></div>
            <p className="fraco">{g.vezes} {g.vezes === 1 ? "chamada" : "chamadas"} · {inteiro(g.tokens)} tokens{g.cronometradas ? ` · ${segundos(g.ms / g.cronometradas)} em média` : ""}</p>
          </li>))}</ul>
      )}
      {incerto > 0 && <p className="nota">{usd(incerto)} é custo incerto: o provedor não respondeu, mas pode ter cobrado.</p>}
      <p className="nota">estimativa pela tabela de preços do trevo_. a fatura do provedor é a que vale.</p>
    </>
  );
}

// --------------------------------------------------------------------- ajustes

function Ajustes({ dados, acoes }: { dados: DadosPainel; acoes: Acoes }) {
  return (
    <>
      <h1>do seu jeito.</h1>
      <h2>chaves de api</h2>
      <p className="guia">ficam criptografadas no seu supabase e não voltam para a tela. só o final aparece.</p>
      {dados.provedores.map((p) => <Chave key={p.id} id={p.id} nome={p.nome} atual={dados.chaves.find((c) => c.provedor_id === p.id)} acoes={acoes} />)}
      <h2>teto do mês</h2>
      <Limites key={`${dados.teto_usd}-${dados.cambio_brl}`} dados={dados} acoes={acoes} />
      <h2>quem atende cada rota</h2>
      <p className="guia">o primeiro atende. se cair ou não couber no teto, a tarefa vai para o próximo.</p>
      {ROTAS_IA.map((r) => <Fila key={r + dados.filas[r].join()} rota={r} dados={dados} acoes={acoes} />)}
    </>
  );
}

function Chave({ id, nome, atual, acoes }: { id: string; nome: string; atual?: { final: string }; acoes: Acoes }) {
  const [v, setV] = useState("");
  const [certeza, setCerteza] = useState(false);
  const { ocupado, erro, rodar } = useAcao();
  return (
    <form className="linha-chave" onSubmit={(e) => { e.preventDefault(); rodar(() => acoes.guardarChave(id, v), () => setV("")); }}>
      <label htmlFor={`chave-${id}`}><IA provedor={id} nome={nome} />{nome} {atual ? <span className="ok">conectado, final {atual.final}</span> : <span className="fraco">sem chave</span>}</label>
      <div className="junto">
        <input id={`chave-${id}`} type="password" autoComplete="off" spellCheck={false} value={v} onChange={(e) => setV(e.target.value)} placeholder={atual ? "colar nova chave para trocar" : "colar chave de api"} />
        <button className="secundario" disabled={ocupado || v.trim().length < 20}>{atual ? "trocar" : "conectar"}</button>
        {atual && <button type="button" className="elo" disabled={ocupado} onBlur={() => setCerteza(false)}
          onClick={() => { if (certeza) rodar(() => acoes.removerChave(id)); setCerteza(!certeza); }}>{certeza ? "toque de novo para remover" : "remover"}</button>}
      </div>
      <Erro>{erro}</Erro>
    </form>
  );
}

const numero = (s: string) => Number(s.trim().replace(",", "."));

function Limites({ dados, acoes }: { dados: DadosPainel; acoes: Acoes }) {
  const [teto, setTeto] = useState(String(dados.teto_usd).replace(".", ","));
  const [cambio, setCambio] = useState(dados.cambio_brl ? String(dados.cambio_brl).replace(".", ",") : "");
  const { ocupado, erro, rodar } = useAcao();
  const t = numero(teto), c = cambio.trim() ? numero(cambio) : null;
  const valido = teto.trim() !== "" && t >= 0 && t <= 100000 && (c === null || (c > 0 && c < 1000));
  return (
    <form onSubmit={(e) => { e.preventDefault(); rodar(() => acoes.definirLimites(t, c)); }}>
      <div className="campos">
        <label>teto em dólar<input inputMode="decimal" value={teto} onChange={(e) => setTeto(e.target.value)} /></label>
        <label>dólar em reais (opcional)<input inputMode="decimal" value={cambio} onChange={(e) => setCambio(e.target.value)} placeholder="só para exibir em reais" /></label>
      </div>
      <p className="guia">aviso em 80%, bloqueio em 100%. a conta zera no dia 1º.</p>
      <Erro>{erro}</Erro>
      <button className="secundario" disabled={ocupado || !valido}>salvar teto</button>
    </form>
  );
}

function Fila({ rota, dados, acoes }: { rota: RotaComIA; dados: DadosPainel; acoes: Acoes }) {
  const [fila, setFila] = useState(dados.filas[rota]);
  const { ocupado, erro, rodar } = useAcao();
  const servem = dados.modelos.filter((m) => m.gera_imagem === (rota === "imagem") && (rota !== "pesquisa" || m.faz_busca));
  const mudou = fila.join() !== dados.filas[rota].join();
  const trocar = (i: number, id: string) => setFila(id ? Object.assign([...fila], { [i]: id }) : fila.filter((_, j) => j !== i));
  const vagas = [...fila, ...(fila.length < Math.min(3, servem.length) ? [""] : [])];
  return (
    <fieldset className="fila">
      <legend>{NOME_ROTA[rota]}</legend>
      <div className="campos">
        {vagas.map((id, i) => (
          <label key={i}>{i === 0 ? "primeiro" : `se falhar, ${i}º reserva`}
            <select value={id} onChange={(e) => trocar(i, e.target.value)}>
              {(i > 0 || !id) && <option value="">{i > 0 ? "nenhum" : "escolha"}</option>}
              {servem.filter((m) => m.id === id || !fila.includes(m.id)).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </label>))}
      </div>
      <Erro>{erro}</Erro>
      {mudou && <button type="button" className="secundario" disabled={ocupado || !fila.length} onClick={() => rodar(() => acoes.definirFila(rota, fila))}>salvar fila</button>}
    </fieldset>
  );
}
