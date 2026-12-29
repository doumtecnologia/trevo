import type { Metadata } from "next";
import { Publica } from "@/componentes/Publica";

export const metadata: Metadata = { title: "privacidade" };
export default function Privacidade() {
  return (
    <Publica>
      <article className="texto">
        <h1>privacidade, sem letra miúda.</h1>
        <p>Vale para esta instalação do doum trevo, mantida pela Doum Tecnologia. Atualizada em 28 de dezembro de 2026. Se você instalou o seu, você é o responsável pelos dados e deve ajustar este texto.</p>
        <h2>o que é guardado</h2>
        <ul>
          <li>Seu e-mail, para o login.</li>
          <li>Suas tarefas, as respostas, as imagens geradas e as decisões de aprovação.</li>
          <li>O consumo de cada chamada: modelo, tokens, custo estimado e tempo.</li>
          <li>Suas chaves de API, criptografadas. Elas não voltam para a tela.</li>
        </ul>
        <h2>para quê</h2>
        <p>Para executar o que você pediu e controlar o seu gasto (execução do serviço, art. 7º, V, da LGPD). Nada é vendido, usado em publicidade ou para treinar modelos por nós.</p>
        <h2>quem mais recebe</h2>
        <ul>
          <li><strong>O provedor de IA da rota escolhida</strong> (Anthropic, Google ou Meta) recebe o texto da tarefa, pela sua conta e sob os termos dele. Em contas gratuitas, alguns provedores usam o conteúdo para melhorar os próprios produtos.</li>
          <li><strong>Supabase</strong> guarda os dados e <strong>Vercel</strong> hospeda o painel.</li>
          <li><strong>O destino de cada ação aprovada</strong> (Facebook ou Google Agenda), <strong>o n8n</strong> da instalação e o canal de entrada, se você usar Telegram ou WhatsApp.</li>
        </ul>
        <p>Parte dessas empresas processa dados fora do Brasil. Não escreva dados pessoais de terceiros sem necessidade.</p>
        <h2>por quanto tempo</h2>
        <p>Enquanto a conta existir. Ao excluir a conta, tarefas, consumo, aprovações e chaves são apagados do banco. Imagens são apagadas do armazenamento pelo responsável, no mesmo pedido.</p>
        <h2>cookies</h2>
        <p>Só os da sessão de login. Sem rastreamento.</p>
        <h2>seus direitos</h2>
        <p>Você pode ver, corrigir, exportar e pedir a exclusão dos seus dados. O histórico sai pelo próprio painel. Para o resto, use a <a href="https://doumtecnologia.com.br">página de contato da Doum</a>. Você também pode reclamar à ANPD.</p>
      </article>
    </Publica>
  );
}
