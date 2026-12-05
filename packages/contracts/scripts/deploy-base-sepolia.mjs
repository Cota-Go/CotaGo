import { readFile } from 'node:fs/promises';
import { createPublicClient, createWalletClient, getAddress, http, isAddress, zeroAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';
import { deployOnce } from './deploy.mjs';

async function main() {
  const { BASE_SEPOLIA_RPC_URL: rpc, DEPLOYER_PRIVATE_KEY: key, TOKEN_ADMIN_ADDRESS: admin, TOKEN_MINTER_ADDRESS: minter } = process.env;
  if (!rpc || !key || !admin || !minter) throw new Error('Preencha as quatro variáveis em .env.deploy.local.');
  if (new URL(rpc).protocol !== 'https:') throw new Error('O RPC DEV deve usar HTTPS.');
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error('Chave da carteira de deploy inválida.');
  if (![admin, minter].every(address => isAddress(address) && getAddress(address) !== zeroAddress)) throw new Error('Endereço admin ou minter inválido.');
  const args = process.argv.slice(2);
  const investmentArgs = args.filter(arg => arg.startsWith('--investment='));
  const investment = investmentArgs[0]?.slice('--investment='.length);
  if (investmentArgs.length > 1 || (investment !== undefined && !/^[a-z0-9-]{1,64}$/.test(investment)) || args.some(arg => arg !== '--execute' && !arg.startsWith('--investment='))) throw new Error('Opção inválida. Use --investment=<id> e --execute.');
  const account = privateKeyToAccount(key);
  const publicClient = createPublicClient({ chain: baseSepolia, transport: http(rpc) });
  const walletClient = createWalletClient({ chain: baseSepolia, account, transport: http(rpc) });
  if (await publicClient.getChainId() !== baseSepolia.id) throw new Error('RPC não está conectado à Base Sepolia.');
  const balance = await publicClient.getBalance({ address: account.address });
  console.log(`Rede: Base Sepolia (84532)\nInvestimento: ${investment ?? 'legado'}\nDeployer: ${account.address}\nAdministrador: ${getAddress(admin)}\nEmissor: ${getAddress(minter)}\nSaldo em wei: ${balance}`);
  if (!process.argv.includes('--execute')) { console.log('Verificação concluída. Nenhuma transação foi enviada.'); return; }
  const artifact = JSON.parse(await readFile(new URL('../artifacts/contracts/CotaGoToken.sol/CotaGoToken.json', import.meta.url), 'utf8'));
  const journalPath = investment ? `.deployments/base-sepolia-dev-${investment}.json` : '.deployments/base-sepolia-dev.json';
  const result = await deployOnce({ publicClient, walletClient, account, artifact, admin, minter, chainId: baseSepolia.id, journalPath });
  console.log(`Contrato confirmado: ${result.contractAddress}\nTransação: ${result.hash}`);
}

main().catch(error => {
  // RPC errors can include a credential-bearing URL; never print it.
  const message = String(error.message).replace(/https?:\/\/[^\s)]+/g, '[URL RPC omitida]').replaceAll(process.env.DEPLOYER_PRIVATE_KEY || '\0', '[chave omitida]');
  console.error(`Falha na publicação: ${message}`); process.exitCode = 1;
});
