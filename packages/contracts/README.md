# Contrato de cotas fictícias

Contrato ERC-20 de prova de conceito, compilado e testado em rede local simulada com Hardhat 3, Viem e OpenZeppelin. O processador do backend foi testado com ele localmente. Há um contrato DEV publicado na Base Sepolia (chain ID 84532), mas o fluxo de compra e emissão ainda não foi validado nessa rede; não utilizar mainnet.

Contrato DEV: [`0x7f3af0cc3051e3dd33d7b8f53e6c62d5046021c7`](https://sepolia.basescan.org/address/0x7f3af0cc3051e3dd33d7b8f53e6c62d5046021c7). Transação de publicação: [`0xce9e7b9946ff239c1bd3d63599577764859a74d116b909ea97ea337544d5af55`](https://sepolia.basescan.org/tx/0xce9e7b9946ff239c1bd3d63599577764859a74d116b909ea97ea337544d5af55). Não existe contrato DEMO publicado.

## Regras

- Uma unidade representa uma cota inteira (`decimals = 0`).
- Apenas uma conta com `MINTER_ROLE` pode emitir. O administrador pode conceder ou revogar o papel; suas chaves devem ser protegidas e isoladas por ambiente.
- Cada emissão exige um `paymentId` de 32 bytes, não nulo e único no contrato. Depois da emissão, outra chamada com o mesmo identificador reverte, mesmo se mudar endereço ou quantidade. O evento `SharesIssued` e `processedPayments` permitem consultar o processamento na rede.
- O contrato não verifica Pix, valor, ordem, identidade ou elegibilidade: o emissor precisa conferir no backend o pagamento fictício e o endereço da carteira. Identificadores registrados na blockchain não devem conter dados pessoais.
- Política atual do protótipo: transferências ERC-20 são permitidas livremente em testnet. Não há verificação de elegibilidade, resgate, recuperação ou restrições de transferência. Essa política precisa ser revista antes de qualquer uso diferente da demonstração fictícia.
- Banco e blockchain não compartilham transação atômica. A futura integração deve persistir seus estados, reconciliar envios incertos e aguardar confirmação antes de apresentar recibo de sucesso. O controle por `paymentId` é uma proteção adicional, não substitui essa reconciliação.

## Execução local

Instale Node.js compatível com Hardhat 3 (22.13 ou posterior), npm e execute:

```sh
cd packages/contracts
npm ci
npm run build
npm test
```

O Hardhat baixa o compilador Solidity na primeira execução. Os testes utilizam contas e uma rede simuladas em memória; não é necessário RPC ou chave privada. Nenhuma transação é enviada à Base Sepolia.

## Pendente

Antes da demonstração: validar emissão, confirmação e recuperação de falhas em Base Sepolia e criar recursos exclusivos de DEMO conforme necessário. Não registrar chaves no repositório nem fornecer chaves privadas do investidor ao backend.

## Preparação da publicação DEV

O script de publicação aceita apenas RPC HTTPS com chain ID 84532 (Base Sepolia). Ele não publica ao executar a verificação inicial. Para essa etapa, use uma carteira de deploy exclusivamente de teste, com ETH de teste, um administrador DEV e o endereço público da carteira emissora DEV. A carteira emissora deve ser a mesma cuja chave será configurada no worker do backend; não use a carteira de nenhum investidor.

1. Copie `.env.example` para `.env.deploy.local` nesta pasta e preencha as quatro variáveis localmente. `DEPLOYER_PRIVATE_KEY` é segredo; os endereços do administrador e emissor são públicos. As contas podem ser distintas. Nunca envie a chave pela conversa nem a versione.
2. Execute `npm ci` e `npm run build`. Depois execute `npm run deploy:dev` para verificar rede, endereços e saldo, sem enviar transação. Confira se todos os endereços são do ambiente DEV.
3. Após confirmar o destino, execute `npm run deploy:dev -- --execute`. O script grava a transação assinada em `.deployments/base-sepolia-dev.json` antes do envio e aguarda duas confirmações. Ao final, confere os papéis de administrador e emissor e os decimais do contrato.

Para uma nova instância de outro investimento, informe seu ID estável, por exemplo `npm run deploy:dev -- --investment=estabilidade` para verificar e, somente após confirmar o destino, acrescente `--execute`. O registro será `.deployments/base-sepolia-dev-estabilidade.json`; preservá-lo permite reconciliar tentativas. Cada ID precisa de um contrato diferente e deve ser associado ao mesmo ID no catálogo do ambiente correto. Não altere o contrato de um investimento que já tenha ordens.
4. Anote o endereço e o hash retornados. Configure no backend DEV `ISSUANCE_CHAIN_ID=84532`, `ISSUANCE_RPC_URL`, `ISSUANCE_PRIVATE_KEY` da conta emissora e `ISSUANCE_CONTRACT_ADDRESS` com o endereço confirmado. Consulte o README do backend antes de iniciar o worker e testar uma compra fictícia completa.

O registro `.deployments/` é local e ignorado pelo Git. Ele contém uma transação assinada que pode ser transmitida por quem tiver acesso: proteja o arquivo, não o compartilhe e preserve-o para reconciliar o envio após erro ou interrupção. Repetir o comando com o mesmo registro verifica ou reenvia a mesma transação; não apague o registro para tentar novamente. Uma transação rejeitada ou substituída requer análise manual antes de outro deploy. Não existe garantia de recuperação se o arquivo for perdido. A conta de deploy não deve ser usada simultaneamente por outro processo.

Para reproduzir o teste do script sem rede externa, inicie `npx hardhat node --hostname 127.0.0.1 --port 18546` em um terminal separado e execute `node scripts/test-deploy-local.mjs` nesta pasta. O teste cria uma conta e publica em uma rede local descartável; ele não utiliza as credenciais do arquivo DEV.
