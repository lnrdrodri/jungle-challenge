import { DomainEvent } from './domain-event';

export class BetCancelledEvent implements DomainEvent {
  readonly eventName = 'BetCancelled';

  constructor(
    public readonly betId: string,
    public readonly roundId: string,
    public readonly playerId: string,
  ) {}
}
