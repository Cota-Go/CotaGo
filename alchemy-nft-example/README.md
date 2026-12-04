# Consulta de NFTs com Alchemy

Exemplo independente e somente de leitura para consultar NFTs de `vitalik.eth` na Ethereum Mainnet. Requer Node.js 18 ou superior.

1. Execute `npm install` nesta pasta.
2. Crie um arquivo `.env` nesta pasta com `ALCHEMY_API_KEY=sua-chave`. Não compartilhe nem versione esse arquivo.
3. Execute `npm start`.

A resposta JSON corresponde à primeira página retornada. Se houver mais resultados, a resposta pode conter `pageKey` para paginação; o exemplo faz uma única requisição.
