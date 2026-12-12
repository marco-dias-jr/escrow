import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/jwt-auth.guard.js';
import { ContractRepository } from '../../domain/repositories/contract.repository.js';
import { DisputeRepository } from '../../domain/repositories/dispute.repository.js';
import { LedgerRepository } from '../../domain/repositories/ledger.repository.js';
import { RedisEventBusService } from '../../infrastructure/events/redis-event-bus.service.js';

@ApiTags('Dashboard')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly contractRepo: ContractRepository,
    private readonly disputeRepo: DisputeRepository,
    private readonly ledgerRepo: LedgerRepository,
    private readonly eventBus: RedisEventBusService,
  ) {}

  @Get('summary')
  @ApiOperation({ summary: 'Return real-time escrow KPIs (cached in Redis)' })
  async summary() {
    const cached = await this.eventBus.getCachedDashboard<Record<string, unknown>>();
    if (cached) {
      return { ...cached, cacheHit: true };
    }

    const [contracts, disputes, ledger] = await Promise.all([
      this.contractRepo.findAll(),
      this.disputeRepo.findAll(),
      this.ledgerRepo.findAll(),
    ]);

    const totalContractedCents = contracts.reduce(
      (sum, c) => sum + c.totalAmount.amountInCents,
      0,
    );
    const totalDepositedCents = ledger
      .filter((e) => e.type === 'DEPOSIT')
      .reduce((sum, e) => sum + e.amountInCents, 0);
    const totalReleasedCents = ledger
      .filter((e) => e.type === 'RELEASE' || e.type === 'SPLIT_PAYOUT')
      .reduce((sum, e) => sum + e.amountInCents, 0);
    const totalRefundedCents = ledger
      .filter((e) => e.type === 'REFUND')
      .reduce((sum, e) => sum + e.amountInCents, 0);
    const totalPlatformFeesCents = ledger
      .filter((e) => e.type === 'PLATFORM_FEE')
      .reduce((sum, e) => sum + e.amountInCents, 0);

    const currentEscrowBalanceCents = Math.max(
      0,
      totalDepositedCents -
        totalReleasedCents -
        totalRefundedCents -
        totalPlatformFeesCents,
    );

    const data = {
      totalContracts: contracts.length,
      activeContracts: contracts.filter((c) => c.status === 'ACTIVE').length,
      completedContracts: contracts.filter((c) => c.status === 'COMPLETED').length,
      disputedContracts: contracts.filter((c) => c.status === 'DISPUTED').length,
      openDisputes: disputes.filter((d) => d.status !== 'RESOLVED').length,
      totalContractedCents,
      totalDepositedCents,
      totalReleasedCents,
      totalPlatformFeesCents,
      currentEscrowBalanceCents,
    };

    await this.eventBus.setCachedDashboard(data, 20);
    return { ...data, cacheHit: false };
  }
}
