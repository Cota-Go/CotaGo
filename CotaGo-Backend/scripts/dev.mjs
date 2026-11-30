import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const mode = process.argv[2];
const env = { ...process.env };
if (mode === 'remote') {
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
  console.error('Ambiente inválido. Use remote.');
  process.exit(1);
}
env.COTAGO_ENV = mode;
console.log(`Iniciando API no modo ${mode}.`);
const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev'], { stdio: 'inherit', env });
next.on('error', () => { console.error('Não foi possível iniciar o Next.js.'); process.exitCode = 1; });
next.on('exit', (code) => { process.exitCode = code ?? 1; });
