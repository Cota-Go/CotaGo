# CotaGo

O CotaGo é uma prova de conceito de investimentos em cotas tokenizadas. A proposta é tornar uma operação que envolve pagamentos e blockchain compreensível para quem está acostumado com um aplicativo bancário: entrar, escolher um investimento, conferir o valor, confirmar um pagamento e acompanhar o resultado.

O projeto foi pensado para o desafio de demonstrar essa jornada em até **60 segundos**, com atenção especial à acessibilidade de pessoas com cerca de 55 anos ou mais. O aplicativo prioriza textos em português, valores em reais, navegação simples e explicações técnicas em segundo plano.

**Todo o dinheiro e todos os investimentos são fictícios.** O pagamento é feito por um simulador próprio; a emissão de cotas ocorre em uma rede de testes. Não há conexão com o Pix real, investimentos reais ou blockchain de produção.

## A experiência

1. A pessoa entra com um código enviado por e-mail ou com uma passkey configurada no dispositivo.
2. O aplicativo sincroniza a conta com a API, que associa uma carteira ao usuário por meio do Privy.
3. O usuário escolhe um investimento e a quantidade de cotas. O catálogo apresenta preços, níveis de risco e históricos **ilustrativos**.
4. A API cria uma ordem e uma cobrança fictícia. O usuário confirma o pagamento no aplicativo e acompanha o processamento.
5. Depois da confirmação do pagamento e da emissão na Base Sepolia, a compra pode ser apresentada como concluída, com comprovante, histórico e posição por investimento.

Cada investimento ativo precisa estar associado ao seu próprio contrato de cotas. A quantidade da carteira é consultada na rede de testes; a conversão em reais é uma estimativa baseada no preço do catálogo, não uma cotação de mercado ou promessa de retorno.

## Contexto e referências

O desafio propõe unir uma jornada simples a um processamento que não duplique compras mesmo diante de mensagens repetidas ou falhas. A solução usa estas referências como orientação:

