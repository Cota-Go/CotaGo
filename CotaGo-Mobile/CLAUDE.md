# CotaGo mobile

Crie uma experiência de investimento simples para pessoas com cerca de 55 anos ou mais: textos claros em português, letras legíveis, bom contraste, botões grandes e feedback de carregamento e erros. A navegação deve parecer a de um aplicativo financeiro convencional.

Use `npm run dev:mobile` na raiz e conecte um Android com development build ao QR code do Expo. Na primeira execução, o comando cria `.env.local` com configurações públicas e instala as dependências, se necessário; configurações existentes são preservadas. Não precisa de Docker para usar a API remota. A API configurada é compartilhada com a demonstração: combine testes que criem dados. O APK development pode ser gerado com `npm run apk:dev`.

O projeto é uma simulação: mantenha um aviso claro de que dinheiro e investimentos são fictícios, sem repetir jargões técnicos em cada tela. Valores, saldo, preço, histórico e estado devem vir das APIs; não apresente como disponíveis opções, retornos, pagamentos ou posições que o backend não suporta. Você pode propor e implementar novos investimentos fictícios com suporte consistente no backend e testes, preservando o fluxo existente.

Use React Native, Expo Router e o SDK nativo Privy existentes. Não grave segredos em variáveis `EXPO_PUBLIC_*`, Git ou logs. Preservar o backend Next.js e a autenticação por email/passkey. Antes de confirmar pagamento ou assinatura, apresente a operação e seu valor em linguagem simples; só mostre sucesso após a confirmação efetiva. Execute lint e typecheck do mobile e relate o que conseguiu testar.
