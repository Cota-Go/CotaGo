import 'dotenv/config';

const apiKey = process.env.ALCHEMY_API_KEY?.trim();
if (!apiKey) {
  console.error('Defina ALCHEMY_API_KEY no arquivo .env antes de executar.');
  process.exitCode = 1;
} else {
  const url = new URL('https://eth-mainnet.g.alchemy.com/nft/v3/getNFTsForOwner');
  url.searchParams.set('owner', 'vitalik.eth');

  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      console.error(`A Alchemy retornou HTTP ${response.status}. Confira a chave e a configuração do aplicativo.`);
      process.exitCode = 1;
    } else {
      const data = await response.json();
      console.log(JSON.stringify(data, null, 2));
    }
  } catch {
    console.error('Não foi possível consultar a Alchemy. Verifique a conexão e tente novamente.');
    process.exitCode = 1;
  }
}
