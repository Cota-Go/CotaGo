import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const backend = join(root, 'CotaGo-Backend');
const mobile = join(root, 'CotaGo-Mobile');
const issuance = join(backend, '.env.issuance.local');
const privy = join(backend, '.env.privy.local');
const mobileEnv = join(mobile, '.env.local');

function createIfMissing(file, create) {
  if (existsSync(file)) return;
  try { create(); console.log(`Arquivo criado: ${file}`); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
}
createIfMissing(issuance, () => copyFileSync(join(backend, 'issuance.env.example'), issuance, 1));
createIfMissing(privy, () => writeFileSync(privy, '# Credenciais Privy DEV. Nunca compartilhe ou versione.\nPRIVY_APP_ID=\nPRIVY_APP_SECRET=\n', { flag: 'wx', mode: 0o600 }));
createIfMissing(mobileEnv, () => copyFileSync(join(mobile, '.env.example'), mobileEnv, 1));

const required = [
  [issuance, ['ISSUANCE_CHAIN_ID', 'ISSUANCE_RPC_URL', 'ISSUANCE_PRIVATE_KEY', 'ISSUANCE_CONTRACT_ADDRESS']],
  [privy, ['PRIVY_APP_ID', 'PRIVY_APP_SECRET']],
  [mobileEnv, ['EXPO_PUBLIC_PRIVY_APP_ID', 'EXPO_PUBLIC_PRIVY_CLIENT_ID', 'EXPO_PUBLIC_API_URL']],
];
let missing = false;
for (const [file, keys] of required) {
  const values = parseEnv(readFileSync(file, 'utf8'));
  const empty = keys.filter(key => !values[key]);
  if (empty.length) { missing = true; console.error(`Preencha ${empty.join(', ')} em ${file}.`); }
}
if (missing) {
  console.error('Preencha os arquivos DEV indicados e execute npm run dev novamente. Não compartilhe as chaves.');
  process.exit(1);
}
const privyValues = parseEnv(readFileSync(privy, 'utf8'));
const mobileValues = parseEnv(readFileSync(mobileEnv, 'utf8'));
if (privyValues.PRIVY_APP_ID !== mobileValues.EXPO_PUBLIC_PRIVY_APP_ID) {
  console.error('A aplicação Privy do backend difere da configurada no aplicativo. Revise os arquivos DEV.');
  process.exit(1);
}
const check = spawnSync(process.execPath, ['scripts/prepare-dev-chain.mjs'], { cwd: backend, stdio: 'inherit' });
if (check.error || check.status !== 0) { console.error('Não foi possível validar a configuração da emissão DEV.'); process.exit(1); }
const pix = spawnSync(process.execPath, ['scripts/ensure-pix-config.mjs'], { cwd: backend, stdio: 'inherit' });
if (pix.error || pix.status !== 0) { console.error('Não foi possível preparar o simulador Pix local.'); process.exit(1); }

const expoCli = join(mobile, 'node_modules', 'expo', 'bin', 'cli');
if (!existsSync(expoCli)) {
  if (!process.env.npm_execpath) { console.error('Instale as dependências mobile com npm ci antes de iniciar.'); process.exit(1); }
  console.log('Instalando as dependências do aplicativo pela primeira vez...');
  const install = spawnSync(process.execPath, [process.env.npm_execpath, 'ci'], { cwd: mobile, stdio: 'inherit' });
  if (install.error || install.status !== 0) { console.error('Não foi possível instalar as dependências do aplicativo.'); process.exit(1); }
}

console.log('Iniciando API, simulador, bancos, emissor DEV e Expo. Use Ctrl+C para encerrar.');
const children = [
  spawn('docker', ['compose', '--profile', 'chain', 'up', '--build', 'api', 'pix-simulator', 'issuance-worker'], { cwd: backend, stdio: 'inherit' }),
  spawn(process.execPath, [expoCli, 'start', '--dev-client'], { cwd: mobile, stdio: 'inherit' }),
];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (!child.killed && child.exitCode === null) child.kill('SIGINT');
  process.exitCode = code;
}
for (const child of children) {
  child.on('error', () => { console.error('Não foi possível iniciar o Docker ou o Expo. Verifique as instalações.'); stop(1); });
  child.on('exit', code => { if (!stopping) stop(code ?? 1); });
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
