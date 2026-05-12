export interface WalletProps {
  id: string;
  playerId: string;
  balance: bigint;
  version: number;
  createdAt: Date;
}

export class Wallet {
  readonly id: string;
  readonly playerId: string;
  private _balance: bigint;
  private _version: number;
  readonly createdAt: Date;

  private constructor(props: WalletProps) {
    this.id = props.id;
    this.playerId = props.playerId;
    this._balance = props.balance;
    this._version = props.version;
    this.createdAt = props.createdAt;
  }

  static create(props: { id: string; playerId: string }): Wallet {
    return new Wallet({
      id: props.id,
      playerId: props.playerId,
      balance: 0n,
      version: 0,
      createdAt: new Date(),
    });
  }

  static reconstitute(props: WalletProps): Wallet {
    return new Wallet(props);
  }

  get balance(): bigint {
    return this._balance;
  }

  get version(): number {
    return this._version;
  }

  debit(amount: bigint): void {
    if (this._balance < amount) {
      throw new Error('Insufficient balance');
    }
    this._balance -= amount;
    this._version += 1;
  }

  credit(amount: bigint): void {
    this._balance += amount;
    this._version += 1;
  }
}
