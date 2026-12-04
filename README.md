# CotaGo

O CotaGo é uma prova de conceito de investimento em cotas tokenizadas, pensada para oferecer no celular uma experiência próxima à de um aplicativo bancário. A proposta é permitir que uma pessoa faça login, escolha uma quantidade de cotas, pague por um Pix fictício e receba as cotas em uma carteira sob seu controle, sem precisar conhecer os detalhes de Web3.

O objetivo da demonstração é realizar essa jornada em até 60 segundos. O projeto utiliza dinheiro fictício e prevê emissão de tokens na rede de testes Base Sepolia; não envolve dinheiro real nem operações em mainnet.

Para medir a demonstração, inicie o cronômetro quando a pessoa começar a autenticação no app, com a sessão encerrada. Pare quando o recibo da compra aparecer após a confirmação da emissão na rede. Grave a jornada sem cortes, informe se os serviços Render foram aquecidos antes do início e mostre as condições reais de rede. A meta de 60 segundos ainda precisa ser medida; iniciar com a sessão autenticada ou ignorar o tempo da rede não comprova essa meta.

## Jornada proposta

1. Entrar no aplicativo e ter uma carteira integrada criada em segundo plano.
2. Escolher a quantidade de cotas e confirmar os valores em reais.
3. Pagar com Pix simulado e acompanhar a confirmação.
4. Receber as cotas após a confirmação na rede de testes e consultar um recibo em português.

O preço inicial previsto é de R$ 10 por cota inteira, configurável. A jornada completa e a meta de tempo ainda precisam ser implementadas e medidas em um aparelho Android.

## Estado atual

| Parte | Situação |
| --- | --- |
| Aplicativo Android | Projeto Expo com autenticação Privy, sincronização com a API e tela para testar ordens e pagamento fictício; a nova jornada de pagamento ainda requer validação em aparelho físico. |
| API | Estrutura Next.js com endpoint de saúde e sessão que valida a identidade e recupera ou provisiona a carteira pelo Privy. O fluxo HTTP local foi testado com conta fictícia do Privy; a jornada no aparelho ainda precisa de validação. |
| Banco de dados | Schema e migrations Prisma para usuários e carteiras; PostgreSQL local em Docker. A API não armazena senhas nem chaves privadas. |
| Testes | Testes de identidade, vínculo da carteira e sessão com Jest, incluindo integração com PostgreSQL local e tokens de teste. |
| Pix simulado | Serviço independente com contas e saldos fictícios, cobrança, transferência e webhook autenticado; o pagamento confirmado prepara a emissão das cotas. |
| Tokens e recibo | Contrato DEV publicado na Base Sepolia; três ordens confirmadas foram emitidas e verificadas na rede. O app apresenta o comprovante após a confirmação; a jornada completa no aparelho ainda precisa de validação. |
| Internet Banking e iOS | Fora da prioridade inicial; sem entrega validada. |

Ainda não há demonstração completa, APK validado em aparelho físico ou medição comprovada dos 60 segundos. O controle da carteira pelo usuário ainda precisa ser confirmado no aparelho.

## Arquitetura

O aplicativo mobile usa Expo e React Native. A API usa Next.js, TypeScript, Prisma e PostgreSQL; o módulo de identidade separa regras de negócio dos adaptadores de autenticação e persistência. O simulador Pix é um serviço separado, com banco próprio, e os contratos deverão rodar exclusivamente em testnet.

```text
Aplicativo Android (Expo)
        │
        ▼
API de investimentos (Next.js) ── PostgreSQL
        │
        ├── Privy: identidade e carteira
        ├── Pix fictício (HTTP e webhook) ── PostgreSQL próprio
        └── Base Sepolia DEV: emissão de cotas fictícias
```

## Como avaliar a estrutura local

São necessários Node.js, npm e Docker Desktop com o mecanismo Docker iniciado. Na raiz, execute:

```sh
npm run dev
```

O comando constrói e inicia a API, o simulador e os bancos locais. Os containers aplicam as migrations pendentes aos respectivos bancos Docker locais na inicialização. Na primeira execução, são criados segredos aleatórios em `CotaGo-Backend/.env.pix.local`, arquivo ignorado pelo Git; não os use em outros ambientes. Acesse [localhost:3000/api/health](http://localhost:3000/api/health) para verificar a resposta da API. Esse endpoint não testa a conexão com o banco. O aplicativo mobile é iniciado separadamente; os passos e requisitos estão em seu README.

Para testar também a emissão real de tokens fictícios na Base Sepolia DEV, configure `.env.issuance.local` como descrito no README do backend e execute `npm run dev:chain` na raiz. Esse comando inclui um processador separado que envia transações para a testnet após pagamentos simulados confirmados. O comando `npm run dev` não o inicia; se ele já estiver rodando em segundo plano, use `npm run issuance:stop` para encerrá-lo. Não rode outro processador com a mesma carteira emissora ao mesmo tempo.

As rotas de ordens exigem uma sessão Privy válida e a configuração do backend. Elas criam uma cobrança fictícia, permitem simular o pagamento e consultar a confirmação; `PAYMENT_CONFIRMED` confirma apenas o pagamento simulado, não a emissão de cotas. A coleção [CotaGo - Pix fictício e ordens (local)](https://go.postman.co/collection/60658148-c8250e1d-f619-48f1-abcf-640b303caeae) reúne as requisições. Configure tokens apenas no valor local do Postman.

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
- [Simulador Pix fictício](CotaGo-Pix-Simulator/README.md)
- [Aplicativo mobile](CotaGo-Mobile/README.md)
- [Contrato de cotas fictícias](packages/contracts/README.md)
- [Serviços e links do projeto](SERVICOS.md)
