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

São necessários Node.js 24, npm, Docker Desktop iniciado e um development build Android compatível. Na raiz, execute:

```sh
npm run dev
```

O comando inicia o Expo e, no Docker, a API, o simulador, os bancos locais e o processador de emissão. Na primeira execução ele cria, se não existirem, os arquivos de configuração privada e informa quais campos DEV precisam ser preenchidos. Após preenchê-los, execute o mesmo comando novamente; não compartilhe nem versione segredos. Se faltar o pacote Expo, o comando instala as dependências do aplicativo com `npm ci`. Abra o development build no Android e leia o QR do Expo exibido no terminal.

O Docker mantém os bancos e o Pix no computador, mas o login usa o Privy e a emissão configurada usa a Base Sepolia DEV: `npm run dev` não é totalmente offline. Confira `EXPO_PUBLIC_API_URL` no `.env.local` do mobile, pois o comando não troca automaticamente a URL da API.

| Na raiz | O que inicia |
| --- | --- |
| `npm run dev` | Expo local, API, Pix e bancos no Docker, worker local e emissão na Base Sepolia DEV configurada. |
| `npm run dev:mobile` | Apenas Expo local; o app usa a API de `EXPO_PUBLIC_API_URL`, que pode estar na nuvem. |
| `npm run dev:api` | API, Pix e bancos locais no Docker; não inicia Expo nem o worker. |
| `npm run dev:remote` | API Next.js no computador usando `.env.remote.local`; não inicia Expo, Pix ou worker. |
| `npm run apk:dev` | Solicita build Android ao EAS; esse APK usa um servidor Expo de desenvolvimento. |
| `npm run apk:preview` | Solicita APK interno ao EAS; ele usa a URL incluída nas variáveis do perfil `preview`. |

Os comandos EAS geram o aplicativo: eles não iniciam nem atualizam os serviços hospedados. Para ver novas APIs na nuvem, o backend precisa ter sido implantado e a migration aplicada ao banco correto. Cada novo investimento precisa de contrato Base Sepolia próprio, emissor autorizado e cadastro validado antes de ser ativado. Não reutilize o mesmo contrato para investimentos distintos.

Quem trabalha apenas no aplicativo pode usar a API hospedada sem Docker: execute `npm run dev:mobile` na raiz. Se necessário, o comando instala as dependências e cria `CotaGo-Mobile/.env.local` a partir do exemplo, sem sobrescrever configurações existentes. Preencha nesse arquivo os IDs públicos do Privy, a URL da API e, para usar passkeys, a origem HTTPS configurada no Privy. Solicite esses valores à equipe por um canal privado. A API de demonstração é compartilhada; combine testes que criem dados. A configuração do EAS `preview` não é copiada automaticamente para esse arquivo local. Instale no celular um development build compatível (`npm run apk:dev`, se necessário), mantenha computador e celular na mesma rede e abra o QR code exibido. Alterações JavaScript e de telas normalmente aparecem ao salvar; mudanças em bibliotecas ou configurações nativas podem exigir um novo APK. Não use dados pessoais reais.

Para gerar um APK Android de desenvolvimento na nuvem do EAS, a partir da raiz, execute `npm run apk:dev`. Entre na conta Expo quando solicitado e aguarde a conclusão; use o QR code ou o link fornecido pelo EAS para instalar no celular. Esse APK ainda precisa do servidor Expo, iniciado com `npm run dev`: o QR do build instala o APK, enquanto o QR do Expo conecta o aplicativo ao servidor de desenvolvimento. O build usa a cota do EAS. Configure antes as variáveis públicas do ambiente `development` no EAS, incluindo o endereço acessível da API e os IDs Privy corretos. Não coloque segredos em variáveis `EXPO_PUBLIC_*`.

Para gerar um APK interno independente do servidor Expo, existe `npm run apk:preview`; configure e valide primeiro as variáveis públicas do ambiente EAS `preview` para DEMO e sua API remota. Esse perfil ainda não foi validado em aparelho físico. Nenhum desses comandos publica nas lojas.

Cada desenvolvedor precisa configurar, uma vez, `CotaGo-Backend/.env.privy.local`, `CotaGo-Backend/.env.issuance.local` e `CotaGo-Mobile/.env.local`. No celular físico, `EXPO_PUBLIC_API_URL` deve apontar para o IP do computador na rede local, não para `localhost`. A emissão usa Base Sepolia DEV: cada ambiente independente precisa de emissor e contrato próprios, ou de coordenação para que uma mesma carteira emissora não seja usada simultaneamente por processos ligados a bancos diferentes. Não use chaves da DEMO ou de investidores. O processador envia transações de teste e precisa de ETH de teste. A configuração de consulta das cotas é criada sem chave privada a partir da configuração de emissão, sem sobrescrever arquivos existentes.

Os containers aplicam migrations aos bancos Docker locais. O Pix cria seus próprios segredos locais se necessário. Para iniciar somente API, simulador e bancos, sem emissão ou Expo, use `npm run dev:api`; `npm run dev:chain` inicia os serviços de backend com emissão, sem Expo. `npm run issuance:stop` encerra o worker Docker. O endpoint [localhost:3000/api/health](http://localhost:3000/api/health) verifica somente a resposta da API, não a conexão com o banco.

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
