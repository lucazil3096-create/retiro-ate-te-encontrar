# Retiro Até Te Encontrar

Inscrição com pagamento pelo Mercado Pago (Pix e cartão parcelado), confirmação automática e painel da equipe com PDF.

- `/` ficha de inscrição
- `/obrigado` situação do pagamento
- `/admin` painel da equipe, com senha

## Colocar no ar na Vercel

1. Em vercel.com/new, entre com o GitHub e importe `retiro-ate-te-encontrar`. Não mude nenhuma configuração e toque em **Deploy**.
2. **Banco:** no projeto, abra **Storage**, crie um banco **Turso** e conecte ao projeto. As variáveis `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN` entram sozinhas.
3. **Senhas:** em **Settings > Environment Variables**, crie:
   - `MP_ACCESS_TOKEN`: o Access Token do Mercado Pago (veja abaixo).
   - `ADMIN_SENHA`: a senha do painel, com pelo menos 10 caracteres. Use uma longa e só para isso.
4. Em **Deployments**, abra o último e toque em **Redeploy** para as variáveis valerem.
5. Use sempre o endereço principal do projeto (`nome.vercel.app`), não os de prévia, que são fechados.

**Nunca** coloque essas senhas no código, no GitHub ou em conversas. Se o token vazar, gere outro no Mercado Pago.

## Mercado Pago

Quem administra a conta da igreja entra em mercadopago.com.br/developers, abre **Suas integrações**, cria uma aplicação para pagamentos online com **Checkout Pro** e copia o **Access Token** de produção. O endereço de aviso já vai junto em cada cobrança, então não precisa configurar.

- Para o Pix aparecer, a conta precisa ter uma chave Pix cadastrada.
- Para a pessoa assumir os juros das parcelas, deixe **desligado** o parcelamento sem acréscimo na conta.

## Antes de divulgar

Faça uma inscrição de verdade com Pix, veja se ela aparece como paga em `/admin` e devolva o dinheiro pelo Mercado Pago. Ela deve mudar para "Devolvido". Repita com cartão para conferir as parcelas.

## Bom saber

- As parcelas vão até 12. Para mudar, crie a variável `PARCELAS`.
- O preço cobrado é R$ 150. Para mudar, crie a variável `PRECO` na Vercel e troque também o texto em `public/index.html`. Quem já se inscreveu continua com o preço antigo.
- **Conferir pagamentos**, no painel, busca no Mercado Pago se algum aviso falhou.
- Excluir alguém do painel não devolve o dinheiro.
- Há dados de saúde e de menores no banco. Depois do retiro, apague as inscrições.

## Música tema

O site toca `public/musica.mp3` quando a pessoa toca em **Se inscrever** (o celular bloqueia som sem toque). O nome que aparece fica em `NOME_MP3`, em `public/inscricao.js`. Hoje o arquivo é uma melodia de teste: troque antes de divulgar, só por música que vocês possam publicar.

Para testar: `/?youtube` toca pelo YouTube e `/?teste` deixa escolher um arquivo do aparelho, sem enviar.

## Testar no computador

`npm install` e `npm test`. O teste usa um Mercado Pago de mentira.
