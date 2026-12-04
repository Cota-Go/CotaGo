# CotaGo Backend

API Next.js. `GET /api/health` verifica apenas que o servidor responde; ela não consulta o banco. `POST /api/session` valida o token Privy, recupera ou provisiona a carteira integrada pelo servidor e registra o vínculo local. As rotas de ordens usam um serviço independente para movimentar dinheiro exclusivamente fictício; não existe integração com Pix real.

`GET /api/users/me` e `GET /api/wallets/me` exigem o mesmo token Bearer e consultam os dados locais associados à identidade verificada. Primeiro execute `POST /api/session`; as consultas retornam 404 quando o recurso local ainda não existe. A consulta de carteira verifica sua associação com o Privy e pode retornar 409 caso ela ainda não esteja disponível; a consulta de usuário não exige carteira pronta.

`GET /api/wallets/me/shares` exige sessão Privy e consulta `balanceOf` no contrato de cotas da carteira verificada, sem aceitar endereço do cliente. A resposta contém `quantity` como string decimal inteira, `network: "base-sepolia"` e `simulated: true`. Falha da rede ou ausência de configuração retorna 503, sem converter a falha em saldo zero. Para Docker local, crie `.env.chain.local` com `SHARES_RPC_URL` e `SHARES_CONTRACT_ADDRESS` da Base Sepolia DEV; não inclua a chave privada do emissor nesse arquivo. Após alterá-lo, recrie a API com `docker compose up -d --no-deps api` em `CotaGo-Backend`. Na hospedagem, configure as mesmas variáveis no ambiente privado do serviço API, com valores próprios do ambiente. A consulta não assina nem envia transações.

## Identidade e persistência

O primeiro acesso e os acessos seguintes usam o mesmo fluxo: o Privy autentica o código recebido por e-mail e emite um token; `POST /api/session` valida esse token, recupera ou prepara a carteira e associa os registros locais. A API só retorna sucesso depois de concluir o vínculo. Repetir a requisição recupera os mesmos registros. O backend não possui endpoints próprios para envio ou verificação de código; o login nativo do Privy é feito pelo SDK de cliente. Para testes de backend sem mobile, use a conta de teste e o script abaixo.

O módulo `src/modules/identity` agrupa domínio, portas e casos de uso em `application`, serviços em `application/services`, controladores em `http/controllers`, DTOs em `http/dto` e adaptadores Privy/Prisma em `infrastructure`. Os Route Handlers em `src/app/api` compõem essas peças e expõem HTTP.

O módulo `src/modules/identity` separa domínio, caso de uso e porta de repositório dos adaptadores Prisma e Privy. A rota aceita apenas `Authorization: Bearer <token>`: valida assinatura, emissor, audiência e validade no SDK oficial e consulta os dados no Privy. Não aceita identidade nem endereço do cliente. A carteira Ethereum é normalizada, seu endereço é único por tipo de rede e o banco rejeita endereços fora do formato canônico. O banco não guarda senhas, códigos OTP, tokens ou chaves privadas. Endereços públicos são armazenados para permitir consulta on-chain.

A migration `20261130180000_one_wallet_per_user_chain` também impede múltiplas carteiras da mesma rede para o usuário. Caso o banco já tenha duplicatas, a migration falha sem removê-las: é necessário investigá-las antes de aplicá-la. A migration seguinte registra a operação de provisionamento e sua chave de idempotência. O backend consulta primeiro o usuário no Privy, reutiliza a carteira primária existente e só então solicita a pré-geração. Em resultado incerto, repete com a mesma chave e reconcilia consultando o Privy; após 23 horas sem encontrar a carteira, interrompe novas tentativas e requer investigação, pois a chave do Privy expira após 24 horas. O backend não adiciona signers à carteira do investidor.

Na sincronização atual, usuário e vínculo de carteira são gravados numa única transação local; repetições retornam os mesmos registros e conflitos revertem a transação. As chamadas ao Privy ocorrem fora dessa transação. Uma trava com prazo no banco limita provisionamentos concorrentes, e o Privy recebe a mesma chave durante as tentativas da operação.

