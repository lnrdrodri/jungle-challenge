import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { GetWalletUseCase } from '../../../src/application/use-cases/get-wallet.use-case';
import type { IWalletRepository } from '../../../src/domain/repositories/wallet.repository';
import { Wallet } from '../../../src/domain/wallet.entity';
import { NotFoundException } from '@nestjs/common';

describe('GetWalletUseCase', () => {
  let walletRepo: IWalletRepository;
  let useCase: GetWalletUseCase;

  beforeEach(() => {
    walletRepo = {
      findByPlayerId: mock(() => Promise.resolve(null)),
      save: mock(() => Promise.resolve()),
    } satisfies IWalletRepository;

    useCase = new GetWalletUseCase(walletRepo as any);
  });

  it('returns wallet data when found', async () => {
    const wallet = Wallet.reconstitute({
      id: 'w1',
      playerId: 'p1',
      balance: 2500n,
      version: 3,
      createdAt: new Date(),
    });

    (walletRepo.findByPlayerId as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve(wallet),
    );

    const result = await useCase.execute({ playerId: 'p1' });
    expect(result.walletId).toBe('w1');
    expect(result.playerId).toBe('p1');
    expect(result.balance).toBe('2500');
  });

  it('throws NotFoundException when wallet is not found', async () => {
    await expect(useCase.execute({ playerId: 'p1' })).rejects.toBeInstanceOf(NotFoundException);
  });
});
