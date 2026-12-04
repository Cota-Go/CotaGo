import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

// Local-only credentials; never overwrite a developer's existing configuration.
const secret = () => randomBytes(32).toString('hex');
try {
  writeFileSync('.env.pix.local', [
    '# Segredos exclusivos para o simulador local de dinheiro fictício.',
    `PIX_API_KEY=${secret()}`,
    `PIX_WEBHOOK_SECRET=${secret()}`,
    '',
  ].join('\n'), { flag: 'wx', mode: 0o600 });
  console.log('Configuração local do simulador criada em .env.pix.local.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
}
