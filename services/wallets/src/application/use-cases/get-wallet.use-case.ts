import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { IWalletRepository } from '../../domain/repositories/wallet.repository';
import { WALLET_REPOSITORY } from '../../infrastructure/injection-tokens';

@Injectable()
export class GetWalletUseCase {
  constructor(
    @Inject(WALLET_REPOSITORY) private readonly walletRepo: IWalletRepository,
  ) {}

  async execute(input: { playerId: string }): Promise<{ walletId: string; playerId: string; balance: string }> {
    const wallet = await this.walletRepo.findByPlayerId(input.playerId);
    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    return { walletId: wallet.id, playerId: wallet.playerId, balance: wallet.balance.toString() };
  }
}
