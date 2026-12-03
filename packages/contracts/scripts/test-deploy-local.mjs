// Execute somente com uma rede Hardhat descartável na porta indicada abaixo.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPublicClient, createWalletClient, defineChain, http } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { deployOnce } from './deploy.mjs';

const rpc = 'http://127.0.0.1:18546';
const chain = defineChain({ id: 31337, name: 'Hardhat local', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
const publicClient = createPublicClient({ chain, transport: http(rpc) });
assert.equal(await publicClient.getChainId(), 31337);
const account = privateKeyToAccount(generatePrivateKey());
const walletClient = createWalletClient({ account, chain, transport: http(rpc) });
await publicClient.request({ method: 'hardhat_setBalance', params: [account.address, '0x56bc75e2d63100000'] });
const artifact = JSON.parse(await readFile(new URL('../artifacts/contracts/CotaGoToken.sol/CotaGoToken.json', import.meta.url), 'utf8'));
const dir = await mkdtemp(join(tmpdir(), 'cotago-deploy-test-'));
const journalPath = join(dir, 'deploy.json');
const args = { publicClient, walletClient, account, artifact, admin: account.address, minter: account.address, journalPath, chainId: 31337, confirmations: 1 };
try {
  const faulty = { ...publicClient, sendRawTransaction: async request => { await publicClient.sendRawTransaction(request); throw new Error('resposta simulada perdida'); } };
  const first = await deployOnce({ ...args, publicClient: faulty });
  const again = await deployOnce(args);
  assert.deepEqual(first, again);
  assert.equal(await publicClient.getTransactionCount({ address: account.address }), 1);
  await assert.rejects(deployOnce({ ...args, minter: privateKeyToAccount(generatePrivateKey()).address }), /não corresponde/);
  await assert.rejects(deployOnce({ ...args, chainId: 84532 }), /rede incorreta/);
  console.log('OK: publicação local, resposta perdida, retomada sem duplicação, configuração alterada e rede incorreta.');
} finally { await unlink(journalPath).catch(error => { if (error.code !== 'ENOENT') throw error; }); await rmdir(dir); }
