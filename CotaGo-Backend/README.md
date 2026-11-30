# CotaGo Backend

API Next.js inicial. `GET /api/health` verifica apenas que o servidor responde; ela não consulta o banco. `POST /api/session` valida o token Privy, recupera ou provisiona a carteira integrada pelo servidor e registra o vínculo local. Pix não foi implementado.

`GET /api/users/me` e `GET /api/wallets/me` exigem o mesmo token Bearer e consultam os dados locais associados à identidade verificada. Primeiro execute `POST /api/session`; as consultas retornam 404 quando o recurso local ainda não existe. A consulta de carteira verifica sua associação com o Privy e pode retornar 409 caso ela ainda não esteja disponível; a consulta de usuário não exige carteira pronta.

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

## Desenvolvimento local

Instale Node.js e Docker Desktop, inicie o Docker e execute na raiz `CotaGo`:

```sh
npm run dev
```

O comando constrói a imagem e inicia a API Next.js e os dois PostgreSQL em containers Docker; acesse http://localhost:3000/api/health. O código em `src` é montado no container para desenvolvimento. Mudanças em dependências ou configurações exigem reiniciar `npm run dev` para reconstruir a imagem. A API fica acessível pela rede local na porta 3000, permitindo teste em Android físico; use o IP do computador no aparelho e mantenha a rede confiável.

Os bancos `investments` e `pix_simulator` escutam apenas no computador local, nas portas 55432 e 55433. Os usuários e senhas do Compose são fictícios e locais. Os dados persistem em volumes; `npm run db:down` encerra os containers sem apagar volumes. `npm run db:up` inicia apenas os bancos.

A API recebe `DATABASE_URL` e `DIRECT_URL` locais apontando para `investments-db` na rede Docker. O banco Pix aguarda a implementação do serviço independente; suas credenciais não são entregues à API. A integração Privy requer configuração e acesso ao serviço externo; a integração blockchain ainda não foi implementada. O modo local isola apenas as conexões de banco configuradas aqui.

## Desenvolvimento com banco remoto

O arquivo `.env.remote.local` preserva a credencial Neon anteriormente existente. **Confirme no console Neon o projeto, a branch e o banco antes de usá-la**: ela foi vinculada anteriormente à branch `production`, e não há confirmação de que corresponda ao DEV. Em outra máquina, copie `.env.remote.example` para `.env.remote.local` e preencha-o. Nunca versione esse arquivo.

```sh
npm run dev:remote
```

Esse comando executa a API no computador, fora do Docker, usando `DATABASE_URL` do arquivo remoto; primeiro execute `npm install` dentro de `CotaGo-Backend`. Preencha também `DIRECT_URL` com conexão direta antes de configurar migrations; as variáveis PIX são reservadas ao futuro serviço independente. O comando não cria recursos nem executa migrations. Nenhum banco remoto foi testado ou provisionado nesta configuração.

Na hospedagem, configure variáveis privadas no próprio serviço. Use `npm run build` e `npm start` para produção. Não use credenciais locais de Docker remotamente. Migrations em DEMO requerem aprovação explícita. Os comandos também funcionam dentro de `CotaGo-Backend`.