Para a integração DEV, crie `CotaGo-Backend/.env.privy.local` com `PRIVY_APP_ID` e `PRIVY_APP_SECRET` da aplicação Privy DEV, sem compartilhá-los no chat. O Compose carrega esse arquivo opcional; ele é ignorado pelo Git. `npm run dev:remote` usa as variáveis correspondentes em `.env.remote.local`. Em hospedagem, configure-as apenas no ambiente privado do servidor. Uma chamada sem token retorna 401; se a carteira ainda não estiver disponível no Privy, a API retorna 409 para nova tentativa.

Para testar no Postman sem o aplicativo, habilite a conta de teste no dashboard da aplicação Privy DEV. No mesmo arquivo `.env.privy.local`, adicione `PRIVY_TEST_APP_ID` com o mesmo valor de `PRIVY_APP_ID` e execute `npm run privy:test-token` dentro do backend. Copie o token exibido no terminal para o valor local da variável `privy_access_token` no ambiente `CotaGo - Local` do Postman; não compartilhe nem versione o token. O token expira e pode ser gerado novamente. A documentação do Privy informa que a obtenção programática pode falhar se a conta de teste estiver desabilitada ou se houver restrições de origem/domínio configuradas.

As migrations em `prisma/migrations` são versionadas. Prisma 7 usa `DIRECT_URL` no `prisma.config.ts` para migrations e `DATABASE_URL` com `@prisma/adapter-pg` em runtime. O cliente é gerado no `npm install` e pode ser atualizado com `npm run prisma:generate`.

Para aplicar as migrations **somente ao banco Docker local** no PowerShell, primeiro inicie-o com `npm run db:up` na raiz, então:

```powershell
cd CotaGo-Backend
$env:DIRECT_URL='postgresql://cotago:cotago_local@127.0.0.1:55432/investments'
npx prisma migrate dev
$env:TEST_DATABASE_URL='postgresql://cotago:cotago_local@127.0.0.1:55432/investments'
npm test
```

Os testes usam Jest; a execução habilita o suporte experimental de módulos ES do Node, necessário para as dependências atuais. Os testes de integração recusam destinos diferentes do banco Docker local e removem apenas registros gerados por eles. Não use `migrate dev` em DEMO; `migrate deploy` nesse ambiente requer aprovação.

## Ordens e pagamento fictício

As rotas abaixo exigem `Authorization: Bearer <token Privy>` e uma sessão previamente sincronizada por `POST /api/session`. A API obtém o usuário pelo token e só permite consultar ou pagar suas próprias ordens. Os valores são inteiros em centavos; a quantidade é inteira e o preço por cota é configurado no servidor por `PIX_UNIT_PRICE_CENTS` (padrão: 1000 centavos). O preço e a quantidade ficam congelados na ordem.

| Método | Rota | Operação |
| --- | --- | --- |
| POST | `/api/orders` | Cria ordem com JSON `{"quantity":1}` e cabeçalho `Idempotency-Key` contendo um UUID. Reutilize a chave para repetir a mesma operação; para outra ordem, gere outro UUID. Usar a mesma chave com quantidade diferente retorna 409. |
| GET | `/api/orders?limit=20` | Histórico paginado das próprias ordens, inclusive pendentes. Use `nextCursor` como `cursor` para buscar a próxima página; limite de 1 a 50. |
| GET | `/api/orders/:id` | Consulta uma ordem do usuário autenticado. |
| POST | `/api/orders/:id/pay` | Solicita o pagamento fictício da própria ordem, sem corpo. Consulte a ordem depois: a confirmação ocorre de forma assíncrona. |

As ordens passam por `PENDING_PAYMENT` e `PAYMENT_CONFIRMED`. A confirmação informa apenas que a movimentação fictícia foi reconhecida; ela não comprova emissão de cotas. Se houver falha de rede ao criar a cobrança ou pagar, consulte a ordem e repita a operação usando a mesma chave de idempotência quando aplicável.

