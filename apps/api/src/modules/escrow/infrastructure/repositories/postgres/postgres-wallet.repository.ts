import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../../infrastructure/database/prisma.service.js';
import { InsufficientFundsError } from '../../../domain/errors/domain.error.js';
import { WalletRepository } from '../../../domain/repositories/wallet.repository.js';

@Injectable()
export class PostgresWalletRepository extends WalletRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async getBalanceCents(userId: string): Promise<number> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { walletBalanceCents: true },
    });
    if (!user) throw new NotFoundException(`User "${userId}" not found`);
    return user.walletBalanceCents;
  }

  async credit(userId: string, amountInCents: number): Promise<number> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { walletBalanceCents: { increment: amountInCents } },
      select: { walletBalanceCents: true },
    });
    return updated.walletBalanceCents;
  }

  async debit(userId: string, amountInCents: number): Promise<number> {
    const result = await this.prisma.user.updateMany({
      where: {
        id: userId,
        walletBalanceCents: { gte: amountInCents },
      },
      data: { walletBalanceCents: { decrement: amountInCents } },
    });

    if (result.count === 0) {
      const current = await this.getBalanceCents(userId);
      throw new InsufficientFundsError(current, amountInCents);
    }

    return this.getBalanceCents(userId);
  }
}
