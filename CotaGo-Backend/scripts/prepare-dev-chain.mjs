import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const source = '.env.issuance.local';
if (!existsSync(source)) {
  console.error('Configure CotaGo-Backend/.env.issuance.local a partir de issuance.env.example para iniciar a emissão DEV.');
  process.exit(1);
}
const env = parseEnv(readFileSync(source, 'utf8'));
const required = ['ISSUANCE_CHAIN_ID', 'ISSUANCE_RPC_URL', 'ISSUANCE_PRIVATE_KEY', 'ISSUANCE_CONTRACT_ADDRESS'];
if (required.some(key => !env[key]) || env.ISSUANCE_CHAIN_ID !== '84532') {
  console.error('Preencha os dados da carteira emissora DEV e use a rede Base Sepolia (84532).');
  process.exit(1);
}
let rpc;
try { rpc = new URL(env.ISSUANCE_RPC_URL); } catch { /* mensagem genérica, sem expor a URL */ }
if (!rpc || rpc.protocol !== 'https:' || rpc.username || rpc.password || rpc.hash || !/^0x[0-9a-fA-F]{64}$/.test(env.ISSUANCE_PRIVATE_KEY) || !/^0x[0-9a-fA-F]{40}$/.test(env.ISSUANCE_CONTRACT_ADDRESS) || (env.ISSUANCE_CONFIRMATIONS && !/^[1-9]\d*$/.test(env.ISSUANCE_CONFIRMATIONS))) {
  console.error('Configuração da emissão DEV inválida. Confira a RPC HTTPS, a chave emissora e o contrato.');
  process.exit(1);
}

// A API precisa apenas do endereço do contrato e da RPC; nunca da chave privada.
// Não sobrescrever uma configuração existente do desenvolvedor.
try {
  writeFileSync('.env.chain.local', `# Consulta de cotas da rede DEV. Não contém chave privada.\nSHARES_RPC_URL=${JSON.stringify(env.ISSUANCE_RPC_URL)}\nSHARES_CONTRACT_ADDRESS=${env.ISSUANCE_CONTRACT_ADDRESS}\n`, { flag: 'wx', mode: 0o600 });
  console.log('Configuração local de consulta de cotas criada em .env.chain.local.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  const shares = parseEnv(readFileSync('.env.chain.local', 'utf8'));
  if (shares.SHARES_RPC_URL !== env.ISSUANCE_RPC_URL || shares.SHARES_CONTRACT_ADDRESS?.toLowerCase() !== env.ISSUANCE_CONTRACT_ADDRESS.toLowerCase()) {
    console.error('A configuração em .env.chain.local diverge da emissão DEV. Revise os arquivos antes de iniciar.');
    process.exit(1);
  }
}
