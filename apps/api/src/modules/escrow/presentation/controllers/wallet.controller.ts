import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../../../auth/jwt-auth.guard.js';
import { DepositFundsUseCase } from '../../application/use-cases/deposit-funds.use-case.js';
import { WithdrawFundsUseCase } from '../../application/use-cases/withdraw-funds.use-case.js';
import { WalletRepository } from '../../domain/repositories/wallet.repository.js';

const depositSchema = z.object({
  amountInCents: z.number().int().positive(),
  currency: z.enum(['BRL', 'USD']).default('BRL'),
});

const withdrawSchema = z.object({
  amountInCents: z.number().int().positive(),
  currency: z.enum(['BRL', 'USD']).default('BRL'),
  destinationKey: z.string().min(3),
});

@ApiTags('Wallet')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletController {
  constructor(
    private readonly depositFunds: DepositFundsUseCase,
    private readonly withdrawFunds: WithdrawFundsUseCase,
    private readonly walletRepo: WalletRepository,
  ) {}

  @Get('balance')
  @ApiOperation({ summary: 'Get authenticated user available wallet balance' })
  async balance(@Req() req: AuthenticatedRequest) {
    const balanceCents = await this.walletRepo.getBalanceCents(req.user.sub);
    return { balanceCents };
  }

  @Post('deposit')
  @ApiOperation({ summary: 'Client deposits funds via payment gateway adapter (Sandbox)' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['amountInCents'],
      properties: {
        amountInCents: { type: 'number', example: 100000 },
        currency: { type: 'string', enum: ['BRL', 'USD'], example: 'BRL' },
      },
    },
  })
  async deposit(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = depositSchema.parse(body);
    return this.depositFunds.execute({
      userId: req.user.sub,
      role: req.user.role,
      ...parsed,
    });
  }

  @Post('withdraw')
  @ApiOperation({ summary: 'Provider requests withdrawal via payout gateway adapter (Sandbox)' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['amountInCents', 'destinationKey'],
      properties: {
        amountInCents: { type: 'number', example: 50000 },
        currency: { type: 'string', enum: ['BRL', 'USD'], example: 'BRL' },
        destinationKey: { type: 'string', example: 'pix-key@devstudio.com' },
      },
    },
  })
  async withdraw(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = withdrawSchema.parse(body);
    return this.withdrawFunds.execute({
      userId: req.user.sub,
      role: req.user.role,
      ...parsed,
    });
  }
}
