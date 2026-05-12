import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Wallet } from '../../domain/wallet.entity';
import type { IWalletRepository } from '../../domain/repositories/wallet.repository';
import { WALLET_REPOSITORY } from '../../infrastructure/injection-tokens';

@Injectable()
export class CreateWalletUseCase {
  constructor(
    @Inject(WALLET_REPOSITORY) private readonly walletRepo: IWalletRepository,
  ) {}

  async execute(input: { playerId: string }): Promise<{ walletId: string; playerId: string; balance: string }> {
    const existing = await this.walletRepo.findByPlayerId(input.playerId);
    if (existing) {
      throw new ConflictException('Wallet already exists for this player');
    }

    const wallet = Wallet.create({ id: randomUUID(), playerId: input.playerId });
    await this.walletRepo.save(wallet);

    return { walletId: wallet.id, playerId: wallet.playerId, balance: '0' };
  }
}
