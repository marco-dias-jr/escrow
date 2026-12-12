# 🛡️ Escrow B2B Milestones Platform

A B2B **Financial Escrow Platform** supporting **Milestone-Based Contracts**, **Automatic Fee Splitting**, **Dispute Mediation**, an **Immutable Accounting Ledger (`LedgerEntry`)**, and a **Command Audit Trail (`AuditLog`)**.

Designed as a **Polyrepo-Ready** architecture (two independent applications with isolated Docker builds), applying **Domain-Driven Design (DDD)**, **SOLID principles**, and **10 classic Design Patterns**, backed by **PostgreSQL (NeonDB)** and **Redis (Pub/Sub + Cache)**.

---

## 🏛️ DDD Architecture & Layers

```mermaid
flowchart TB
  subgraph Client["Frontend — apps/web (Next.js 16 + Tailwind v4 + Zustand)"]
    UI["Dashboard KPIs · Contract Wizard · Contract Room · Audit Drawer"]
    Store["Zustand Store (Auth Personas, Wizard, Drawer, Toasts)"]
    ApiClient["Typed HTTP Client (Zod + Bearer JWT)"]
    UI --> Store --> ApiClient
  end

  subgraph Presentation["Presentation Layer — apps/api (NestJS 12 + Swagger/OpenAPI)"]
    AuthCtrl["AuthController (/auth)"]
    ContractCtrl["ContractsController (/contracts)"]
    DisputeCtrl["DisputesController (/disputes)"]
    DashCtrl["DashboardController (/dashboard)"]
    WalletCtrl["WalletController (/wallet)"]
    Filter["DomainExceptionFilter (DomainError & ZodError → HTTP 400/403/404/409)"]
  end

  subgraph Application["Application Layer (Use Cases, Commands & Facade)"]
    CmdBus["CommandBus (Auditable)"]
    UseCases["CreateContract (by providerEmail) · Fund · Start · Submit · OpenDispute · DepositFunds · WithdrawFunds"]
    Facade["MilestoneReleaseFacade (Atomic Release + Fee Split)"]
  end

  subgraph Domain["Core Domain Layer (100% Pure — Zero Framework / Zero ORM)"]
    Agg["Aggregate Root: Contract"]
    Ent["Entities: Milestone · Dispute"]
    VOs["Value Objects: Money (cents) · Percentage (bps) · TaxId (CNPJ)"]
    SM["State Machines: MilestoneStateMachine · DisputeStateMachine"]
    Patterns["ContractFactory · DisputeFactory · ContractBuilder · AuditReportBuilder · FeeCalculationStrategy"]
    Ports["Ports: Repositories (Contract, Dispute, Ledger, AuditLog, User) · ChargeProvider · PayoutProvider · DepositGatewayPort · WithdrawGatewayPort · EmailProvider"]
  end

  subgraph Infra["Infrastructure Layer"]
    PgRepo["Postgres Repositories (NeonDB via pg Pool)"]
    RedisBus["RedisEventBusService (Pub/Sub + Dashboard Cache)"]
    Adapters["Payment & Email Adapters"]
  end

  ApiClient -->|HTTP / JSON + JWT| Presentation
  Presentation --> Application
  Application --> Domain
  Infra -.->|Implements Ports| Ports
  PgRepo --> NeonDB[(NeonDB PostgreSQL)]
  RedisBus --> Redis[(Redis 7)]
```

---

## 📐 UML Class Diagram — Core Domain (DDD)

```mermaid
classDiagram
  direction LR

  class Contract {
    <<Aggregate Root>>
    +string id
    +string title
    +string clientId
    +string providerId
    +Currency currency
    +FeePlan feePlan
    -ContractStatus _status
    -Milestone[] _milestones
    -DomainEvent[] _domainEvents
    +Money totalAmount
    +fundMilestone(milestoneId, role)
    +startMilestone(milestoneId, role)
    +submitMilestone(milestoneId, role, deliverable)
    +approveMilestone(milestoneId, role)
    +openMilestoneDispute(milestoneId, role)
    +resolveMilestoneDispute(milestoneId, action, role)
    +pullDomainEvents() DomainEvent[]
  }

  class Milestone {
    <<Entity>>
    +string id
    +string contractId
    +string title
    +number sequence
    +Money amount
    +Date dueDate
    -MilestoneStatus _status
    +fund(role)
    +start(role)
    +submitDeliverable(role, deliverable)
    +approve(role)
    +openDispute(role)
    +resolve(action, role)
    +isSettled() boolean
  }

  class Dispute {
    <<Entity>>
    +string id
    +string contractId
    +string milestoneId
    +string openedByActorId
    +string reason
    -DisputeStatus _status
    -DisputeDecision decision
    +startMediation(role)
    +resolve(role, decision)
  }

  class Money {
    <<Value Object>>
    +number amountInCents
    +Currency currency
    +add(other) Money
    +subtract(other) Money
    +splitByPercentage(pct) [Money, Money]
    +allocate(ratios) Money[]
    +equals(other) boolean
  }

  class Percentage {
    <<Value Object>>
    +number basisPoints
    +toPercent() number
    +toDecimal() number
    +equals(other) boolean
  }

  class TaxId {
    <<Value Object>>
    +string value
    +string formatted
    +equals(other) boolean
  }

  class FeeCalculationStrategy {
    <<Interface / Strategy>>
    +calculate(grossAmount: Money) FeeSplitResult
  }

  class StandardTieredFeeStrategy
  class EnterpriseFlatFeeStrategy
  class PromotionalZeroFeeStrategy

  Contract "1" *-- "1..*" Milestone : owns
  Contract "1" ..> "0..*" Dispute : references
  Milestone --> Money : amount
  Dispute --> Percentage : split ratio
  FeeCalculationStrategy <|.. StandardTieredFeeStrategy
  FeeCalculationStrategy <|.. EnterpriseFlatFeeStrategy
  FeeCalculationStrategy <|.. PromotionalZeroFeeStrategy
```

