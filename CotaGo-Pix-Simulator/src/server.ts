import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { config } from "./config";
import { createHttpServer } from "./http";
import { Simulator } from "./service";
import { deliverPending } from "./webhooks";

const settings = config(process.env);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: settings.databaseUrl }) });
const server = createHttpServer(new Simulator(db, settings.initialBalanceCents), settings.apiKey);
let delivering = false;
async function tick() {
  if (delivering) return;
  delivering = true;
  try { await deliverPending(db, settings.webhookUrl, settings.webhookSecret); }
  catch { console.error(JSON.stringify({ event: "webhook.worker.error" })); }
  finally { delivering = false; }
}
const timer = setInterval(() => { void tick(); }, 3000);
server.listen(settings.port, "0.0.0.0", () => { console.info(JSON.stringify({ event: "server.started", port: settings.port, mode: "simulated" })); void tick(); });
async function shutdown() { clearInterval(timer); server.close(); await db.$disconnect(); }
process.on("SIGTERM", () => { void shutdown(); });
process.on("SIGINT", () => { void shutdown(); });
