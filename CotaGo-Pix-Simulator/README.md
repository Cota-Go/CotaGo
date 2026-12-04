# CotaGo — simulador de Pix

Serviço independente **exclusivamente fictício**: não integra o Pix, o Banco Central ou contas reais. Mantém contas, cobranças e lançamentos em PostgreSQL separado da API de investimentos. O chamador precisa autenticar e verificar a identidade do usuário antes de acionar o serviço: a chave entre serviços não identifica o investidor.

## Contrato

Todas as rotas exigem `Authorization: Bearer <PIX_API_KEY>`. A chave não deve estar no aplicativo móvel, em coleções compartilhadas ou logs. Somente uma API confiável deve acessar o serviço.

| Método | Rota | Corpo | Efeito |
| --- | --- | --- | --- |
| GET | `/health` | — | Disponibilidade do processo. |
| PUT | `/accounts/:id` | `{"kind":"INVESTOR"}` ou `{"kind":"CUSTODY"}` | Cria conta se não existir; repetição não altera saldo; tipo não pode mudar. |
| GET | `/accounts/:id` | — | Consulta saldo em centavos. |
| POST | `/charges` | `{"externalId":"ordem-1","payerAccountId":"investidor-1","recipientAccountId":"custodia","amountCents":1000}` | Cria cobrança pendente; `externalId` idempotente, com conflito 409 para dados divergentes. |
| GET | `/charges/:txid` | — | Consulta cobrança. |
| POST | `/charges/:txid/pay` | `{"payerAccountId":"investidor-1"}` | Debita investidor e credita custódia uma vez; saldo insuficiente ou cobrança vencida retorna 409. |

Os IDs são alfanuméricos, podendo incluir `:`, `_` e `-`, com até 128 caracteres. A conta INVESTOR recebe saldo inicial apenas na criação, definido no servidor por `PIX_INITIAL_BALANCE_CENTS` (padrão 100000); conta CUSTODY começa com zero. Nunca usar identificadores de clientes reais. A API de investimentos deve derivar o investidor autenticado e escolher a custódia configurada, sem aceitar esses valores diretamente do cliente.

Cada cobrança recebe `expiresAt` persistido, inicialmente 15 minutos após a criação. Após o prazo, a consulta ou a tentativa de pagamento muda o estado pendente para `EXPIRED`. A tentativa retorna HTTP 409 com `{"error":"Charge expired","code":"CHARGE_EXPIRED"}` sem alterar saldos ou criar evento. Uma cobrança já paga continua `PAID` e pode ser consultada ou repetida sem nova movimentação. O prazo é avaliado com o relógio do PostgreSQL após o bloqueio da cobrança.

Referência consultada em 02/12/2026: [especificação pública API Pix do Banco Central](https://github.com/bacen/pix-api/blob/master/openapi.yaml), versão `2.11.0-rc1` (prévia). O simulador é próprio e não declara compatibilidade integral com a API Pix nem realiza pagamentos reais.

Pagamento e dois lançamentos são confirmados em uma transação PostgreSQL, juntamente com a gravação do evento. A chave única da cobrança, bloqueio de linha e atualização condicional protegem repetição e concorrência. O webhook é enviado depois da transação por um worker no próprio processo, a cada 3 segundos, com backoff em falhas; permanece registrado para nova tentativa após reinício. A entrega é **pelo menos uma vez**, portanto o destinatário deve deduplicar `eventId` e validar o estado, identidade, destinatário e valor da cobrança antes de qualquer emissão.

O evento é enviado para `PIX_WEBHOOK_URL`:

```json
{"eventId":"UUID","type":"charge.paid","txid":"UUID","externalId":"ordem-1","payerAccountId":"investidor-1","recipientAccountId":"custodia","amountCents":1000,"status":"PAID"}
```

O cabeçalho `x-pix-signature` contém `sha256=<hex>` de HMAC-SHA256 do corpo bruto em UTF-8, usando `PIX_WEBHOOK_SECRET`. O receptor deve verificar a assinatura antes de processar, responder 2xx somente depois de persistir o resultado e impedir reprocessamentos. URL HTTPS é obrigatória, salvo `COTAGO_ENV=local` para desenvolvimento. Ao usar múltiplas instâncias do simulador, podem ocorrer entregas simultâneas do mesmo evento; a idempotência no destinatário é obrigatória.

## Execução local

Node 22+ ou 24, npm e PostgreSQL. Copie `.env.example` para um arquivo local ignorado e configure as variáveis no ambiente do processo; não há leitura automática do arquivo. Use `DATABASE_URL` e `DIRECT_URL` do banco **exclusivo** do simulador. Defina duas chaves aleatórias diferentes com pelo menos 32 caracteres e configure a mesma chave de assinatura no backend. Para um banco DEV vazio, execute:

```powershell
cd CotaGo-Pix-Simulator
npm ci
# Defina DATABASE_URL, DIRECT_URL, COTAGO_ENV, PIX_API_KEY,
# PIX_WEBHOOK_SECRET e PIX_WEBHOOK_URL no ambiente antes destes comandos.
npx prisma migrate deploy
npm run build
npm start
```

O `Dockerfile` tem target `development` que aplica migrations no banco configurado ao iniciar e executa `npm run dev`; o target `production` não executa migrations automaticamente. Confirme o destino antes de aplicar migrations e obtenha aprovação antes de modificar DEMO.

## Testes

`npm test` executa Jest; para os testes HTTP com PostgreSQL, crie um banco de teste vazio, aplique a migration nele e defina `TEST_DATABASE_URL` apontando **somente** para esse banco. Sem essa variável, os testes que dependem do banco são ignorados. Os testes não apagam dados e usam identificadores gerados para cada execução.

Os saldos e eventos são dados fictícios, não prova de pagamento real nem de emissão em blockchain. A disponibilidade do simulador depende do processo em execução e do banco; eventos não enviados retomam quando ele voltar. O serviço não implementa resgate financeiro.