---

## 🔄 Milestone State Machine

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> FUNDED : FUND (CLIENT)
  FUNDED --> IN_PROGRESS : START (PROVIDER)
  FUNDED --> SUBMITTED : SUBMIT (PROVIDER)
  IN_PROGRESS --> SUBMITTED : SUBMIT (PROVIDER)
  SUBMITTED --> APPROVED : APPROVE (CLIENT)

  FUNDED --> IN_DISPUTE : OPEN_DISPUTE (CLIENT | PROVIDER)
  IN_PROGRESS --> IN_DISPUTE : OPEN_DISPUTE (CLIENT | PROVIDER)
  SUBMITTED --> IN_DISPUTE : OPEN_DISPUTE (CLIENT | PROVIDER)

  IN_DISPUTE --> RESOLVED_RELEASE : RESOLVE_RELEASE (MEDIATOR)
  IN_DISPUTE --> RESOLVED_REFUND : RESOLVE_REFUND (MEDIATOR)
  IN_DISPUTE --> RESOLVED_SPLIT : RESOLVE_SPLIT (MEDIATOR)

  APPROVED --> [*]
  RESOLVED_RELEASE --> [*]
  RESOLVED_REFUND --> [*]
  RESOLVED_SPLIT --> [*]
```

---

## 🧩 Design Patterns Applied

| Pattern | Implementation | Problem Solved |
| :--- | :--- | :--- |
| **Value Object** | `Money`, `Percentage`, `TaxId` | Eliminates Primitive Obsession and floating-point drift (integer cents, basis points, exact cent allocation). |
| **State Machine** | `MilestoneStateMachine`, `DisputeStateMachine` | Physically prevents illegal state jumps and unauthorized actor transitions (`CLIENT` / `PROVIDER` / `MEDIATOR`). |
| **Factory** | `ContractFactory`, `DisputeFactory` | Enforces creation invariants (distinct parties, valid currency, non-zero milestones). |
| **Builder** | `ContractBuilder`, `AuditReportBuilder` | Fluent construction of B2B contracts with optional clauses and reconciled audit dossiers. |
| **Strategy (OCP)** | `FeeCalculationStrategy`, `FeeStrategyResolver` | Swappable fee plans (`STANDARD`, `ENTERPRISE`, `CUSTOM`) without `switch` sprawl. |
| **Repository + Mapper** | `Postgres*Repository`, `ContractMapper` | Decouples the pure domain from NeonDB/PostgreSQL persistence via abstract repository ports. |
| **Command** | `CommandBus`, `EscrowCommand` | Automatically records an immutable `AuditLog` entry for every state-changing command. |
| **Facade** | `MilestoneReleaseFacade` | Orchestrates approval/mediation, fee splitting, payout execution, `LedgerEntry` recording, audit log, and notifications. |
| **Adapter (ISP)** | `ChargeProvider`, `PayoutProvider`, `DepositGatewayPort`, `WithdrawGatewayPort`, `EmailProvider` | Segregated ports decoupled from external payment intermediaries (with Sandbox adapters ready to swap). |
| **Observer / Pub-Sub** | `RedisEventBusService` | Publishes domain events to Redis channel `escrow:events` and invalidates dashboard cache on mutations. |

---

## 🚀 Running Locally (Docker + NeonDB + Redis)

### 1. Prerequisites
* Docker Engine + Docker Compose v2
* `apps/api/.env` configured with `DATABASE_URL`, `DIRECT_URL` (NeonDB), and `JWT_SECRET` (min. 32 characters)

### 2. Sync Schema & Seed Personas in NeonDB
```bash
cd apps/api
node prisma/seed.mjs
```

### 3. Start Redis + API + Web (Production-Like Docker Stack)
From the repository root:
```bash
docker compose up -d --build
```

### 4. Available Endpoints
* **Frontend (Next.js):** `http://localhost:3000`
* **API (NestJS):** `http://localhost:3001`
* **Swagger / OpenAPI UI:** `http://localhost:3001/docs`
* **Health Check (NeonDB + Redis):** `http://localhost:3001/health`

### 5. Unit Tests (Domain + Facade)
```bash
cd apps/api
pnpm test
```
