import type { Wallet } from '../wallet.entity';

export interface IWalletRepository {
  findById(id: string): Promise<Wallet | null>;
  findByPlayerId(playerId: string): Promise<Wallet | null>;
  /** betId and type are required when saving with a transaction (debit/credit). Omit for initial wallet creation. */
  save(wallet: Wallet, betId?: string, type?: string): Promise<void>;
}
