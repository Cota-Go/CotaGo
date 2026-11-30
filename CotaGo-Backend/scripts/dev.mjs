import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const mode = process.argv[2];
const env = { ...process.env };
if (mode === 'local') {
  const docker = spawnSync('docker', ['compose', 'up', '-d', '--wait'], { stdio: 'inherit' });
  if (docker.error || docker.status !== 0) {
    console.error('Não foi possível iniciar o PostgreSQL local. Verifique o Docker Desktop.');
    process.exit(1);
  }
  env.DATABASE_URL = 'postgresql://cotago:cotago_local@127.0.0.1:55432/investments';
  env.DIRECT_URL = env.DATABASE_URL;
  env.PIX_DATABASE_URL = 'postgresql://cotago:cotago_local@127.0.0.1:55433/pix_simulator';
  env.PIX_DIRECT_URL = env.PIX_DATABASE_URL;
} else if (mode === 'remote') {
  if (!existsSync('.env.remote.local')) {
    console.error('Crie .env.remote.local a partir de .env.remote.example antes de usar o modo remoto.');
    process.exit(1);
  }
  const remote = parseEnv(readFileSync('.env.remote.local', 'utf8'));
  if (!remote.DATABASE_URL) {
    console.error('DATABASE_URL é obrigatória em .env.remote.local.');
    process.exit(1);
  }
  for (const key of ['DATABASE_URL', 'DIRECT_URL', 'PIX_DATABASE_URL', 'PIX_DIRECT_URL']) {
    delete env[key];
  }
  Object.assign(env, remote);
} else {
  console.error('Ambiente inválido. Use local ou remote.');
  process.exit(1);
}
env.COTAGO_ENV = mode;
console.log(`Iniciando API no modo ${mode}.`);
const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev'], { stdio: 'inherit', env });
next.on('error', () => { console.error('Não foi possível iniciar o Next.js.'); process.exitCode = 1; });
next.on('exit', (code) => { process.exitCode = code ?? 1; });
