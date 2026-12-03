# CotaGo Mobile

Aplicativo Android da prova de conceito de cotas tokenizadas. O acesso usa o SDK nativo do Privy; a API Next.js valida o token, cria ou recupera a carteira integrada e associa a carteira ao usuário. Não guardamos senhas nem chaves privadas do investidor no backend.

## Desenvolvimento local

1. Instale as dependências com `npm install` e copie `.env.example` para `.env.local`.
2. Configure `EXPO_PUBLIC_PRIVY_APP_ID`, `EXPO_PUBLIC_PRIVY_CLIENT_ID` e `EXPO_PUBLIC_API_URL` para o ambiente DEV. IDs e opções `EXPO_PUBLIC_*` são públicos e entram no aplicativo: nunca coloque App Secret, tokens ou chaves privadas neles.
3. Inicie o backend local conforme o README da raiz. Em um Android físico, `localhost` aponta para o próprio celular: use um endereço acessível do computador. Prefira HTTPS; HTTP local de desenvolvimento envia o token sem criptografia e depende da configuração nativa do build e de uma rede confiável.
4. No diretório mobile, execute `npm start` e abra o development build. O SDK do Privy requer módulos nativos e não funciona no Expo Go. Um development build Android foi testado com login por e-mail e sincronização local; os novos métodos abaixo ainda precisam de teste no aparelho.

## Testar o pagamento fictício no aplicativo

A carteira é a primeira tela após o acesso. O cartão **Minhas cotas** consulta o saldo do contrato na Base Sepolia por meio da API autenticada; a rede indisponível aparece como erro, não como saldo zero. O botão **Atualizar cotas** consulta novamente. A aba **Conta** mantém as opções de acesso.

Com o backend e o simulador locais iniciados pelo `npm run dev` na raiz, entre no aplicativo e abra **Carteira**. Escolha a quantidade, gere a cobrança e confira o valor apresentado pela API antes de selecionar **Simular pagamento**. Consulte o status até a confirmação. A cobrança e o saldo são fictícios: não use aplicativo bancário para pagá-la. A confirmação do pagamento não significa que cotas foram emitidas: a tela acompanha separadamente o estado retornado pela API. O comprovante de teste aparece somente após a emissão confirmada na Base Sepolia; para isso o processador de emissão DEV deve estar configurado e em execução, conforme o README do backend. O fluxo completo em aparelho físico e o recibo ainda precisam de validação.

O aplicativo guarda neste aparelho a intenção de compra por usuário e endereço da API, para poder recuperar a mesma ordem se houver interrupção. Para o Android físico, configure `EXPO_PUBLIC_API_URL` com `http://IP-DO-COMPUTADOR:3000` em `.env.local`, usando uma rede local confiável e o IP acessível do computador. Reinicie o Metro após alterar a variável. Não coloque chaves do simulador ou segredos nessa configuração pública.

## Acesso e vinculação

- O primeiro acesso confirmado por código de e-mail pode criar a conta no Privy; o backend sincroniza a identidade verificada e a carteira. O login por SMS está fora do escopo atual; sua eventual ativação depende de cobertura para o Brasil e configuração compatível no Privy.
- Em **Gerenciar opções de acesso**, vincule outros métodos enquanto estiver na conta existente. Entrar diretamente com outro método ainda não vinculado pode criar outra identidade e carteira; não unimos contas automaticamente por e-mail.
- Para passkeys no Android, habilite o método no Privy e defina `EXPO_PUBLIC_PRIVY_PASSKEY_RP` como a origem HTTPS que hospeda `/.well-known/assetlinks.json`. Associe o identificador Android e a impressão SHA-256 do certificado do build nesse arquivo e no painel do Privy. Confirme que o development build contém os módulos nativos necessários e gere outro build se preciso. Sem origem configurada, as opções de passkey ficam ocultas. [Instruções do Privy](https://docs.privy.io/basics/react-native/advanced/setup-passkeys).
- É possível habilitar provedores sociais configurados no Privy por `EXPO_PUBLIC_PRIVY_SOCIAL_PROVIDERS`, com valores separados por vírgula: `google`, `apple`, `twitter`. Configure também o esquema `cotagomobile` como URL scheme permitido no client Privy. Esses provedores ainda não foram validados neste aplicativo. [OAuth no React Native](https://docs.privy.io/authentication/user-authentication/login-methods/oauth#react-native).

Passkey pode usar digital, rosto ou outro desbloqueio permitido pelo sistema; não garante autenticação multifator por si só. O acesso por código de e-mail continua sendo uma alternativa. A autorização de uma transação pelo investidor é uma etapa separada.

O APK de desenvolvimento do build EAS `bf521973-cbac-41d9-a1b1-4ca85f6b6097` foi configurado com o pacote `com.cotagosteam.cotago`. Seu certificado público contém a impressão SHA-256 `D0:8E:0D:94:36:43:8E:9D:75:40:18:42:87:D5:71:25:18:3D:48:A0:43:B3:BA:FD:E1:97:20:F5:1F:89:19:C1`. Confirme pacote e certificado para cada novo build e use configurações próprias para DEV e DEMO; a leitura do certificado não verificou a integridade completa do APK.

O site estático DEV no Render publica essa associação em `https://cotago-passkeys-dev.onrender.com/.well-known/assetlinks.json`. Ele acompanha a branch `develop` e não hospeda o aplicativo nem a API. Para testá-lo, use `EXPO_PUBLIC_PRIVY_PASSKEY_RP=https://cotago-passkeys-dev.onrender.com` no ambiente local, habilite passkeys no Privy DEV e registre a impressão do certificado em **App settings > Basics > Advanced > Android key hashes**. O domínio e o certificado de DEV não devem ser reutilizados sem revisão no ambiente DEMO.

## Build e verificações

- `npm run lint`: verificação estática.
- `npx tsc --noEmit`: verificação de tipos.
- `npx eas-cli@latest build --platform android --profile development`: development build Android.
- O perfil EAS `preview` destina-se a APK interno e deve usar configuração DEMO separada; o build preview e os novos métodos ainda não foram validados em aparelho físico.

O npm usa `legacy-peer-deps` devido a conflitos de dependências transitivas. Isso não comprova compatibilidade nativa: valide cada build e fluxo no Android real.
