import { IsInt, Min, Max } from 'class-validator';

export class PlaceBetDto {
  @IsInt()
  @Min(100)
  @Max(100000)
  amount: number;
}
