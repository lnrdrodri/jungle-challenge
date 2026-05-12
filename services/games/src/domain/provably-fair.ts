import { createHash, createHmac, randomBytes } from 'crypto';

export class ProvablyFair {
  static generateServerSeed(): string {
    return randomBytes(32).toString('hex');
  }

  static hashServerSeed(serverSeed: string): string {
    return createHash('sha256').update(serverSeed).digest('hex');
  }

  static computeCrashPoint(serverSeed: string, roundNumber: number): number {
    const hmac = createHmac('sha256', serverSeed)
      .update(roundNumber.toString())
      .digest('hex');

    const h = parseInt(hmac.slice(0, 13), 16);
    const e = Math.pow(2, 52);
    const result = Math.floor((100 * e) / (e - h));

    if (result % 33 === 0) {
      return 100;
    }

    return Math.max(101, result);
  }

  static verify(
    serverSeed: string,
    serverSeedHash: string,
    roundNumber: number,
    claimedCrashPoint: number,
  ): boolean {
    const actualHash = ProvablyFair.hashServerSeed(serverSeed);
    if (actualHash !== serverSeedHash) {
      return false;
    }
    const actualCrashPoint = ProvablyFair.computeCrashPoint(serverSeed, roundNumber);
    return actualCrashPoint === claimedCrashPoint;
  }
}