O campo adicional `paymentStatus` informa `AWAITING_PAYMENT`, `PROCESSING` ou `CONFIRMED`. `PROCESSING` é registrado após a resposta de aceite do simulador e permanece até o webhook validado; `issuanceStatus` no histórico é independente e só `CONFIRMED` indica a emissão confirmada. Se a resposta do simulador for perdida antes do registro, o estado pode continuar aguardando pagamento mesmo que o débito tenha ocorrido: consulte novamente e repita o pagamento da mesma ordem; o simulador é idempotente e reenvia o webhook. O vencimento não é presumido apenas pelo relógio, pois pode haver confirmação em trânsito. O aplicativo ainda precisa consumir esses dados para apresentar o histórico e a mensagem de processamento.

Ao confirmar o webhook, a API grava na mesma transação uma `ShareIssuance` pendente com a carteira Ethereum previamente associada ao usuário, quantidade e identificador de pagamento derivado da ordem e do TXID. Reentregas reutilizam o mesmo registro. Se a carteira não existir, a transação é revertida e o simulador pode reenviar o webhook. A migration inclui ordens já confirmadas e falha se não puder identificar sua carteira ou cobrança. `PAYMENT_CONFIRMED` continua indicando apenas o pagamento fictício.

### Processador de emissão

O comando `npm run issuance:worker` executa o processador em separado usando as variáveis privadas do ambiente do processo (`DATABASE_URL`, `COTAGO_ENV`, `ISSUANCE_CHAIN_ID`, `ISSUANCE_RPC_URL`, `ISSUANCE_PRIVATE_KEY`, `ISSUANCE_CONTRACT_ADDRESS` e, opcionalmente, `ISSUANCE_CONFIRMATIONS`). O Compose local só o inicia no perfil explícito `chain`; ele não é iniciado automaticamente pelo Render. Configure uma conta emissora dedicada somente a este processador, em Base Sepolia DEV, com gás de teste; nunca use uma chave do investidor. O endereço do contrato DEV publicado consta em `packages/contracts/README.md`; o fluxo de emissão na testnet ainda precisa ser validado de ponta a ponta no aparelho. Não configure mainnet.

Para executar o processador DEMO no Railway, use a branch `main`, defina o diretório raiz como `/CotaGo-Backend` e configure `RAILWAY_DOCKERFILE_PATH=/CotaGo-Backend/Dockerfile.worker` nas variáveis do serviço. A imagem já inicia o processador, sem comando de inicialização personalizado e sem endpoint público. Configure `COTAGO_ENV=demo`, `ISSUANCE_CHAIN_ID=84532`, `ISSUANCE_CONFIRMATIONS=2`, além de `DATABASE_URL` do banco Neon `investments` DEMO, `ISSUANCE_RPC_URL`, `ISSUANCE_PRIVATE_KEY` e `ISSUANCE_CONTRACT_ADDRESS` exclusivos de DEMO. A RPC deve ser HTTPS da Base Sepolia e a carteira emissora deve ter ETH de teste e permissão no contrato. Não compartilhe a chave com o app, nem utilize a carteira do investidor. O serviço não aplica migrations: confirme previamente a versão do banco e obtenha aprovação para migrations em DEMO. Não execute simultaneamente processadores com a mesma carteira emissora e bancos diferentes. A imagem precisa estar publicada na branch `main` antes do deploy; monitore consumo do plano e disponibilidade do serviço.

Para executar o worker diretamente no computador, prepare `.env.issuance.local` nesta pasta e use `npm run issuance:worker:dev`. O arquivo deve conter `DATABASE_URL` do banco local, `COTAGO_ENV=local`, `ISSUANCE_CHAIN_ID=84532`, `ISSUANCE_RPC_URL` da Base Sepolia, `ISSUANCE_PRIVATE_KEY` da conta emissora DEV, `ISSUANCE_CONTRACT_ADDRESS` do contrato DEV confirmado e `ISSUANCE_CONFIRMATIONS=2`. Para Alchemy, copie a URL HTTPS da rede **Base Sepolia**, incluindo a chave, para `ISSUANCE_RPC_URL`; a URL é secreta. Variáveis já definidas no terminal têm precedência sobre o arquivo. Não é necessário instalar um SDK Alchemy: o adaptador Viem já utiliza RPC. Esse arquivo é ignorado pelo Git; o worker é um processo separado da API.

