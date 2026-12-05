import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mobile = join(root, 'CotaGo-Mobile');
const env = join(mobile, '.env.local');
if (!existsSync(env)) {
  try {
    copyFileSync(join(mobile, '.env.example'), env, 1);
    console.log('Configuração pública criada em CotaGo-Mobile/.env.local. A API da demonstração é compartilhada.');
    console.log('Arquivo CotaGo-Mobile/.env.local criado. Preencha as configurações públicas do ambiente antes de usar o aplicativo.');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

const expo = join(mobile, 'node_modules', 'expo', 'bin', 'cli');
if (!existsSync(expo)) {
  if (!process.env.npm_execpath) {
    console.error('Execute este comando usando npm run dev:mobile.');
    process.exit(1);
  }
  console.log('Instalando as dependências do aplicativo...');
  const install = spawnSync(process.execPath, [process.env.npm_execpath, 'ci'], { cwd: mobile, stdio: 'inherit' });
  if (install.error || install.status !== 0) {
    console.error('Não foi possível instalar as dependências do aplicativo.');
    process.exit(1);
  }
}

const child = spawn(process.execPath, [expo, 'start', '--dev-client'], { cwd: mobile, stdio: 'inherit' });
child.on('error', () => { console.error('Não foi possível iniciar o Expo.'); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = code ?? 1; });
