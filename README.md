# Retiro Até Te Encontrar

Inscrição com pagamento pelo Mercado Pago (Pix e cartão parcelado), confirmação automática e painel da equipe com PDF.

- `/` ficha de inscrição
- `/obrigado` situação do pagamento
- `/admin` painel da equipe, com senha

## Colocar no ar na Vercel

1. Em vercel.com/new, entre com o GitHub e importe `retiro-ate-te-encontrar`. Não mude nenhuma configuração e toque em **Deploy**.
2. **Banco:** no projeto, abra **Storage**, crie um banco **Turso** e conecte ao projeto. As variáveis `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN` entram sozinhas.
3. Em **Deployments**, abra o último e toque em **Redeploy**.
4. Abra `/admin` no site e entre com a senha inicial, entregue à parte. Dá para trocar em **Site e pagamento**.
5. No painel, em **Site e pagamento**, conecte o Mercado Pago com o Access Token de produção, caso ainda não esteja conectado.
6. Use sempre o endereço principal do projeto (`nome.vercel.app`), não os de prévia, que são fechados.

Esqueceu a senha? Crie na Vercel a variável `ADMIN_SENHA` (10 caracteres ou mais), faça Redeploy, entre com ela, troque a senha no painel e apague a variável.

**Nunca** coloque essas senhas no código, no GitHub ou em conversas. Se o token vazar, gere outro no Mercado Pago.

## Pagamentos automáticos e dinheiro

O inscrito escolhe Pix ou cartão, com a taxa do Mercado Pago somada ao valor (as taxas ficam no painel), e é enviado ao Checkout Pro do Mercado Pago, onde pode pagar como convidado por Pix ou cartão. O site confirma a inscrição após consultar o pagamento aprovado direto na API. Não é necessário enviar comprovante. Quem escolhe dinheiro permanece em Pendentes até a equipe receber e marcar como pago.

Quem administra a conta da igreja entra em mercadopago.com.br/developers, abre **Suas integrações**, cria uma aplicação para pagamentos online com **Checkout Pro** e copia o **Access Token** de produção. O endereço de aviso já vai junto em cada cobrança, então não precisa configurar.

- Para o Pix aparecer, a conta precisa ter uma chave Pix cadastrada.
- Para a pessoa assumir os juros das parcelas, deixe **desligado** o parcelamento sem acréscimo na conta.

## Antes de divulgar

Faça uma inscrição de verdade com Pix, veja se ela aparece como paga em `/admin` e devolva o dinheiro pelo Mercado Pago. Ela deve mudar para "Devolvido". Repita com cartão para conferir as parcelas.

## Bom saber

- No automático, Pix e cartão abrem a página do Mercado Pago. Se algo falhar, o último erro aparece no painel, no quadro Mercado Pago.
- **Inscritos** são só os que já pagaram. Quem ainda não pagou fica em **Pendentes**, no painel e no PDF. O Mercado Pago confirma os pagamentos online; a equipe confirma os pagamentos em dinheiro.
- Preço, data, local, parcelas, música e abrir ou fechar inscrições ficam no painel, em **Site e pagamento**. Quem já se inscreveu continua com o preço antigo.
- **Conferir pagamentos**, no painel, busca no Mercado Pago se algum aviso falhou.
- Excluir alguém do painel não devolve o dinheiro.
- Há dados de saúde e de menores no banco. Depois do retiro, apague as inscrições.

## Música tema

A música toca pelo YouTube quando a pessoa toca em **Se inscrever** (o celular bloqueia som sem toque). O link e o nome ficam no painel.

Para testar: `/?mp3` toca `public/musica.mp3`, uma melodia provisória, e `/?teste` deixa escolher um arquivo do aparelho, sem enviar.

## Testar no computador

`npm install` e `npm test`. O teste usa um Mercado Pago de mentira.
