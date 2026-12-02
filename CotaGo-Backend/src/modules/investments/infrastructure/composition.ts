import { getPrismaClient } from "../../../infrastructure/database/prisma";
import { Orders } from "../application/orders";
import { PixSimulator } from "./pix-simulator";
import { PrismaOrders } from "./prisma-orders";

export function getOrders() {
  const rawPrice = process.env.PIX_UNIT_PRICE_CENTS ?? "1000";
  if (!/^[1-9][0-9]*$/.test(rawPrice)) throw new Error("PIX_UNIT_PRICE_CENTS inválido");
  return new Orders(new PrismaOrders(getPrismaClient()), new PixSimulator(process.env.PIX_SIMULATOR_URL ?? "", process.env.PIX_API_KEY ?? ""), process.env.PIX_CUSTODY_ACCOUNT_ID ?? "", Number(rawPrice));
}
export function getOrderRepository() { return new PrismaOrders(getPrismaClient()); }
