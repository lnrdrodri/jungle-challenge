import { DomainEvent } from './domain-event';

export class RoundCrashedEvent implements DomainEvent {
  readonly eventName = 'RoundCrashed';

  constructor(
    public readonly roundId: string,
    public readonly roundNumber: number,
    public readonly crashPoint: number,
    public readonly serverSeed: string,
  ) {}
}
