# Retiro Até Te Encontrar

Inscrição com pagamento pelo Mercado Pago (Pix e cartão parcelado), confirmação automática e painel da equipe com PDF.

- `/` ficha de inscrição
- `/obrigado` situação do pagamento
- `/admin` painel da equipe, com senha

## Colocar no ar

1. **GitHub:** deixe este código em um repositório **privado**.
2. **Cloudflare:** crie uma conta em dash.cloudflare.com. Em **Workers & Pages**, escolha **Create application**, depois **GitHub**, e selecione o repositório. O nome do projeto precisa ser `retiro-ate-te-encontrar`. Se pedir o comando de deploy, use `npx wrangler deploy`. O banco de dados é criado sozinho.
3. **Senhas:** no projeto, em **Settings > Variables and Secrets**, crie duas variáveis do tipo **Secret**:
   - `MP_ACCESS_TOKEN`: o Access Token da conta do Mercado Pago da igreja (veja abaixo).
   - `ADMIN_SENHA`: a senha do painel, com pelo menos 10 caracteres. Use uma longa e só para isso.
4. Abra o endereço `workers.dev` que a Cloudflare mostrar.

**Nunca** coloque essas senhas no código, no GitHub ou em conversas. Se o token vazar, gere outro no Mercado Pago.

## Mercado Pago

Quem administra a conta da igreja entra em mercadopago.com.br/developers, abre **Suas integrações**, cria uma aplicação para pagamentos online com **Checkout Pro** e copia o **Access Token** de produção. O endereço de aviso já vai junto em cada cobrança, então não precisa configurar.

- Para o Pix aparecer, a conta precisa ter uma chave Pix cadastrada.
- Para a pessoa assumir os juros das parcelas, deixe **desligado** o parcelamento sem acréscimo na conta.

## Antes de divulgar

Faça uma inscrição de verdade com Pix, veja se ela aparece como paga em `/admin` e devolva o dinheiro pelo Mercado Pago. Ela deve mudar para "Devolvido". Repita com cartão para conferir as parcelas.

## Bom saber

- O preço cobrado fica em `wrangler.jsonc` (`PRECO`). Se mudar, troque também o texto em `public/index.html`. Quem já se inscreveu continua com o preço antigo.
- **Conferir pagamentos**, no painel, busca no Mercado Pago se algum aviso falhou.
- Excluir alguém do painel não devolve o dinheiro.
- Há dados de saúde e de menores no banco. Depois do retiro, apague as inscrições.

## Música tema

Em `public/inscricao.js`, cole o link do YouTube em `YOUTUBE`. Ou coloque o arquivo em `public/musica.mp3` (até 25 MB), só se vocês tiverem direito de publicar a música. Sem nenhum dos dois, o tocador não aparece. Com música, o site abre com uma tela de entrada: o toque em **Se inscrever** libera o som, porque o celular bloqueia som sem toque.

## Testar no computador

`npm install` e `npm test`. O teste usa um Mercado Pago de mentira.
