import { Round } from '../round.aggregate';

export interface IRoundRepository {
  findById(id: string): Promise<Round | null>;
  findCurrent(): Promise<Round | null>;
  findByRoundNumber(roundNumber: number): Promise<Round | null>;
  getNextRoundNumber(): Promise<number>;
  save(round: Round): Promise<void>;
}
