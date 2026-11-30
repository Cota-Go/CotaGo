# CotaGo Backend

API Next.js inicial. `GET /api/health` verifica apenas que o servidor responde; integração com banco, migrations, Pix e autenticação ainda não foram implementadas.

## Desenvolvimento local

Instale Node.js e Docker Desktop, inicie o Docker e execute:

```sh
cd CotaGo-Backend
npm install
cd ..
npm run dev
```

O comando inicia PostgreSQL no Docker e a API em http://localhost:3000/api/health. Os bancos `investments` e `pix_simulator` escutam apenas no computador local, nas portas 55432 e 55433. Os usuários e senhas do Compose são fictícios e locais. Os dados persistem em volumes; `npm run db:down` encerra os containers sem apagar volumes. `npm run db:up` inicia apenas os bancos.

A API recebe `DATABASE_URL` e `DIRECT_URL` locais; `PIX_DATABASE_URL` e `PIX_DIRECT_URL` ficam reservadas ao futuro simulador. Privy e blockchain ainda não foram implementados ou simulados; o modo local isola apenas as conexões de banco configuradas aqui.

## Desenvolvimento com banco remoto

O arquivo `.env.remote.local` preserva a credencial Neon anteriormente existente. **Confirme no console Neon o projeto, a branch e o banco antes de usá-la**: ela foi vinculada anteriormente à branch `production`, e não há confirmação de que corresponda ao DEV. Em outra máquina, copie `.env.remote.example` para `.env.remote.local` e preencha-o. Nunca versione esse arquivo.

```sh
npm run dev:remote
```

Esse comando usa explicitamente `DATABASE_URL` do arquivo remoto. Preencha também `DIRECT_URL` com conexão direta antes de configurar migrations; as variáveis PIX são reservadas ao futuro serviço independente. O comando não cria recursos nem executa migrations. Nenhum banco remoto foi testado ou provisionado nesta configuração.

Na hospedagem, configure variáveis privadas no próprio serviço. Use `npm run build` e `npm start` para produção. Não use credenciais locais de Docker remotamente. Migrations em DEMO requerem aprovação explícita. Os comandos também funcionam dentro de `CotaGo-Backend`.
