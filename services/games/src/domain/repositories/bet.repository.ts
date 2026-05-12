import { Bet } from '../bet.entity';

export interface IBetRepository {
  findById(id: string): Promise<Bet | null>;
  findByRoundAndPlayer(roundId: string, playerId: string): Promise<Bet | null>;
  findByPlayer(playerId: string, page: number, limit: number): Promise<Bet[]>;
  save(bet: Bet): Promise<void>;
}
