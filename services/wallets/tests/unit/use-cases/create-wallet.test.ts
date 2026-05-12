import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { CreateWalletUseCase } from '../../../src/application/use-cases/create-wallet.use-case';
import type { IWalletRepository } from '../../../src/domain/repositories/wallet.repository';
import { ConflictException } from '@nestjs/common';

describe('CreateWalletUseCase', () => {
  let walletRepo: IWalletRepository;
  let useCase: CreateWalletUseCase;

  beforeEach(() => {
    walletRepo = {
      findByPlayerId: mock(() => Promise.resolve(null)),
      save: mock(() => Promise.resolve()),
    } satisfies IWalletRepository;

    useCase = new CreateWalletUseCase(walletRepo as any);
  });

  it('creates and returns wallet with balance 0', async () => {
    const result = await useCase.execute({ playerId: 'p1' });

    expect(typeof result.walletId).toBe('string');
    expect(result.playerId).toBe('p1');
    expect(result.balance).toBe('0');
    expect(walletRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when wallet already exists', async () => {
    (walletRepo.findByPlayerId as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve({ id: 'w1', playerId: 'p1', balance: 0n, version: 0, createdAt: new Date() } as any),
    );

    await expect(useCase.execute({ playerId: 'p1' })).rejects.toBeInstanceOf(ConflictException);
    expect(walletRepo.save).not.toHaveBeenCalled();
  });
});
