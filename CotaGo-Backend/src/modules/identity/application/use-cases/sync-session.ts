import type { AuthenticationProvider } from "../authentication-provider";
import type { IdentityService } from "../services/identity-service";
import type { WalletProvisioner } from "../wallet-provisioner";

export class SyncSession {
  constructor(private readonly provider: AuthenticationProvider, private readonly identity: IdentityService, private readonly wallet: WalletProvisioner) {}

  async execute(token: string) {
    const debug = process.env.NODE_ENV === "development" && process.env.COTAGO_ENV === "local";
    let step = "verificação da sessão";
    try {
      if (debug) console.info("[CotaGo] Sessão: iniciando verificação da sessão");
      const verified = await this.provider.verifyUser(token);
      if (debug) console.info("[CotaGo] Sessão: verificação da sessão concluída");
      step = "provisionamento da carteira";
      if (debug) console.info("[CotaGo] Sessão: iniciando provisionamento da carteira");
      const address = await this.wallet.ensureWallet(verified.privyUserId);
      if (debug) console.info("[CotaGo] Sessão: provisionamento da carteira concluído");
      step = "persistência";
      if (debug) console.info("[CotaGo] Sessão: iniciando persistência");
      const result = await this.identity.syncVerifiedIdentity(verified.privyUserId, address);
      if (debug) console.info("[CotaGo] Sessão: persistência concluída");
      return result;
    } catch (error) {
      if (debug) console.info(`[CotaGo] Sessão: falha na etapa de ${step}`);
      throw error;
    }
  }
}
