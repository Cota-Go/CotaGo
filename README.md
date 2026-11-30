# CotaGo

O CotaGo é uma prova de conceito de investimento em cotas tokenizadas, pensada para oferecer no celular uma experiência próxima à de um aplicativo bancário. A proposta é permitir que uma pessoa faça login, escolha uma quantidade de cotas, pague por um Pix fictício e receba as cotas em uma carteira sob seu controle, sem precisar conhecer os detalhes de Web3.

O objetivo da demonstração é realizar essa jornada em até 60 segundos. O projeto utiliza dinheiro fictício e prevê emissão de tokens na rede de testes Base Sepolia; não envolve dinheiro real nem operações em mainnet.

## Jornada proposta

1. Entrar no aplicativo e ter uma carteira integrada criada em segundo plano.
2. Escolher a quantidade de cotas e confirmar os valores em reais.
3. Pagar com Pix simulado e acompanhar a confirmação.
4. Receber as cotas após a confirmação na rede de testes e consultar um recibo em português.

O preço inicial previsto é de R$ 10 por cota inteira, configurável. A jornada completa e a meta de tempo ainda precisam ser implementadas e medidas em um aparelho Android.

## Estado atual

| Parte | Situação |
| --- | --- |
| Aplicativo Android | Projeto Expo iniciado, com autenticação por e-mail pelo SDK Privy e sincronização com a API; ainda requer credenciais de desenvolvimento e validação em build nativa e dispositivo físico. |
| API | Estrutura Next.js com endpoint de saúde e endpoint de sessão que valida a identidade e recupera ou provisiona a carteira pelo Privy. A integração real ainda precisa ser testada com credenciais DEV. |
| Banco de dados | Schema e migrations Prisma para usuários e carteiras; PostgreSQL local em Docker. A API não armazena senhas nem chaves privadas. |
| Testes | Testes de identidade, vínculo da carteira e sessão com Jest, incluindo integração com PostgreSQL local e tokens de teste. |
| Pix simulado | Previsto; o serviço e o webhook ainda não foram implementados. |
| Tokens e recibo | Emissão na Base Sepolia e recibo ainda não implementados. |
| Internet Banking e iOS | Fora da prioridade inicial; sem entrega validada. |

Ainda não há demonstração completa, APK validado em aparelho físico ou medição comprovada dos 60 segundos. A autenticação e a criação da carteira ainda precisam ser verificadas com uma aplicação Privy de desenvolvimento configurada.

## Arquitetura

O aplicativo mobile usa Expo e React Native. A API usa Next.js, TypeScript, Prisma e PostgreSQL; o módulo de identidade separa regras de negócio dos adaptadores de autenticação e persistência. O banco local roda em containers Docker, e o Neon está previsto para os ambientes remotos. O Pix simulado será um serviço separado, e os contratos deverão rodar exclusivamente em testnet.

```text
Aplicativo Android (Expo)
        │
        ▼
API de investimentos (Next.js) ── PostgreSQL
        │
        ├── Privy: identidade e carteira
        ├── Pix simulado: previsto
        └── Base Sepolia: emissão prevista
```

## Como avaliar a estrutura local

São necessários Node.js, npm e Docker Desktop com o mecanismo Docker iniciado. Na raiz, execute:

```sh
npm run dev
```

O comando constrói e inicia a API e os bancos locais. Acesse [localhost:3000/api/health](http://localhost:3000/api/health) para verificar a resposta da API. Esse endpoint não testa a conexão com o banco. O aplicativo mobile é iniciado separadamente; os passos e requisitos estão em seu README.

Para executar os testes do backend no PowerShell, inicie os bancos, instale as dependências e aplique as migrations ao banco **local**:

```powershell
npm run db:up
cd CotaGo-Backend
npm ci
$env:DIRECT_URL='postgresql://cotago:cotago_local@127.0.0.1:55432/investments'
npx prisma migrate dev
$env:TEST_DATABASE_URL='postgresql://cotago:cotago_local@127.0.0.1:55432/investments'
npm test
```

As credenciais acima são fictícias e exclusivas do Docker local. Os testes de banco recusam destinos diferentes do PostgreSQL local configurado para o projeto. A execução do Jest usa suporte experimental de módulos ES do Node e pode apresentar um aviso correspondente.

Para reproduzir o login real, também é necessária uma aplicação Privy de desenvolvimento configurada no backend e no mobile; não inclua segredos no repositório. Consulte os guias específicos antes de configurar os ambientes:

- [Backend: arquitetura, migrations e configuração](CotaGo-Backend/README.md)
- [Aplicativo mobile](CotaGo-Mobile/README.md)
- [Serviços e links do projeto](SERVICOS.md)
