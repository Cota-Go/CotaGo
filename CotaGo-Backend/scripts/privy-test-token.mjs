import { existsSync } from 'node:fs';
import { PrivyClient } from '@privy-io/node';

// Carrega apenas o arquivo privado de desenvolvimento, nunca o ambiente remoto.
if (existsSync('.env.privy.local')) process.loadEnvFile('.env.privy.local');
const { PRIVY_APP_ID, PRIVY_APP_SECRET, PRIVY_TEST_APP_ID } = process.env;
if (!PRIVY_APP_ID || !PRIVY_APP_SECRET || !PRIVY_TEST_APP_ID || PRIVY_TEST_APP_ID !== PRIVY_APP_ID) {
  console.error('Em .env.privy.local, configure PRIVY_APP_ID e PRIVY_APP_SECRET da aplicação Privy DEV e repita o ID em PRIVY_TEST_APP_ID.');
  process.exitCode = 1;
} else {
  try {
    const client = new PrivyClient({ appId: PRIVY_APP_ID, appSecret: PRIVY_APP_SECRET });
    const { access_token } = await client.apps().getTestAccessToken();
    // O token é exibido somente no terminal local para colagem no valor local do Postman.
    process.stdout.write(`Cole este token temporário no valor local de privy_access_token no Postman:\n${access_token}\n`);
  } catch {
    console.error('Não foi possível obter o token. Confira a aplicação Privy DEV, a conta de teste habilitada e as restrições de origem.');
    process.exitCode = 1;
  }
}