Na raiz, `npm run dev` inicia o Expo e os serviços Docker, incluindo o worker da Base Sepolia DEV. Para executar somente o backend com emissão, use `npm run dev:chain`. O contêiner lê `.env.issuance.local` e usa o banco local pela rede interna Docker; a API não recebe a chave privada do emissor. O primeiro comando cria os modelos de configuração ausentes e informa quais campos precisam ser preenchidos. Não execute simultaneamente workers ligados a bancos diferentes com a mesma carteira emissora. Para parar o worker Docker, execute `npm run issuance:stop` na raiz. O perfil é exclusivamente local/DEV e não configura Render ou DEMO.

O processador aceita Base Sepolia (`84532`, HTTPS) e, exclusivamente em `COTAGO_ENV=local`, Hardhat local (`31337`, HTTP no próprio computador). Confirma a rede via RPC, valida a permissão do emissor, persiste a transação assinada e seu hash antes de enviá-la e verifica rede, endereço, assinatura, dados, recibo, bloco canônico e evento de emissão. Repetições retransmitem os mesmos bytes. O número de confirmações padrão é 2. Uma única emissão fica ativa por banco; outras operações não devem usar a mesma conta emissora, pois poderiam disputar seu nonce.

Na consulta da ordem, `issuance` é `null` antes da preparação ou informa `PENDING`, `PREPARING`, `SIGNED`, `CONFIRMED` ou `FAILED`, junto a `chainId` e `transactionHash` quando disponíveis. `CONFIRMED` significa que o worker verificou a confirmação e o evento. A resposta nunca inclui a transação assinada.

Na mesma consulta, `receipt` é `null` até o pagamento e a emissão estarem confirmados. Depois contém o identificador do pagamento fictício, valor em centavos, quantidade, estado, identificador da rede, hash da transação e `simulated: true`. É gerado a partir da ordem e da emissão persistidas, portanto repetição da consulta não cria outro recibo. O app ainda precisa usá-lo para apresentar os dados em português e manter identificadores técnicos em detalhes opcionais.

Se a preparação falhar explicitamente antes do envio, a emissão retorna à fila. Se o processo parar em `PREPARING` antes de salvar a transação, ele bloqueia novas emissões até investigação manual; **não altere o estado diretamente sem reconciliar o emissor, nonce e rede**. Uma transação `SIGNED` mantém os bytes para consulta e retransmissão após reinício; se for revertida após as confirmações, fica `FAILED` para análise, sem nova emissão automática. Uma transação SQL não é atômica com a blockchain. O fluxo em Base Sepolia, resgate, recuperação de carteira e apresentação do recibo ainda precisam de validação real.

Para reproduzir o teste de emissão local, compile primeiro o contrato com os passos em `packages/contracts/README.md` e inicie `npx hardhat node --hostname 127.0.0.1 --port 18545` em `packages/contracts`. Em outro terminal, crie exclusivamente o banco descartável:

```powershell
docker run --rm -d --name cotago-issuance-test -e POSTGRES_USER=cotago_test -e POSTGRES_PASSWORD=cotago_test -e POSTGRES_DB=investments_test -p 127.0.0.1:56432:5432 postgres:17-alpine
cd CotaGo-Backend
$env:DIRECT_URL='postgresql://cotago_test:cotago_test@127.0.0.1:56432/investments_test'
npx prisma migrate deploy
$env:TEST_DATABASE_URL='postgresql://cotago_test:cotago_test@127.0.0.1:56432/investments_test'
$env:ISSUANCE_E2E='1'
npm test -- --runTestsByPath tests/issuance-e2e.test.ts
```

O teste cria chaves efêmeras apenas na memória, utiliza a rede Hardhat 31337 e verifica ordem não paga, perda da resposta após envio, confirmação, saldo e concorrência. Ao terminar, encerre o nó local e execute `docker stop cotago-issuance-test`; o contêiner `--rm` e seu banco descartável serão removidos. Esse teste não acessa o Privy nem a Base Sepolia.

Ao criar ou consultar uma ordem, `expiresAt` informa o vencimento da cobrança em data e hora ISO 8601; ele pode ser `null` em ordens anteriores à atualização. Após vencer, a tentativa de pagamento retorna HTTP 409 com `code: "CHARGE_EXPIRED"`; a ordem permanece `PENDING_PAYMENT`, sem registrar pagamento. Uma cobrança paga antes do prazo continua idempotente mesmo depois do vencimento. Para testar uma nova cobrança, inicie outra intenção de compra com nova chave de idempotência.

