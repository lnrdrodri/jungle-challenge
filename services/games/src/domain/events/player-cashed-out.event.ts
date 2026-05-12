import { DomainEvent } from './domain-event';

export class PlayerCashedOutEvent implements DomainEvent {
  readonly eventName = 'PlayerCashedOut';

  constructor(
    public readonly betId: string,
    public readonly roundId: string,
    public readonly playerId: string,
    public readonly cashoutMultiplier: number,
    public readonly payout: bigint,
  ) {}
}
