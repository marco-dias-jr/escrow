import { Module } from '@nestjs/common';
import { CommandBus } from './application/commands/escrow-command.js';
import { MilestoneReleaseFacade } from './application/facades/milestone-release.facade.js';
import { CreateContractUseCase } from './application/use-cases/create-contract.use-case.js';
import { DepositFundsUseCase } from './application/use-cases/deposit-funds.use-case.js';
import { FundMilestoneUseCase } from './application/use-cases/fund-milestone.use-case.js';
import { OpenDisputeUseCase } from './application/use-cases/open-dispute.use-case.js';
import { StartMilestoneUseCase } from './application/use-cases/start-milestone.use-case.js';
import { SubmitMilestoneUseCase } from './application/use-cases/submit-milestone.use-case.js';
import { WithdrawFundsUseCase } from './application/use-cases/withdraw-funds.use-case.js';
import { EmailProvider } from './domain/ports/notification.port.js';
import {
  ChargeProvider,
  PayoutProvider,
} from './domain/ports/payment-gateway.port.js';
import {
  DepositGatewayPort,
  WithdrawGatewayPort,
} from './domain/ports/wallet-gateway.port.js';
import { AuditLogRepository } from './domain/repositories/audit-log.repository.js';
import { ContractRepository } from './domain/repositories/contract.repository.js';
import { DisputeRepository } from './domain/repositories/dispute.repository.js';
import { LedgerRepository } from './domain/repositories/ledger.repository.js';
import { UserRepository } from './domain/repositories/user.repository.js';
import { WalletRepository } from './domain/repositories/wallet.repository.js';
import { ConsoleEmailAdapter } from './infrastructure/adapters/console-email.adapter.js';
import {
  MockChargeProvider,
  MockPayoutProvider,
} from './infrastructure/adapters/mock-payment-gateway.adapter.js';
import {
  SandboxDepositGatewayAdapter,
  SandboxWithdrawGatewayAdapter,
} from './infrastructure/adapters/sandbox-wallet-gateway.adapter.js';
import { RedisEventBusService } from './infrastructure/events/redis-event-bus.service.js';
import { PostgresAuditLogRepository } from './infrastructure/repositories/postgres/postgres-audit-log.repository.js';
import { PostgresContractRepository } from './infrastructure/repositories/postgres/postgres-contract.repository.js';
import { PostgresDisputeRepository } from './infrastructure/repositories/postgres/postgres-dispute.repository.js';
import { PostgresLedgerRepository } from './infrastructure/repositories/postgres/postgres-ledger.repository.js';
import { PostgresUserRepository } from './infrastructure/repositories/postgres/postgres-user.repository.js';
import { PostgresWalletRepository } from './infrastructure/repositories/postgres/postgres-wallet.repository.js';
import { ContractsController } from './presentation/controllers/contracts.controller.js';
import { DashboardController } from './presentation/controllers/dashboard.controller.js';
import { DisputesController } from './presentation/controllers/disputes.controller.js';
import { WalletController } from './presentation/controllers/wallet.controller.js';

@Module({
  controllers: [
    ContractsController,
    DisputesController,
    DashboardController,
    WalletController,
  ],
  providers: [
    { provide: ContractRepository, useClass: PostgresContractRepository },
    { provide: DisputeRepository, useClass: PostgresDisputeRepository },
    { provide: LedgerRepository, useClass: PostgresLedgerRepository },
    { provide: AuditLogRepository, useClass: PostgresAuditLogRepository },
    { provide: UserRepository, useClass: PostgresUserRepository },
    { provide: WalletRepository, useClass: PostgresWalletRepository },
    { provide: ChargeProvider, useClass: MockChargeProvider },
    { provide: PayoutProvider, useClass: MockPayoutProvider },
    { provide: DepositGatewayPort, useClass: SandboxDepositGatewayAdapter },
    { provide: WithdrawGatewayPort, useClass: SandboxWithdrawGatewayAdapter },
    { provide: EmailProvider, useClass: ConsoleEmailAdapter },
    RedisEventBusService,
    CommandBus,
    CreateContractUseCase,
    DepositFundsUseCase,
    WithdrawFundsUseCase,
    FundMilestoneUseCase,
    StartMilestoneUseCase,
    SubmitMilestoneUseCase,
    OpenDisputeUseCase,
    MilestoneReleaseFacade,
  ],
})
export class EscrowModule {}
