import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../../infrastructure/database/prisma.service.js';
import {
  UserRepository,
  type UserSummary,
} from '../../../domain/repositories/user.repository.js';

@Injectable()
export class PostgresUserRepository extends UserRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findByEmail(email: string): Promise<UserSummary | null> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, role: true },
    });
    return row ? (row as UserSummary) : null;
  }

  async findById(id: string): Promise<UserSummary | null> {
    const row = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, name: true, role: true },
    });
    return row ? (row as UserSummary) : null;
  }
}