- [API Pix do Banco Central](https://github.com/bacen/pix-api): referência para conceitos de cobrança, identificadores e notificações. Foi consultada a especificação `2.11.0-rc1` em 02/12/2026. O simulador não declara compatibilidade integral com a API e não participa do arranjo Pix.
- [Requisições idempotentes da Stripe](https://docs.stripe.com/api/idempotent_requests): referência para permitir a repetição de uma solicitação sem repetir seu efeito. O CotaGo não usa a Stripe para pagamentos.
- [Web Authentication, W3C](https://www.w3.org/TR/webauthn-2/): referência para autenticação com credenciais de chave pública. A integração de passkey é realizada pelo Privy e depende da configuração correta do aplicativo e do domínio.

## Arquitetura

O repositório reúne os componentes da prova de conceito. A API de investimentos pode ser consumida pelo aplicativo e, futuramente, por um Internet Banking, sem reproduzir as regras financeiras em cada cliente.

```text
                     ┌─────────────────────────┐
                     │ Aplicativo Android/Expo │
                     └────────────┬────────────┘
                                  │ HTTPS + token
                     ┌────────────▼────────────┐
                     │ API de investimentos   │── PostgreSQL: usuários,
                     │ Next.js + Prisma       │   catálogo, ordens e emissões
                     └─────┬─────────┬────────┘
                           │         │
             ┌─────────────▼───┐  ┌──▼─────────────────────┐
             │ Privy           │  │ Simulador de Pix       │
             │ login e carteira│  │ contas e cobranças     │
             └─────────────────┘  └──┬─────────────────────┘
                                     │ PostgreSQL próprio
                         webhook ────┘

       Processador de emissão ── RPC ── Base Sepolia / contratos ERC-20
                  │
                  └── PostgreSQL de investimentos
```

A API segue uma organização modular inspirada na arquitetura hexagonal: os Route Handlers tratam HTTP, os casos de uso concentram regras, e adaptadores isolam persistência, autenticação, simulador e blockchain. O simulador possui banco próprio e se comunica por HTTP; a API de investimentos não acessa suas tabelas diretamente. O processador de emissão é um processo separado, que acompanha as operações pendentes e suas confirmações na rede.

| Componente | Responsabilidade | Tecnologias principais |
| --- | --- | --- |
| [`CotaGo-Mobile`](CotaGo-Mobile/) | Interface, autenticação no dispositivo e acompanhamento da compra | React Native, Expo, Expo Router, TypeScript e SDK Privy |
| [`CotaGo-Backend`](CotaGo-Backend/) | Sessão, catálogo, ordens, webhook e consulta das posições | Next.js Route Handlers, TypeScript, Prisma e PostgreSQL |
| [`CotaGo-Pix-Simulator`](CotaGo-Pix-Simulator/) | Contas e saldo fictícios, cobranças, lançamentos e entrega de eventos | Node.js, TypeScript, Prisma e PostgreSQL |
| [`packages/contracts`](packages/contracts/) | Contratos de cotas e testes de comportamento | Solidity, OpenZeppelin, Hardhat e Viem |

## Integrações e decisões técnicas

### Identidade e carteira: Privy

O Privy oferece a autenticação por e-mail e passkey e a infraestrutura da carteira integrada. O aplicativo obtém a sessão; a API valida o token no servidor e identifica o usuário antes de acessar seus recursos. No primeiro acesso, o backend consulta ou provisiona a carteira e registra seu vínculo com o usuário. A operação de provisionamento tem chave de idempotência e reconciliação para evitar duplicações em respostas incertas.

O banco da aplicação não armazena senhas, códigos de acesso ou chaves privadas do investidor. Passkey autentica a pessoa; ela não substitui a autorização específica de uma operação financeira nem demonstra, por si só, a recuperação de acesso à carteira. Essa recuperação ainda precisa ser demonstrada e documentada no dispositivo.

### Pagamento: simulador próprio

O simulador mantém contas de investidor e custódia com saldos fictícios em centavos. Ao pagar uma cobrança válida, ele debita uma conta e credita a outra em uma transação no seu PostgreSQL, sem permitir saldo negativo. A cobrança tem identificador, valor, estado e vencimento. A referência e o QR são de demonstração, sem instrução de pagamento real.

Após a movimentação, o simulador entrega um webhook à API. A mensagem é autenticada por HMAC-SHA256 do corpo bruto; a API confere assinatura, cobrança, ordem, contas e valor antes de confirmar o pagamento. Eventos e tentativas de entrega são persistidos, permitindo reenvio após falhas. A entrega pode acontecer mais de uma vez, portanto o processamento precisa ser idempotente.

### Emissão: Base Sepolia

O contrato implementa ERC-20 com cotas inteiras e emissão restrita ao papel autorizado. Cada emissão recebe um identificador de pagamento que só pode ser processado uma vez pelo contrato. O emissor continua responsável por verificar o pagamento fora da blockchain; o contrato não verifica o Pix.

O worker usa Viem e uma RPC da Base Sepolia para assinar e enviar a emissão com uma carteira emissora de teste. Antes do envio, registra a transação assinada e seu hash; em caso de interrupção, pode consultar ou retransmitir a mesma transação. A emissão só é considerada confirmada depois das verificações de rede, contrato, recibo e confirmações configuradas.

O PostgreSQL é a referência para ordens e dinheiro fictício; a blockchain é a referência para a titularidade e o saldo dos tokens. Os dois sistemas **não compartilham uma transação atômica**. Por isso, o processamento guarda estados e identificadores para reconciliar falhas entre a confirmação do pagamento, o envio e o registro da emissão. Alguns estados exigem investigação manual; não há garantia de liquidação atômica entre Pix e blockchain.

### Dados e hospedagem

Em desenvolvimento, Docker Compose executa os serviços e bancos PostgreSQL locais. Na nuvem, o projeto utiliza Neon para PostgreSQL, Render para serviços HTTP, Railway para o processador de emissão e Expo EAS para builds Android. A disponibilidade e as configurações efetivas dependem de cada ambiente. O Alchemy pode fornecer a RPC de Base Sepolia; a chave do emissor fica apenas no ambiente privado do processador.

Os ambientes devem usar bancos, credenciais, contratos e carteiras emissoras de teste apropriados. As variáveis `EXPO_PUBLIC_*` são incorporadas ao aplicativo e não podem conter segredos. Nunca coloque credenciais de banco, chaves privadas ou tokens nos commits, no aplicativo ou em capturas de tela.

## Como executar

É necessário ter Node.js e npm, Docker Desktop em execução e acesso às configurações de desenvolvimento do Privy e da Base Sepolia. Para usar o aplicativo em um Android físico, instale um development build compatível.

Na raiz do repositório:

```powershell
npm run dev
```

O comando prepara os arquivos locais ausentes sem sobrescrever os existentes e informa os campos que precisam ser preenchidos. Depois de configurá-los, execute-o novamente. Ele inicia o Expo e, via Docker, a API, o simulador, seus bancos e o worker de emissão. Embora os bancos e o simulador sejam locais, o login depende do Privy e a emissão configurada depende da Base Sepolia; o fluxo não é totalmente offline.

No celular, configure `EXPO_PUBLIC_API_URL` para um endereço acessível na rede: `localhost` no telefone não aponta para o computador. Mantenha os dois dispositivos na mesma rede quando usar a API local. O endereço `/api/health` confirma que a API responde, mas não comprova toda a jornada ou a disponibilidade das integrações.

| Comando na raiz | Finalidade |
| --- | --- |
| `npm run dev` | Aplicativo, API, simulador, bancos e worker locais. |
| `npm run dev:mobile` | Apenas Expo; o app usa a API definida em sua configuração, inclusive uma API remota autorizada. Não exige Docker local. |
| `npm run dev:api` | API, simulador e bancos locais, sem Expo ou worker de emissão. |
| `npm run dev:chain` | Backend local e worker de emissão, sem Expo. |
| `npm run dev:remote` | API no computador com configuração remota própria; não inicia simulador, worker ou aplicativo. |
| `npm run apk:dev` | Solicita ao EAS um APK de desenvolvimento, que depende do servidor Expo. |
| `npm run apk:preview` | Solicita um APK interno para demonstração, com as variáveis configuradas no ambiente EAS `preview`. |

Os comandos de APK não publicam serviços nem atualizam o backend. O QR da build serve para instalar o APK; o QR do Expo conecta o development build ao servidor de desenvolvimento. Alterações nativas podem exigir uma nova build.

Detalhes de variáveis, migrações, execução independente e deploy estão nos READMEs do [backend](CotaGo-Backend/README.md), do [simulador](CotaGo-Pix-Simulator/README.md), do [mobile](CotaGo-Mobile/README.md) e dos [contratos](packages/contracts/README.md). Antes de executar migrations fora do ambiente local, confirme o banco e obtenha autorização para DEMO.

## API e testes

O [contrato OpenAPI](CotaGo-Backend/openapi-pix.yaml) descreve as rotas de catálogo, posições, ordens e integração com o simulador. A pasta [`postman`](postman/) contém coleções e ambiente local; as requisições de usuário exigem token Privy válido, e a API interna do simulador exige credencial de serviço. Guarde tokens e segredos apenas em configurações locais privadas.

Entre os cenários cobertos pelas suítes do projeto estão validação de sessão e carteira, catálogo, ordem idempotente, confirmação de pagamento, saldo insuficiente, vencimento, repetição de webhook e emissão. Parte dos testes de integração depende de bancos descartáveis ou de configuração explícita; uma suíte que os ignora não comprova esses cenários. Consulte os READMEs dos componentes para os pré-requisitos e comandos específicos.

```powershell
npm --prefix CotaGo-Backend test
npm --prefix CotaGo-Pix-Simulator test
npm --prefix packages/contracts test
```

## Situação e limites da demonstração

- Há implementação de login, catálogo, compra fictícia, processamento de emissão, histórico e consulta de posições. Uma compra foi relatada como concluída no aplicativo durante os testes; isso não substitui uma nova validação completa no ambiente a ser apresentado.
- Existem testes automatizados locais e um contrato de desenvolvimento publicado em Base Sepolia. A disponibilidade dos serviços e a configuração do ambiente precisam ser conferidas antes de cada demonstração.
- A meta de 60 segundos ainda precisa de medição comprovada. Para o vídeo, inicie o cronômetro ao começar a autenticação com a sessão encerrada e pare quando o comprovante aparecer após a confirmação da emissão. Informe se os serviços foram aquecidos e considere os tempos reais de rede.
- A venda ou resgate de cotas está em desenvolvimento e **não deve ser considerada pronta**. Ainda é necessário concluir e validar a autorização pelo investidor, o custeio de gás de teste, a liquidação fictícia, a recuperação de falhas e o fluxo no aparelho.
- A recuperação de acesso à carteira, os cenários completos de falha em aparelho físico e a demonstração cronometrada ainda precisam de evidências. iOS e Internet Banking não fazem parte da entrega Android validada.

Não use esta prova de conceito para movimentar dinheiro real ou ativos em mainnet.
