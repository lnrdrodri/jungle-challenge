import { BetStatus } from './bet.status';
import { DomainEvent } from './events/domain-event';
import { BetPlacedEvent } from './events/bet-placed.event';
import { BetActivatedEvent } from './events/bet-activated.event';
import { BetCancelledEvent } from './events/bet-cancelled.event';
import { PlayerCashedOutEvent } from './events/player-cashed-out.event';

export interface BetProps {
  id: string;
  roundId: string;
  playerId: string;
  playerUsername: string;
  amount: bigint;
  status: BetStatus;
  cashoutMultiplier: number | null;
  payout: bigint | null;
  createdAt: Date;
}

export interface CreateBetProps {
  id: string;
  roundId: string;
  playerId: string;
  playerUsername: string;
  amount: bigint;
}

const MIN_BET = 100n;
const MAX_BET = 100000n;

export class Bet {
  readonly id: string;
  readonly roundId: string;
  readonly playerId: string;
  readonly playerUsername: string;
  readonly amount: bigint;
  readonly createdAt: Date;

  private _status: BetStatus;
  private _cashoutMultiplier: number | null;
  private _payout: bigint | null;
  private _domainEvents: DomainEvent[] = [];

  private constructor(props: BetProps) {
    this.id = props.id;
    this.roundId = props.roundId;
    this.playerId = props.playerId;
    this.playerUsername = props.playerUsername;
    this.amount = props.amount;
    this.createdAt = props.createdAt;
    this._status = props.status;
    this._cashoutMultiplier = props.cashoutMultiplier;
    this._payout = props.payout;
  }

  static create(props: CreateBetProps): Bet {
    if (props.amount < MIN_BET || props.amount > MAX_BET) {
      throw new Error(
        `Bet amount must be between ${MIN_BET} and ${MAX_BET} cents, got ${props.amount}`,
      );
    }

    const bet = new Bet({
      ...props,
      status: BetStatus.PENDING_WALLET,
      cashoutMultiplier: null,
      payout: null,
      createdAt: new Date(),
    });

    bet._domainEvents.push(
      new BetPlacedEvent(props.id, props.roundId, props.playerId, props.playerUsername, props.amount),
    );

    return bet;
  }

  static reconstitute(props: BetProps): Bet {
    return new Bet(props);
  }

  get status(): BetStatus {
    return this._status;
  }

  get cashoutMultiplier(): number | null {
    return this._cashoutMultiplier;
  }

  get payout(): bigint | null {
    return this._payout;
  }

  get domainEvents(): DomainEvent[] {
    return [...this._domainEvents];
  }

  clearEvents(): void {
    this._domainEvents = [];
  }

  activate(): void {
    if (this._status !== BetStatus.PENDING_WALLET) {
      throw new Error(
        `Cannot activate bet in status ${this._status}. Expected PENDING_WALLET.`,
      );
    }
    this._status = BetStatus.ACTIVE;
    this._domainEvents.push(new BetActivatedEvent(this.id, this.roundId, this.playerId));
  }

  cancel(): void {
    if (this._status !== BetStatus.PENDING_WALLET) {
      throw new Error(
        `Cannot cancel bet in status ${this._status}. Expected PENDING_WALLET.`,
      );
    }
    this._status = BetStatus.CANCELLED;
    this._domainEvents.push(new BetCancelledEvent(this.id, this.roundId, this.playerId));
  }

  cashOut(multiplier: number): void {
    if (this._status !== BetStatus.ACTIVE) {
      throw new Error(
        `Cannot cash out bet in status ${this._status}. Expected ACTIVE.`,
      );
    }
    const payout = (this.amount * BigInt(multiplier)) / 100n;
    this._status = BetStatus.CASHED_OUT;
    this._cashoutMultiplier = multiplier;
    this._payout = payout;
    this._domainEvents.push(
      new PlayerCashedOutEvent(this.id, this.roundId, this.playerId, multiplier, payout),
    );
  }

  markLost(): void {
    if (this._status !== BetStatus.ACTIVE) {
      throw new Error(
        `Cannot mark bet as lost in status ${this._status}. Expected ACTIVE.`,
      );
    }
    this._status = BetStatus.LOST;
  }
}
