import { ContactLink, OWNER_NAME, PRIVACY_DATE } from './info';

/*
 * Precisa continuar verdadeira: ao passar a coletar um dado novo, trocar de fornecedor de hospedagem
 * ou mudar o prazo das cópias de segurança, atualize este texto e a data em info.tsx.
 */
export function PrivacyPolicy() {
  return (
    <>
      <p className="muted">Vale a partir de {PRIVACY_DATE}.</p>
      <p>O Cronograna é um aplicativo de agenda e finanças pessoais. Esta política explica quais dados pessoais tratamos, para quê, com quem eles ficam e o que você pode fazer. Ela segue a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).</p>

      <h2>1. Quem é o responsável</h2>
      <p>O controlador dos dados é {OWNER_NAME}. Para qualquer assunto sobre seus dados, escreva para <ContactLink />.</p>

      <h2>2. Quais dados tratamos</h2>
      <p><strong>Cadastro:</strong> nome, e-mail, senha e fuso horário. A senha é guardada apenas em forma embaralhada (hash), que não permite lê-la. Enquanto você não confirma o e-mail pelo link que enviamos, o cadastro fica guardado à parte.</p>
      <p><strong>O que você registra:</strong></p>
      <ul>
        <li>contas, lançamentos, transferências e formas de pagamento;</li>
        <li>cartões (nome, instituição, bandeira, limite e datas), compras, parcelas e faturas;</li>
        <li>dívidas, com o nome do credor, valores e juros;</li>
        <li>orçamentos, categorias e etiquetas;</li>
        <li>tarefas, eventos (com local e descrição), custos e reservas de eventos;</li>
        <li>preferências de lembretes e os lembretes que você dispensou;</li>
        <li>as opiniões que você envia pelo botão <strong>Enviar opinião</strong>, com o nome da tela em que você estava.</li>
      </ul>
      <p><strong>Extratos bancários:</strong> quando você importa um arquivo, ele é lido no seu aparelho e não é enviado. A data, o valor, a descrição e a identificação de cada linha vão ao servidor para evitar lançamentos repetidos. Só ficam gravadas as linhas que você confirma.</p>
      <p><strong>Google Agenda, só se você conectar:</strong> o endereço da sua conta do Google, uma chave de acesso (guardada cifrada) e os compromissos da sua agenda principal do último mês até seis meses à frente: título, data, horário, local e descrição. Eles passam a fazer parte da sua agenda no Cronograna, e os compromissos que você cria aqui são gravados na sua agenda do Google. Não lemos e-mails, contatos nem arquivos.</p>
      <p><strong>Dados técnicos:</strong> o endereço de internet (IP), usado para limitar tentativas de cadastro, de login e de recuperação de senha, e o registro da sua sessão. Para essa limitação, o IP fica só na memória do servidor. As empresas de hospedagem também mantêm registros de acesso.</p>
      <p><strong>O que não pedimos:</strong> CPF, número completo de cartão, código de segurança, senha de banco, localização, contatos, câmera ou microfone. O Cronograna não se conecta ao seu banco.</p>

      <h2>3. Para que usamos e com qual base legal</h2>
      <p>As bases legais abaixo são as do art. 7º da LGPD.</p>
      <ul>
        <li><strong>Criar e manter sua conta</strong> (cadastro e sessão): execução do contrato (V).</li>
        <li><strong>Mostrar sua agenda, finanças, cálculos e lembretes</strong> (o que você registra): execução do contrato (V).</li>
        <li><strong>Confirmar seu e-mail e recuperar sua senha</strong> (e-mail): execução do contrato (V).</li>
        <li><strong>Corrigir problemas e melhorar o app</strong> (suas opiniões; quem as lê vê de qual conta vieram): legítimo interesse (IX).</li>
        <li><strong>Sincronizar com o Google Agenda</strong> (dados da agenda do Google): consentimento (I), que você pode retirar quando quiser.</li>
        <li><strong>Proteger contas contra invasão e abuso</strong> (IP, sessão e tentativas de acesso): legítimo interesse (IX).</li>
        <li><strong>Manter cópias de segurança</strong> (todos os dados do app): legítimo interesse (IX).</li>
        <li><strong>Cumprir lei ou ordem de autoridade</strong> (o que for exigido): obrigação legal (II) e exercício de direitos (VI).</li>
      </ul>
      <p>Não usamos seus dados para publicidade, não montamos perfil para terceiros e não vendemos dados.</p>

      <h2>4. Informações delicadas e de outras pessoas</h2>
      <p>Os campos de texto livre aceitam qualquer coisa. Evite escrever neles dados sensíveis, como informações de saúde, religião ou opinião política. Se anotar nomes ou informações de outras pessoas (um credor, um convidado), registre só o necessário.</p>

      <h2>5. Cookies e o que fica no seu aparelho</h2>
      <p>Usamos apenas três cookies, todos necessários: um mantém você conectado (<code>LIFEFLOW_SESSION</code>), outro protege contra pedidos falsos feitos em seu nome (<code>XSRF-TOKEN</code>) e outro lembra que você já entrou neste aparelho (<code>LIFEFLOW_DEVICE</code>, por até 180 dias), para que senhas erradas digitadas por outra pessoa não bloqueiem o seu acesso. Ele não dá acesso à conta. Você continua conectado neste aparelho até tocar em Sair, passar 7 dias sem usar o app ou completar 90 dias desde que entrou. Em um aparelho que outras pessoas usam, saia da conta ao terminar. Não há cookies de publicidade nem ferramentas de medição de audiência.</p>
      <p>O navegador guarda o tema escolhido, se você já viu o tutorial, a preferência de notificações e os avisos já mostrados. Para abrir mais rápido e poder ser instalado, ele também guarda os arquivos do app, mas não os seus dados.</p>
      <p><strong>No aplicativo Android:</strong> títulos e datas dos próximos lembretes ficam no celular, para avisar mesmo com o app fechado. Eles são apagados quando o app percebe que você saiu da conta ou a excluiu. As permissões usadas são internet, notificações e reagendar avisos depois que o celular reinicia.</p>

      <h2>6. Com quem os dados ficam</h2>
      <p>Contratamos empresas para o app funcionar. Elas tratam os dados em nosso nome, sob os próprios compromissos de segurança e privacidade.</p>
      <ul>
        <li><strong>Supabase:</strong> banco de dados. Estados Unidos (Oregon).</li>
        <li><strong>Render:</strong> servidor do app. Estados Unidos (Oregon).</li>
        <li><strong>Vercel:</strong> site e encaminhamento dos acessos ao servidor. Rede mundial; empresa dos Estados Unidos.</li>
        <li><strong>Brevo:</strong> e-mails de confirmação de cadastro e de recuperação de senha. União Europeia.</li>
        <li><strong>GitHub:</strong> guarda das cópias de segurança cifradas. Fora do Brasil; empresa dos Estados Unidos.</li>
        <li><strong>Google:</strong> somente se você conectar o Google Agenda, para ler e gravar compromissos na sua própria conta, sob os termos do Google. Estados Unidos e outros países.</li>
      </ul>
      <p>O uso das informações recebidas das APIs do Google segue a <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Política de Dados do Usuário dos Serviços de API do Google</a>, inclusive os requisitos de uso limitado: elas servem só para mostrar e sincronizar a sua agenda, não são usadas em publicidade, não são vendidas e ninguém da nossa parte as lê, salvo com o seu pedido, por segurança ou por exigência legal.</p>
      <p>Também podemos entregar dados quando a lei ou uma ordem de autoridade competente exigir.</p>
      <p><strong>Transferência para fora do Brasil:</strong> como a lista mostra, seus dados são tratados em outros países. Isso é necessário para prestar o serviço que você pediu (LGPD, art. 33, IX).</p>

      <h2>7. Por quanto tempo guardamos</h2>
      <ul>
        <li><strong>Conta e tudo o que você registrou:</strong> enquanto a conta existir.</li>
        <li><strong>Depois que você exclui a conta:</strong> os dados são apagados do banco na hora e podem continuar em cópias de segurança cifradas por até 30 dias.</li>
        <li><strong>Cadastro não confirmado:</strong> o link vale 24 horas e uma única vez; o registro é apagado depois disso, na limpeza seguinte.</li>
        <li><strong>Link de recuperação de senha:</strong> vale 30 minutos e uma única vez; o registro é apagado depois de 24 horas, na limpeza seguinte.</li>
        <li><strong>Sessão:</strong> expira após 7 dias sem uso, 90 dias depois de entrar, ou na hora em que você sai ou exclui a conta. Você também pode sair de todos os aparelhos de uma vez. Trocar ou redefinir a senha encerra os outros aparelhos conectados.</li>
        <li><strong>Chave de acesso ao Google:</strong> até você desconectar o Google Agenda ou excluir a conta. Os compromissos já copiados seguem a regra dos demais dados.</li>
        <li><strong>Registros de acesso das empresas de hospedagem:</strong> prazo limitado, definido por cada empresa.</li>
      </ul>
      <p>Se for preciso restaurar uma cópia de segurança, as contas excluídas depois dela serão apagadas de novo.</p>

      <h2>8. Segurança</h2>
      <p>A conexão é cifrada (HTTPS), as senhas são guardadas embaralhadas, o banco só é acessado pelo servidor do app, há limite de tentativas de login e as cópias de segurança são cifradas. Nenhum sistema é totalmente seguro. Se houver um incidente que possa causar risco ou dano relevante, avisaremos você e a ANPD nos prazos da lei.</p>

      <h2>9. Seus direitos</h2>
      <p>Pela LGPD (art. 18), você pode pedir: confirmação de que tratamos seus dados; acesso; correção; anonimização, bloqueio ou eliminação do que for desnecessário ou irregular; portabilidade; eliminação; informação sobre com quem compartilhamos; e se opor a um tratamento irregular.</p>
      <ul>
        <li><strong>Baixar uma cópia:</strong> Configurações, em <strong>Seus dados</strong>, botão <strong>Baixar meus dados</strong>.</li>
        <li><strong>Excluir a conta:</strong> no mesmo lugar, botão <strong>Excluir minha conta</strong>. Não tem como desfazer.</li>
        <li><strong>Trocar a senha:</strong> em Configurações.</li>
        <li><strong>Retirar o acesso ao Google:</strong> em Configurações, <strong>Google Agenda</strong>, botão <strong>Desconectar</strong>, ou na página de permissões da sua conta do Google.</li>
        <li><strong>Corrigir nome ou e-mail e outros pedidos:</strong> escreva para <ContactLink />. Respondemos em até 15 dias e podemos confirmar sua identidade antes.</li>
      </ul>
      <p>Se achar que não atendemos, você pode reclamar à ANPD (Agência Nacional de Proteção de Dados).</p>

      <h2>10. Idade</h2>
      <p>O Cronograna é para maiores de 18 anos. Se soubermos que uma conta é de alguém mais novo, ela poderá ser encerrada e os dados apagados.</p>

      <h2>11. Mudanças nesta política</h2>
      <p>Quando mudarmos algo relevante, avisaremos no app antes de a mudança valer. A data no topo mostra a versão atual.</p>
    </>
  );
}
