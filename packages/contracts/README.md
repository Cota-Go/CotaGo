# Contrato de cotas fictícias

Contrato ERC-20 de prova de conceito, compilado e testado em rede local simulada com Hardhat 3, Viem e OpenZeppelin. Não existe contrato publicado ou integração com a API nesta etapa. A rede pretendida é Base Sepolia (chain ID 84532); não utilizar mainnet.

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

Antes da demonstração: configurar RPC e carteira emissora exclusivos de DEV, publicar somente na Base Sepolia, registrar endereço e integrar a emissão ao pagamento confirmado, acompanhando confirmação e recuperação de falhas. Não registrar chaves no repositório nem fornecer chaves privadas do investidor ao backend.
