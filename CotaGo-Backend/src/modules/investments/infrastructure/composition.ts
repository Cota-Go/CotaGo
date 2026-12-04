import { getPrismaClient } from "../../../infrastructure/database/prisma";
import { Orders, listOrders } from "../application/orders";
import { PixSimulator } from "./pix-simulator";
import { PrismaOrders } from "./prisma-orders";
import { isAddress, getAddress } from 'viem';

export function getOrders() {
  const rawPrice = process.env.PIX_UNIT_PRICE_CENTS ?? "1000";
  if (!/^[1-9][0-9]*$/.test(rawPrice)) throw new Error("PIX_UNIT_PRICE_CENTS inválido");
  const db = getPrismaClient();
  return new Orders(new PrismaOrders(db), new PixSimulator(process.env.PIX_SIMULATOR_URL ?? "", process.env.PIX_API_KEY ?? ""), process.env.PIX_CUSTODY_ACCOUNT_ID ?? "", Number(rawPrice), async id => {
    const investment = await db.investment.findUnique({ where: { id } });
    if (!investment?.active) return null;
    const legacy = process.env.SHARES_CONTRACT_ADDRESS ?? '';
    const contract = id === 'cotago-legacy' ? legacy : investment.contractAddress ?? '';
    if (!isAddress(contract) || (id !== 'cotago-legacy' && (!isAddress(legacy) || contract.toLowerCase() === legacy.toLowerCase()))) return null;
    return { id, name: investment.name, active: true, contractAddress: getAddress(contract), unitPriceCents: id === 'cotago-legacy' ? Number(rawPrice) : investment.unitPriceCents };
  });
}
export function getOrderRepository() { return new PrismaOrders(getPrismaClient()); }
export function getOrderHistory() {
  const repo = getOrderRepository();
  return { list: (userId: string, limit: number, before?: string) => listOrders(repo, userId, limit, before) };
}
