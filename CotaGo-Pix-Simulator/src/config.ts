export function config(env: NodeJS.ProcessEnv) {
  const required = (name: string) => {
    const value = env[name];
    if (!value) throw new Error(`Missing ${name}`);
    return value;
  };
  const port = Number(env.PORT ?? 3001);
  const initialBalanceCents = Number(env.PIX_INITIAL_BALANCE_CENTS ?? 100000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  if (!Number.isInteger(initialBalanceCents) || initialBalanceCents < 0 || initialBalanceCents > 2000000000) throw new Error("Invalid PIX_INITIAL_BALANCE_CENTS");
  const webhookUrl = new URL(required("PIX_WEBHOOK_URL"));
  if (webhookUrl.protocol !== "https:" && !(env.COTAGO_ENV === "local" && webhookUrl.protocol === "http:")) throw new Error("PIX_WEBHOOK_URL must use HTTPS outside local development");
  if (webhookUrl.username || webhookUrl.password) throw new Error("PIX_WEBHOOK_URL must not contain credentials");
  const apiKey = required("PIX_API_KEY");
  const webhookSecret = required("PIX_WEBHOOK_SECRET");
  if (apiKey.length < 32 || webhookSecret.length < 32) throw new Error("PIX secrets must contain at least 32 characters");
  return { port, initialBalanceCents, apiKey, webhookSecret, webhookUrl: webhookUrl.toString(), databaseUrl: required("DATABASE_URL") };
}
