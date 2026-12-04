import { readFile, mkdir, open } from 'node:fs/promises';
import { dirname } from 'node:path';
import { encodeDeployData, getAddress, getContractAddress, keccak256, parseTransaction, recoverTransactionAddress } from 'viem';

// An incomplete or altered journal stops the process instead of risking a second deployment.
export async function deployOnce({ publicClient, walletClient, account, artifact, admin, minter, journalPath, chainId, confirmations = 2 }) {
  if (await publicClient.getChainId() !== chainId) throw new Error('RPC conectado à rede incorreta.');
  const data = encodeDeployData({ abi: artifact.abi, bytecode: artifact.bytecode, args: [admin, minter] });
  let journal;
  try {
    journal = JSON.parse(await readFile(journalPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error('Registro de publicação inválido ou inacessível; não é seguro publicar novamente.');
    const request = await walletClient.prepareTransactionRequest({ account, data });
    const raw = await walletClient.signTransaction(request);
    const tx = parseTransaction(raw);
    journal = { chainId, deployer: account.address, admin, minter, hash: keccak256(raw), raw, nonce: tx.nonce, contractAddress: getContractAddress({ from: account.address, nonce: BigInt(tx.nonce) }) };
    await mkdir(dirname(journalPath), { recursive: true });
    const file = await open(journalPath, 'wx', 0o600);
    try { await file.writeFile(JSON.stringify(journal, null, 2)); await file.sync(); } finally { await file.close(); }
  }
  const tx = parseTransaction(journal.raw);
  if (journal.chainId !== chainId || tx.chainId !== chainId || tx.to || tx.data !== data || keccak256(journal.raw) !== journal.hash ||
      getAddress(await recoverTransactionAddress({ serializedTransaction: journal.raw })) !== getAddress(account.address) ||
      getAddress(journal.admin) !== getAddress(admin) || getAddress(journal.minter) !== getAddress(minter) ||
      getAddress(journal.contractAddress) !== getAddress(getContractAddress({ from: account.address, nonce: BigInt(tx.nonce) }))) {
    throw new Error('Registro de publicação não corresponde à configuração; não será reenviado.');
  }
  let receipt;
  try { receipt = await publicClient.getTransactionReceipt({ hash: journal.hash }); }
  catch (error) { if (error.name !== 'TransactionReceiptNotFoundError') throw error; }
  if (!receipt) {
    try { await publicClient.sendRawTransaction({ serializedTransaction: journal.raw }); }
    catch (error) {
      // The node may have accepted the request even if its response was lost.
      try { await publicClient.getTransaction({ hash: journal.hash }); }
      catch { throw new Error(`Envio incerto. Consulte o hash ${journal.hash} e repita com o mesmo registro local.`, { cause: error }); }
    }
  }
  receipt = await publicClient.waitForTransactionReceipt({ hash: journal.hash, confirmations, timeout: 180_000 });
  if (receipt.status !== 'success' || receipt.transactionHash !== journal.hash || !receipt.contractAddress || getAddress(receipt.contractAddress) !== getAddress(journal.contractAddress)) throw new Error(`Publicação não confirmada com sucesso: ${journal.hash}`);
  const hasRole = await publicClient.readContract({ address: receipt.contractAddress, abi: artifact.abi, functionName: 'hasRole', args: [keccak256(new TextEncoder().encode('MINTER_ROLE')), minter] });
  const hasAdminRole = await publicClient.readContract({ address: receipt.contractAddress, abi: artifact.abi, functionName: 'hasRole', args: [`0x${'00'.repeat(32)}`, admin] });
  const decimals = await publicClient.readContract({ address: receipt.contractAddress, abi: artifact.abi, functionName: 'decimals' });
  if (!hasRole || !hasAdminRole || decimals !== 0) throw new Error('Contrato confirmado, mas sua configuração não passou na validação.');
  return { hash: journal.hash, contractAddress: receipt.contractAddress, chainId };
}
