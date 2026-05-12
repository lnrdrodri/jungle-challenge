import { Controller, Get, Post, HttpCode, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../../infrastructure/auth/jwt.guard';
import { CreateWalletUseCase } from '../../application/use-cases/create-wallet.use-case';
import { GetWalletUseCase } from '../../application/use-cases/get-wallet.use-case';

interface JwtRequest {
  user: { playerId: string; username: string };
}

@Controller()
export class WalletsController {
  constructor(
    private readonly createWallet: CreateWalletUseCase,
    private readonly getWallet: GetWalletUseCase,
  ) {}

  @Get('health')
  health(): { status: string; service: string } {
    return { status: 'ok', service: 'wallets' };
  }

  @Post('wallets')
  @HttpCode(201)
  @UseGuards(JwtAuthGuard)
  async create(@Request() req: JwtRequest): Promise<{ walletId: string; playerId: string; balance: string }> {
    return this.createWallet.execute({ playerId: req.user.playerId });
  }

  @Get('wallets/me')
  @UseGuards(JwtAuthGuard)
  async me(@Request() req: JwtRequest): Promise<{ walletId: string; playerId: string; balance: string }> {
    return this.getWallet.execute({ playerId: req.user.playerId });
  }
}
