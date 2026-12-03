import { getPrismaClient } from "../src/infrastructure/database/prisma";
import { IssuanceWorker } from "../src/modules/investments/application/issuance-worker";
import { PrismaIssuanceRepository } from "../src/modules/investments/infrastructure/prisma-issuance-repository";
import { ViemIssuanceChain } from "../src/modules/investments/infrastructure/viem-issuance-chain";

const required = (name: string) => { const value = process.env[name]; if (!value) throw new Error(`${name} não configurada`); return value; };
async function main() {
  const chainId = Number(required("ISSUANCE_CHAIN_ID"));
  const confirmations = Number(process.env.ISSUANCE_CONFIRMATIONS ?? "2");
  const chain = new ViemIssuanceChain({
    rpcUrl: required("ISSUANCE_RPC_URL"), privateKey: required("ISSUANCE_PRIVATE_KEY"),
    contractAddress: required("ISSUANCE_CONTRACT_ADDRESS"), chainId,
    mode: required("COTAGO_ENV"), confirmations,
  });
  const db = getPrismaClient();
  const worker = new IssuanceWorker(new PrismaIssuanceRepository(db), chain);
  let stopping = false;
  process.on("SIGINT", () => { stopping = true; });
  process.on("SIGTERM", () => { stopping = true; });
  console.info("[emissão] processador iniciado");
  try {
    while (!stopping) {
      try {
        const result = await worker.runOnce();
        if (result !== "idle" && result !== "pending") console.info(`[emissão] estado: ${result}`);
      } catch {
        // Nunca registrar exceções do provedor, transações assinadas ou URLs de RPC.
        console.error("[emissão] falha; operação mantida para reconciliação");
      }
      if (!stopping) await new Promise(resolve => setTimeout(resolve, 5000));
    }
  } finally { await db.$disconnect(); }
}
main().catch(() => { console.error("[emissão] configuração inválida ou indisponível"); process.exitCode = 1; });
