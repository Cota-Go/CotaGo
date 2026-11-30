---
name: privy
description: Use when building wallet infrastructure, authentication systems, or
  financial applications. Reach for Privy when you need to create embedded
  wallets, manage user authentication, execute transactions, enforce spending
  policies, or build treasury/agent wallet systems across multiple blockchains.
metadata:
  mintlify-proj: privy
  version: "1.0"
---

# Privy Skill Reference

## Product summary

Privy is a programmable wallet infrastructure platform that enables developers to build secure financial applications with embedded wallets, authentication, and transaction execution. Use Privy to create non-custodial wallets for users, manage organization wallets, build agent wallets, or operate treasuries across Ethereum, Solana, Tempo, Bitcoin, and 50+ blockchains.

**Key entry points:**
- **React SDK**: `PrivyProvider` wraps your app; use hooks like `usePrivy()`, `useWallets()`, `useSwap()`, `useTransfer()`
- **Node.js SDK**: `PrivyClient` initialized with app ID and secret; methods for wallet/user management
- **REST API**: All endpoints require Basic Auth (app ID:secret) and `privy-app-id` header
- **Dashboard**: Configure apps, authentication methods, policies, and authorization keys at https://dashboard.privy.io
- **Primary docs**: https://docs.privy.io

## When to use

Reach for Privy when:

- **Building user wallets**: Create embedded wallets for consumers without requiring seed phrase management
- **Implementing authentication**: Set up email, social, passkey, or wallet-based login flows
- **Executing transactions**: Sign and broadcast transactions on any supported blockchain
- **Enforcing spending controls**: Define policies that limit transaction amounts, recipients, or contract interactions
- **Building multi-party workflows**: Set up approval workflows, quorum signatures, or maker-checker patterns
- **Managing organization/treasury wallets**: Create wallets owned by teams or businesses with role-based access
- **Building agent wallets**: Create autonomous wallets with scoped permissions and policy guardrails
- **Integrating with external wallets**: Connect MetaMask, Phantom, or other third-party wallets to your app

## Quick reference

### SDK initialization

| Platform | Code |
|----------|------|
| **React** | `<PrivyProvider appId="..." clientId="..." config={{...}}>` |
| **Node.js** | `new PrivyClient({appId: '...', appSecret: '...'})` |
| **REST API** | `curl -u "appId:appSecret" -H "privy-app-id: appId" https://api.privy.io/v1/...` |

### Common hooks (React)

| Hook | Purpose |
|------|---------|
| `usePrivy()` | Access auth state, user, login/logout methods |
| `useWallets()` | Get user's embedded/external wallets |
| `useEmbeddedWallet()` | Access specific embedded wallet methods |
| `useSwap()` | Execute token swaps |
| `useTransfer()` | Execute crypto transfers |
| `useLoginWithEmail()` | Email OTP authentication |

### Common methods (Node.js)

| Method | Purpose |
|--------|---------|
| `wallets.create()` | Create a new wallet |
| `wallets.get()` | Fetch wallet by ID |
| `wallets.ethereum.sendTransaction()` | Send EVM transaction |
| `wallets.solana.signAndSendTransaction()` | Send Solana transaction |
| `users.create()` | Create user object |
| `users.get()` | Fetch user by ID |

### Dashboard configuration paths

| Setting | Location |
|---------|----------|
| App ID & Secret | Configuration > App settings > Basics |
| Authentication methods | Configuration > Login methods |
| Authorization keys | Wallets > Authorization keys |
| Policies | Wallets > Policies |
| Webhooks | Configuration > Webhooks |
| UI customization | Configuration > UI components |

## Decision guidance

### When to use embedded vs external wallets

| Scenario | Use embedded | Use external |
|----------|-------------|-------------|
| New users, consumer apps | ✓ | |
| Users with existing wallets | | ✓ |
| Seamless onboarding | ✓ | |
| Power users, crypto-native | | ✓ |
| Non-custodial requirement | ✓ | ✓ |
| Privy key management | ✓ | |

### When to use client-side vs server-side signing

| Scenario | Client-side | Server-side |
|----------|------------|------------|
| User-initiated transactions | ✓ | |
| Automated operations | | ✓ |
| Limit orders, rebalancing | | ✓ |
| User approval required | ✓ | |
| Scoped permissions needed | | ✓ |
| Agent/bot operations | | ✓ |

### When to use policies vs MFA

| Scenario | Use policies | Use MFA |
|----------|------------|---------|
| Limit transaction amounts | ✓ | |
| Restrict recipient addresses | ✓ | |
| Require user verification | | ✓ |
| Prevent contract interactions | ✓ | |
| Sensitive action confirmation | | ✓ |
| Automated enforcement | ✓ | |

## Workflow

### 1. Set up your Privy app

- Create app in Privy Dashboard
- Copy app ID and app secret
- Configure authentication methods (email, social, passkeys, etc.)
- Set up app clients if using multiple environments
- Enable webhooks if monitoring events

