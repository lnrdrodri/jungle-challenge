import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { HandleCashoutCreditUseCase } from '../../../src/application/use-cases/handle-cashout-credit.use-case';
import type { IWalletRepository } from '../../../src/domain/repositories/wallet.repository';
import { Wallet } from '../../../src/domain/wallet.entity';

function makeWallet(balance = 0n): Wallet {
  return Wallet.reconstitute({ id: 'w1', playerId: 'p1', balance, version: 0, createdAt: new Date() });
}

const INPUT = { betId: 'bet-1', playerId: 'p1', amount: 1500n };

describe('HandleCashoutCreditUseCase', () => {
  let walletRepo: IWalletRepository;
  let useCase: HandleCashoutCreditUseCase;

  beforeEach(() => {
    walletRepo = {
      findById: mock(() => Promise.resolve(null)),
      findByPlayerId: mock(() => Promise.resolve(makeWallet())),
      save: mock(() => Promise.resolve()),
    } satisfies IWalletRepository;

    useCase = new HandleCashoutCreditUseCase(walletRepo as any);
  });

  it('credits wallet and saves with betId + CASHOUT_CREDIT', async () => {
    await useCase.execute(INPUT);

    expect(walletRepo.save).toHaveBeenCalledWith(expect.anything(), 'bet-1', 'CASHOUT_CREDIT');
  });

  it('returns silently when wallet is not found', async () => {
    (walletRepo.findByPlayerId as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve(null),
    );

    await useCase.execute(INPUT);

    expect(walletRepo.save).not.toHaveBeenCalled();
  });

  it('ignores "Duplicate transaction" error silently', async () => {
    (walletRepo.save as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.reject(new Error('Duplicate transaction')),
    );

    await expect(useCase.execute(INPUT)).resolves.toBeUndefined();
  });

  it('propagates other save errors', async () => {
    (walletRepo.save as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.reject(new Error('Network error')),
    );

    await expect(useCase.execute(INPUT)).rejects.toThrow('Network error');
  });
});
