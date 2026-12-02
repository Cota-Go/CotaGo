# Serviços e ferramentas do CotaGo

Links públicos de acesso. Não registrar tokens, URLs com chave, senhas ou strings de conexão. Os ambientes DEV e DEMO devem ser identificados e separados antes do uso.

| Ferramenta | Uso | Acesso | Situação |
| --- | --- | --- | --- |
| GitHub | Código | https://github.com/Cota-Go/CotaGo-backend | Remoto configurado na raiz; separação dos repositórios pendente. |
| Neon | PostgreSQL remoto | https://console.neon.tech/ | Projeto vinculado; destino DEV/DEMO ainda não confirmado. |
| Render | Hospedagem futura das APIs | https://dashboard.render.com/ | Serviços e URLs ainda não confirmados. |
| Render — passkeys DEV | Associação Android pública | https://cotago-passkeys-dev.onrender.com/.well-known/assetlinks.json | Site estático gratuito, criado a partir de `develop`; publica somente a associação Android do APK DEV. Não é a API. |
| Expo / EAS | Desenvolvimento e builds Android | https://expo.dev/ | Aplicativo presente; builds e perfis ainda não confirmados. |
| Privy | Login e carteira | https://dashboard.privy.io/ | Integração ainda não configurada no backend. |
| Mercado Pago Developers | Investigação de pagamentos fictícios | https://www.mercadopago.com.br/developers/ | Payouts e contas de teste em avaliação; transferências entre contas e webhooks ainda não foram comprovados. |
| Alchemy | RPC para Base Sepolia | https://dashboard.alchemy.com/ | Chaves e ambientes ainda não confirmados. |
| Base Sepolia explorer | Transações de teste | https://sepolia.basescan.org/ | Contratos ainda não informados. |
| Docker | PostgreSQL local | https://www.docker.com/products/docker-desktop/ | Compose configurado; requer Docker Desktop. |

## Endereços locais

- API: http://localhost:3000/api/health
- PostgreSQL de investimentos: `127.0.0.1:55432`
- PostgreSQL do Pix fictício: `127.0.0.1:55433`

Os nomes `cotago-api-demo`, `cotago-pix-demo`, `cotago-dev` e `cotago-demo` são planos, não confirmação de recursos existentes.