O simulador envia `POST /api/webhooks/pix` como comunicação entre serviços, sem sessão do investidor. A API verifica HMAC-SHA256 no corpo bruto e compara TXID, identificador da ordem, pagador, destinatário e valor com os dados persistidos antes de confirmar o pagamento. A repetição de um evento correspondente não deve duplicar a confirmação. O simulador mantém as tentativas de entrega registradas e volta a enviá-las em caso de falha.

Para testar, use a coleção [CotaGo - Pix fictício e ordens (local)](https://go.postman.co/collection/60658148-c8250e1d-f619-48f1-abcf-640b303caeae). O contrato também está em [OpenAPI](openapi-pix.yaml). Com os serviços e migrations locais prontos, configure `privy_access_token` apenas no valor local do Postman e execute a sessão na coleção de autenticação. Na pasta de ordens, execute **1. Criar nova ordem**, **2. Pagar ordem fictícia** e **3. Consultar ordem** até receber `PAYMENT_CONFIRMED`. A primeira requisição gera uma chave de idempotência e armazena o ID da ordem automaticamente. Se a criação falhar por timeout ou resultado incerto, use **1b. Repetir criação da última ordem**, que preserva a mesma chave e os dados; não execute novamente a opção 1, pois isso inicia outra intenção de compra.

A pasta do simulador contém rotas internas para testes isolados; a chave `pix_api_key` é o valor local de `PIX_API_KEY` em `.env.pix.local` e não deve ser compartilhada nem incluída no aplicativo. Pagar uma cobrança criada diretamente no simulador, sem ordem correspondente, deixa o webhook em novas tentativas: use a pasta de ordens para o fluxo integrado.

## Desenvolvimento local

Instale Node.js e Docker Desktop, inicie o Docker e execute na raiz `CotaGo`:

```sh
npm run dev
```

O comando inicia o Expo e constrói as imagens da API Next.js, do simulador de Pix fictício, do processador de emissão e dos dois bancos PostgreSQL em containers Docker; acesse http://localhost:3000/api/health. O código da API em `src` é montado no container para desenvolvimento. Mudanças em dependências ou configurações exigem reiniciar `npm run dev` para reconstruir as imagens. A API fica acessível pela rede local na porta 3000, permitindo teste em Android físico; use o IP do computador no aparelho e mantenha a rede confiável. O simulador é publicado apenas no computador, em `127.0.0.1:3001`.

Os bancos `investments` e `pix_simulator` escutam apenas no computador local, nas portas 55432 e 55433. Os usuários e senhas do Compose são fictícios e locais. Os dados persistem em volumes; `npm run db:down` encerra os containers sem apagar volumes. `npm run db:up` inicia apenas os bancos.

A API recebe `DATABASE_URL` e `DIRECT_URL` locais apontando para `investments-db` na rede Docker. O simulador usa o banco `pix_simulator` separadamente; a API de investimentos não recebe suas credenciais de banco. O `npm run dev` cria `CotaGo-Backend/.env.pix.local` com duas chaves locais aleatórias, se ele ainda não existir, e preserva um arquivo existente. Não versione nem compartilhe essas chaves. Ambos os serviços aplicam suas migrations pendentes aos bancos Docker locais ao iniciar. Para chamar o simulador, a API usa `PIX_SIMULATOR_URL`, `PIX_API_KEY` e `PIX_CUSTODY_ACCOUNT_ID`; ambos os serviços usam o mesmo `PIX_WEBHOOK_SECRET` para assinatura e verificação do webhook. O serviço e seu contrato estão documentados em [Simulador Pix](../CotaGo-Pix-Simulator/README.md).

A integração Privy e a emissão em Base Sepolia DEV requerem configuração inicial e acesso aos serviços externos. O modo local isola apenas as conexões de banco configuradas aqui.

## Teste ponta a ponta isolado

O teste opt-in `tests/pix-e2e.test.ts` usa dois bancos descartáveis, o simulador real por HTTP e um servidor HTTP de teste com o controlador de webhook. **A identidade Privy é simulada nesse teste**: ele não comprova o login real. Não use bancos existentes. As chaves a seguir são apenas valores fixos fictícios usados pelo teste.

No PowerShell, com Docker iniciado e as portas 56432, 56433, 3100 e 3101 livres, execute a partir da raiz:

```powershell
docker run --rm -d --name cotago-e2e-investments -e POSTGRES_USER=cotago_test -e POSTGRES_PASSWORD=cotago_test -e POSTGRES_DB=investments_test -p 127.0.0.1:56432:5432 postgres:17-alpine
docker run --rm -d --name cotago-e2e-pix -e POSTGRES_USER=cotago_test -e POSTGRES_PASSWORD=cotago_test -e POSTGRES_DB=pix_test -p 127.0.0.1:56433:5432 postgres:17-alpine
```

Aguarde os bancos ficarem prontos. Aplique as migrations exclusivamente aos bancos descartáveis (instale dependências com `npm install` em cada pasta, caso necessário):

```powershell
cd CotaGo-Backend
$env:DIRECT_URL='postgresql://cotago_test:cotago_test@127.0.0.1:56432/investments_test'
npx prisma migrate deploy
cd ../CotaGo-Pix-Simulator
$env:DIRECT_URL='postgresql://cotago_test:cotago_test@127.0.0.1:56433/pix_test'
npx prisma migrate deploy
npm run build
```

No mesmo terminal, inicie temporariamente o simulador com as credenciais fictícias do teste:

```powershell
$env:DATABASE_URL='postgresql://cotago_test:cotago_test@127.0.0.1:56433/pix_test'
$env:PORT='3101'
$env:COTAGO_ENV='local'
$env:PIX_API_KEY='test-api-key-0123456789-0123456789'
$env:PIX_WEBHOOK_SECRET='test-webhook-secret-0123456789abcdef'
$env:PIX_WEBHOOK_URL='http://127.0.0.1:3100/api/webhooks/pix'
$env:PIX_INITIAL_BALANCE_CENTS='100000'
npm start
```

Em outro terminal, na pasta `CotaGo-Backend`, rode o teste. Ele abre e fecha o servidor de teste na porta 3100:

```powershell
$env:TEST_DATABASE_URL='postgresql://cotago_test:cotago_test@127.0.0.1:56432/investments_test'
$env:PIX_E2E='1'
npm test -- --runTestsByPath tests/pix-e2e.test.ts
```

O teste cobre criação, repetição, propriedade, movimentação fictícia, webhook assinado e saldo insuficiente. Ao terminar, encerre o simulador com Ctrl+C no terminal dele e pare os dois containers temporários com `docker stop cotago-e2e-investments cotago-e2e-pix`; os containers `--rm` e seus bancos descartáveis serão removidos. A suíte normal não executa esse teste opt-in.

Fora de `COTAGO_ENV=local`, `PIX_SIMULATOR_URL` exige HTTPS. Configure chaves e URLs por ambiente sem utilizar os valores fictícios acima em serviços reais.

## Desenvolvimento com banco remoto

O arquivo `.env.remote.local` preserva a credencial Neon anteriormente existente. **Confirme no console Neon o projeto, a branch e o banco antes de usá-la**: ela foi vinculada anteriormente à branch `production`, e não há confirmação de que corresponda ao DEV. Em outra máquina, copie `.env.remote.example` para `.env.remote.local` e preencha-o. Nunca versione esse arquivo.

```sh
npm run dev:remote
```

Esse comando executa a API no computador, fora do Docker, usando `DATABASE_URL` do arquivo remoto; primeiro execute `npm install` dentro de `CotaGo-Backend`. Preencha também `DIRECT_URL` com conexão direta antes de configurar migrations. A integração com o simulador exige configuração explícita dos serviços, chaves e webhook por ambiente; o comando remoto não cria nem configura esses recursos e não executa migrations. Confirme o destino de cada serviço antes de usá-lo.

Na hospedagem, configure variáveis privadas no próprio serviço. Use `npm run build` e `npm start` para produção. Não use credenciais locais de Docker remotamente. Migrations em DEMO requerem aprovação explícita. Os comandos também funcionam dentro de `CotaGo-Backend`.
