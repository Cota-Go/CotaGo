import { createPublicClient, http, isAddress, parseAbi } from "viem";
import { baseSepolia } from "viem/chains";

const abi = parseAbi(["function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)"]);

export async function getShareBalance(wallet: string, selectedContract?: string): Promise<string> {
  const rpc = process.env.SHARES_RPC_URL;
  const contract = selectedContract ?? process.env.SHARES_CONTRACT_ADDRESS;
  if (!rpc || !contract || !isAddress(contract) || !isAddress(wallet)) throw new Error("Configuração de saldo indisponível");
  const url = new URL(rpc);
  if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error("RPC inválido");
  const client = createPublicClient({ chain: baseSepolia, transport: http(rpc, { timeout: 10000, retryCount: 0 }) });
  if (await client.getChainId() !== baseSepolia.id) throw new Error("Rede incorreta");
  const [balance, decimals] = await Promise.all([
    client.readContract({ address: contract, abi, functionName: "balanceOf", args: [wallet] }),
    client.readContract({ address: contract, abi, functionName: "decimals" }),
  ]);
  if (decimals !== 0) throw new Error("Contrato incompatível");
  return balance.toString();
}
