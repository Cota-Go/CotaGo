# CotaGo Mobile

O login usa código enviado por e-mail pelo Privy e solicita a criação automática da carteira Ethereum integrada. Após o login, o app envia apenas o token ao backend; a API valida a sessão e consulta o Privy para associar a carteira. Não armazenamos senhas no aplicativo ou no banco do backend.

Para DEV, copie `.env.example` para `.env.local` e configure `EXPO_PUBLIC_PRIVY_APP_ID`, `EXPO_PUBLIC_PRIVY_CLIENT_ID` e `EXPO_PUBLIC_API_URL`. Os IDs devem pertencer à mesma aplicação Privy DEV usada pelo backend. Nunca coloque App Secret ou chave privada em variáveis `EXPO_PUBLIC_*`.

O Privy precisa de módulos nativos e não roda no Expo Go. Configure o identificador Android e os valores públicos no ambiente EAS DEV e gere um development build Android com `npx eas-cli@latest build --platform android --profile development`. O perfil `preview` gera APK para distribuição interna e deve usar credenciais DEMO separadas. Nenhum APK foi gerado ou testado ainda.

Para um aparelho Android, use um endereço HTTPS acessível para `EXPO_PUBLIC_API_URL`. `localhost` no celular não aponta para o computador. HTTP em rede local exige configuração de tráfego sem criptografia no build Android; ela não está habilitada aqui. Não envie tokens por HTTP em redes não confiáveis.

O npm usa `legacy-peer-deps` neste projeto por conflito entre os peers opcionais de `permissionless`/`ox` do Privy e o `viem` existente. Essa configuração permite instalar, mas não comprova compatibilidade nativa; execute `expo-doctor` e teste o development build no Android antes de considerar o fluxo validado.

## Estrutura inicial Expo

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