### 2. Initialize SDK in your application

**React:**
```tsx
<PrivyProvider appId="..." clientId="..." config={{embeddedWallets: {ethereum: {createOnLogin: 'users-without-wallets'}}}}>
  <App />
</PrivyProvider>
```

**Node.js:**
```ts
const privy = new PrivyClient({appId: '...', appSecret: '...'});
```

### 3. Implement authentication

- Use `usePrivy()` hook (React) or `users.create()` (Node.js)
- Choose login method: email, social, passkey, wallet, or custom JWT
- Handle auth state with `ready` flag before consuming Privy state
- Verify tokens server-side if using custom auth

### 4. Create or access wallets

- Embedded wallets auto-create on login (if configured)
- Fetch wallet with `useWallets()` (React) or `wallets.get()` (Node.js)
- For server-side wallets, create with `wallets.create()` and assign authorization keys
- Store wallet ID for later reference

### 5. Define policies (if needed)

- Create policy via Dashboard or `policies.create()` API
- Specify constraints: transaction limits, approved recipients, contract interactions
- Attach policy to wallet or authorization key
- Test policy enforcement in sandbox before production

### 6. Execute transactions

**React (user-initiated):**
```tsx
const {sendTransaction} = useEmbeddedWallet();
const hash = await sendTransaction({to: '0x...', value: '...'});
```

**Node.js (server-side):**
```ts
const tx = await privy.wallets.ethereum.sendTransaction(walletId, {to: '0x...', value: '...'});
```

### 7. Monitor with webhooks

- Subscribe to events: `wallet.funds_deposited`, `transaction.confirmed`, `wallet_action.transfer.succeeded`
- Verify webhook signatures using your app secret
- Handle retries (webhooks retry with exponential backoff)
- Use `event_id` to deduplicate

### 8. Verify and test

- Test in sandbox environment first
- Check wallet balances with `wallets.getBalance()`
- Verify transaction status with `transactions.get()`
- Monitor logs and error responses
- Test policy enforcement with edge cases

## Common gotchas

- **HTTPS required**: Embedded wallets only work in secure contexts (https://). Localhost is treated as secure by browsers, but http:// deployments will fail silently.

- **App secret exposure**: Never expose app secret in client-side code. Use it only on your backend. If exposed, regenerate immediately in Dashboard.

- **Missing privy-app-id header**: REST API calls require both Basic Auth (app ID:secret) AND the `privy-app-id` header. Requests missing either are rejected.

- **Wallet funds required**: Transactions fail if wallet has insufficient balance. Use testnet faucets for testing or fund wallets before sending transactions.

- **Rate limits**: REST API is rate-limited. Implement exponential backoff retry logic. Batch requests when possible and cache results.

- **Policy evaluation timing**: Policies are evaluated at request time. Changes to policies don't affect in-flight transactions; only new requests are evaluated against updated policies.

- **Authorization key recovery**: Private keys for authorization keys are generated on your device and never stored by Privy. If lost, they cannot be recovered—regenerate and update your wallet configuration.

- **Webhook ordering**: Webhooks can arrive out of order. Use the `sequence` field to detect and ignore out-of-order events.

- **Stale auth tokens**: User access tokens expire. Refresh tokens before making authenticated requests. React SDK handles this automatically; Node.js requires manual refresh.

- **Chain-specific parameters**: Different blockchains require different parameters (e.g., Solana uses `blockhash`, Ethereum uses `gasPrice`). Verify chain-specific docs before sending transactions.

- **Policy syntax errors**: Policy conditions use a specific JSON format. Validate policy JSON before creating; invalid syntax will be rejected at creation time.

- **External wallet connection**: External wallets (MetaMask, Phantom) require user approval. Don't assume a wallet is connected; check `useWallets()` state first.

## Verification checklist

Before submitting work with Privy:

- [ ] App ID and secret are stored securely (never in client code)
- [ ] PrivyProvider wraps your app and `ready` flag is checked before using Privy state
- [ ] Wallets are created or fetched before attempting transactions
- [ ] Wallet has sufficient balance for transactions (testnet faucet or funded)
- [ ] Policies are defined and tested if enforcing spending limits
- [ ] Authorization keys are securely stored if using server-side signing
- [ ] Webhooks are subscribed and signatures verified if monitoring events
- [ ] Error handling covers rate limits, expired tokens, and transaction failures
- [ ] HTTPS is enabled for production (or localhost for development)
- [ ] Tested in sandbox environment before deploying to production
- [ ] Rate limit retry logic is implemented for REST API calls
- [ ] User authentication flow is complete (login method configured and tested)

## Resources

- **Comprehensive page listing**: https://docs.privy.io/llms.txt
- **API Reference**: https://docs.privy.io/api-reference/introduction
- **Key Concepts**: https://docs.privy.io/basics/key-concepts
- **Controls & Policies**: https://docs.privy.io/controls/overview

---

> For additional documentation and navigation, see: https://docs.privy.io/llms.txt