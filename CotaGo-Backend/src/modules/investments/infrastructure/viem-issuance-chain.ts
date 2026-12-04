import { createPublicClient, createWalletClient, decodeEventLog, defineChain, encodeFunctionData, getAddress, http, isAddress, isHex, keccak256, parseAbi, parseTransaction, recoverTransactionAddress, TransactionReceiptNotFoundError, type Chain, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import type { Issuance, IssuanceChain, Observation, SignedIssuance } from "../application/issuance-worker";

const abi = parseAbi([
  "function issue(bytes32 paymentId, address investor, uint256 quantity)",
  "function processedPayments(bytes32 paymentId) view returns (bool)",
  "function MINTER_ROLE() view returns (bytes32)",
  "function hasRole(bytes32 role, address account) view returns (bool)",
  "event SharesIssued(bytes32 indexed paymentId, address indexed investor, uint256 quantity)",
]);
const local = defineChain({ id: 31337, name: "Hardhat local", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } } });

export class ViemIssuanceChain implements IssuanceChain {
  private readonly publicClient;
  private readonly walletClient;
  private readonly account;
  private readonly chain: Chain;
  private readonly contract;

  constructor(config: { rpcUrl: string; privateKey: string; contractAddress: string; chainId: number; mode: string; confirmations: number }) {
    const url = new URL(config.rpcUrl);
    if (url.username || url.password || url.hash) throw new Error("URL RPC inválida");
    if (config.chainId === 31337 && config.mode === "local" && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) this.chain = local;
    else if (config.chainId === 84532 && url.protocol === "https:") this.chain = baseSepolia;
    else throw new Error("Rede de emissão não permitida");
    if (!isAddress(config.contractAddress) || !isHex(config.privateKey) || config.privateKey.length !== 66 || !Number.isInteger(config.confirmations) || config.confirmations < 1) throw new Error("Configuração de emissão inválida");
    this.confirmations = config.confirmations;
    this.contract = getAddress(config.contractAddress);
    this.account = privateKeyToAccount(config.privateKey as Hex);
    this.publicClient = createPublicClient({ chain: this.chain, transport: http(config.rpcUrl, { timeout: 10000, retryCount: 0 }) });
    this.walletClient = createWalletClient({ account: this.account, chain: this.chain, transport: http(config.rpcUrl, { timeout: 10000, retryCount: 0 }) });
  }
  private readonly confirmations: number;

  private async verifyNetwork() {
    if (await this.publicClient.getChainId() !== this.chain.id) throw new Error("RPC conectado à rede incorreta");
  }
  private validateItem(item: Issuance) {
    if (!isHex(item.paymentId) || item.paymentId.length !== 66 || !isAddress(item.walletAddress) || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) throw new Error("Dados de emissão inválidos");
  }
  private async validateSigned(item: Issuance) {
    this.validateItem(item);
    if (item.chainId !== this.chain.id || item.contractAddress?.toLowerCase() !== this.contract.toLowerCase() || item.issuerAddress?.toLowerCase() !== this.account.address.toLowerCase() || !item.signedTransaction || !isHex(item.signedTransaction) || !item.transactionHash || keccak256(item.signedTransaction).toLowerCase() !== item.transactionHash.toLowerCase()) throw new Error("Transação registrada não corresponde à configuração");
    const transaction = parseTransaction(item.signedTransaction);
    const sender = await recoverTransactionAddress({ serializedTransaction: item.signedTransaction as Parameters<typeof recoverTransactionAddress>[0]["serializedTransaction"] });
    const expectedData = encodeFunctionData({ abi, functionName: "issue", args: [item.paymentId as Hex, getAddress(item.walletAddress), BigInt(item.quantity)] });
    if (transaction.chainId !== this.chain.id || transaction.to?.toLowerCase() !== this.contract.toLowerCase() || transaction.data?.toLowerCase() !== expectedData.toLowerCase() || (transaction.value ?? BigInt(0)) !== BigInt(0) || sender.toLowerCase() !== this.account.address.toLowerCase()) throw new Error("Transação assinada não corresponde à ordem");
  }

  async prepare(item: Issuance): Promise<SignedIssuance> {
    this.validateItem(item);
    await this.verifyNetwork();
    const role = await this.publicClient.readContract({ address: this.contract, abi, functionName: "MINTER_ROLE" });
    if (!await this.publicClient.readContract({ address: this.contract, abi, functionName: "hasRole", args: [role, this.account.address] })) throw new Error("Emissor sem permissão no contrato");
    if (await this.publicClient.readContract({ address: this.contract, abi, functionName: "processedPayments", args: [item.paymentId as Hex] })) throw new Error("Pagamento já registrado no contrato; conciliação necessária");
    const data = encodeFunctionData({ abi, functionName: "issue", args: [item.paymentId as Hex, getAddress(item.walletAddress), BigInt(item.quantity)] });
    const request = await this.walletClient.prepareTransactionRequest({ account: this.account, to: this.contract, data });
    const signedTransaction = await this.walletClient.signTransaction(request);
    return { chainId: this.chain.id, contractAddress: this.contract, issuerAddress: this.account.address, signedTransaction, transactionHash: keccak256(signedTransaction) };
  }

  async broadcast(item: Issuance) {
    await this.validateSigned(item);
    await this.verifyNetwork();
    const hash = await this.walletClient.sendRawTransaction({ serializedTransaction: item.signedTransaction as Hex });
    if (hash.toLowerCase() !== item.transactionHash!.toLowerCase()) throw new Error("Hash de transação divergente");
  }

  async observe(item: Issuance): Promise<Observation> {
    await this.validateSigned(item);
    await this.verifyNetwork();
    let receipt;
    try { receipt = await this.publicClient.getTransactionReceipt({ hash: item.transactionHash as Hex }); }
    catch (error) { if (error instanceof TransactionReceiptNotFoundError) return { kind: "pending" }; throw error; }
    const height = await this.publicClient.getBlockNumber();
    if (height < receipt.blockNumber + BigInt(this.confirmations - 1)) return { kind: "pending" };
    const block = await this.publicClient.getBlock({ blockNumber: receipt.blockNumber });
    if (block.hash !== receipt.blockHash) return { kind: "pending" };
    if (receipt.transactionHash.toLowerCase() !== item.transactionHash!.toLowerCase() || receipt.to?.toLowerCase() !== this.contract.toLowerCase() || receipt.from.toLowerCase() !== this.account.address.toLowerCase()) throw new Error("Transação confirmada divergente");
    if (receipt.status === "reverted") return { kind: "reverted" };
    const matching = receipt.logs.some((log) => {
      if (log.address.toLowerCase() !== this.contract.toLowerCase()) return false;
      try {
        const event = decodeEventLog({ abi, data: log.data, topics: log.topics });
        return event.eventName === "SharesIssued" && event.args.paymentId.toLowerCase() === item.paymentId.toLowerCase() && event.args.investor.toLowerCase() === item.walletAddress.toLowerCase() && event.args.quantity === BigInt(item.quantity);
      } catch { return false; }
    });
    if (!matching) throw new Error("Evento de emissão não corresponde à ordem");
    return { kind: "confirmed", block: receipt.blockNumber };
  }
}
