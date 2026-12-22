import { Link } from 'react-router-dom';
import { EFFECTIVE_DATE, OWNER_NAME, ContactLink } from './info';

export function TermsOfUse() {
  return (
    <>
      <p className="muted">Valem a partir de {EFFECTIVE_DATE}.</p>
      <p>Estes termos são o acordo entre você e {OWNER_NAME}, responsável pelo Cronograna. Ao criar uma conta, você concorda com eles e declara que leu a <Link to="/privacidade">Política de Privacidade</Link>.</p>

      <h2>1. O que é o Cronograna</h2>
      <p>Um aplicativo para organizar agenda e finanças pessoais com as informações que você mesmo registra ou importa. Ele não é banco nem instituição de pagamento: não movimenta dinheiro, não paga contas e não se conecta ao seu banco. Marcar algo como pago é só uma anotação.</p>

      <h2>2. Sua conta</h2>
      <ul>
        <li>Você precisa ter 18 anos ou mais.</li>
        <li>Informe nome e e-mail verdadeiros.</li>
        <li>Guarde sua senha e não a compartilhe.</li>
        <li>Avise em <ContactLink /> se suspeitar que alguém entrou na sua conta.</li>
      </ul>

      <h2>3. Uso permitido</h2>
      <p>Você não pode usar o app para algo ilegal, tentar acessar dados de outras pessoas, contornar as proteções, sobrecarregar o serviço de propósito ou usar robôs que o prejudiquem.</p>

      <h2>4. Seus dados são seus</h2>
      <p>O que você registra continua sendo seu. Você só nos autoriza a guardar e processar essas informações para o app funcionar. Você pode baixar uma cópia ou excluir tudo quando quiser.</p>

      <h2>5. Cálculos e orientações</h2>
      <p>Saldos, previsões, parcelas, juros e totais são calculados com o que foi registrado e podem conter erros. Confira os valores no extrato do banco ou na fatura antes de decidir algo importante. O Cronograna não dá consultoria financeira, contábil, fiscal ou de investimentos.</p>

      <h2>6. Lembretes</h2>
      <p>Os avisos ajudam, mas podem atrasar ou não chegar, por exemplo por economia de bateria, notificações bloqueadas, navegador fechado ou falta de internet. Não dependa só deles para prazos que não podem falhar.</p>

      <h2>7. Preço</h2>
      <p>Hoje o Cronograna é gratuito. Se houver planos pagos, você será informado antes, e nada será cobrado sem que você aceite.</p>

      <h2>8. Disponibilidade</h2>
      <p>O serviço está em fase inicial e pode ficar lento, sair do ar ou mudar. Trabalhamos para mantê-lo funcionando, mas não prometemos funcionamento sem interrupções. Vale baixar uma cópia dos seus dados de tempos em tempos.</p>

      <h2>9. Encerramento</h2>
      <p>Você pode excluir sua conta a qualquer momento. Podemos suspender ou encerrar uma conta que descumpra estes termos, avisando o motivo e, quando for possível e seguro, dando tempo para baixar os dados. Se o Cronograna for encerrado, avisaremos com pelo menos 30 dias de antecedência.</p>

      <h2>10. Propriedade intelectual</h2>
      <p>O nome, o logotipo, o visual e o programa do Cronograna pertencem ao responsável ou a quem os licenciou. Usar o app não transfere nenhum desses direitos.</p>

      <h2>11. Responsabilidade</h2>
      <p>Respondemos nos limites da lei. Não nos responsabilizamos por prejuízos causados por informações registradas com erro, pelo uso indevido da sua senha por terceiros a quem você a entregou ou por falhas fora do nosso controle. Nada nestes termos retira direitos que o Código de Defesa do Consumidor ou a LGPD garantem a você.</p>

      <h2>12. Mudanças, lei e foro</h2>
      <p>Podemos atualizar estes termos e avisaremos no app sobre mudanças relevantes antes de valerem. Se não concordar, você pode baixar seus dados e excluir a conta. Aplica-se a lei brasileira, e fica eleito o foro do domicílio do consumidor.</p>
    </>
  );
}
