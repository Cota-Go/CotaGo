import assert from "node:assert/strict";
import { describe, it } from "node:test";
import hre from "hardhat";
import { keccak256, stringToHex, zeroAddress, zeroHash } from "viem";

const { viem } = await hre.network.create();
const [admin, minter, investor, other] = await viem.getWalletClients();
const publicClient = await viem.getPublicClient();
const payment = keccak256(stringToHex("simulated-payment-1"));

async function deploy() {
  const token = await viem.deployContract("CotaGoToken", [admin.account.address, minter.account.address]);
  const issuer = await viem.getContractAt("CotaGoToken", token.address, { client: { public: publicClient, wallet: minter } });
  const stranger = await viem.getContractAt("CotaGoToken", token.address, { client: { public: publicClient, wallet: other } });
  return { token, issuer, stranger };
}

describe("CotaGoToken", () => {
  it("emite cotas inteiras para o investidor e registra o pagamento", async () => {
    const { token, issuer } = await deploy();
    assert.equal(await token.read.decimals(), 0);
    await viem.assertions.emitWithArgs(issuer.write.issue([payment, investor.account.address, 10n]), token, "SharesIssued", [payment, investor.account.address, 10n]);
    assert.equal(await token.read.balanceOf([investor.account.address]), 10n);
    assert.equal(await token.read.totalSupply(), 10n);
    assert.equal(await token.read.processedPayments([payment]), true);
  });

  it("impede nova emissão para o mesmo pagamento mesmo com outros dados", async () => {
    const { token, issuer } = await deploy();
    await issuer.write.issue([payment, investor.account.address, 10n]);
    await viem.assertions.revertWithCustomError(issuer.write.issue([payment, other.account.address, 25n]), token, "PaymentAlreadyProcessed");
    assert.equal(await token.read.balanceOf([investor.account.address]), 10n);
    assert.equal(await token.read.balanceOf([other.account.address]), 0n);
    assert.equal(await token.read.totalSupply(), 10n);
  });

  it("rejeita emissão por conta sem permissão", async () => {
    const { token, stranger } = await deploy();
    await viem.assertions.revertWithCustomError(stranger.write.issue([payment, other.account.address, 1n]), token, "AccessControlUnauthorizedAccount");
    assert.equal(await token.read.processedPayments([payment]), false);
    assert.equal(await token.read.totalSupply(), 0n);
  });

  it("processa no máximo uma emissão concorrente para o mesmo pagamento", async () => {
    const { token, issuer, stranger } = await deploy();
    await token.write.grantRole([await token.read.MINTER_ROLE(), other.account.address]);
    const results = await Promise.allSettled([
      issuer.write.issue([payment, investor.account.address, 3n]),
      stranger.write.issue([payment, investor.account.address, 3n]),
    ]);
    assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
    assert.equal(results.filter(result => result.status === "rejected").length, 1);
    assert.equal(await token.read.balanceOf([investor.account.address]), 3n);
    assert.equal(await token.read.totalSupply(), 3n);
  });

  it("rejeita identificador, destino ou quantidade inválidos sem marcar pagamento", async () => {
    const { token, issuer } = await deploy();
    await viem.assertions.revertWithCustomError(issuer.write.issue([zeroHash, investor.account.address, 1n]), token, "InvalidPaymentId");
    await viem.assertions.revertWithCustomError(issuer.write.issue([payment, zeroAddress, 1n]), token, "InvalidAddress");
    await viem.assertions.revertWithCustomError(issuer.write.issue([payment, investor.account.address, 0n]), token, "InvalidQuantity");
    assert.equal(await token.read.processedPayments([payment]), false);
    assert.equal(await token.read.totalSupply(), 0n);
  });

  it("permite transferências entre carteiras na testnet", async () => {
    const { token, issuer } = await deploy();
    await issuer.write.issue([payment, investor.account.address, 2n]);
    const owned = await viem.getContractAt("CotaGoToken", token.address, { client: { public: publicClient, wallet: investor } });
    await owned.write.transfer([other.account.address, 1n]);
    assert.equal(await token.read.balanceOf([investor.account.address]), 1n);
    assert.equal(await token.read.balanceOf([other.account.address]), 1n);
  });
});
