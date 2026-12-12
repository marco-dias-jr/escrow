export abstract class DomainError extends Error {
  abstract readonly code: string;

  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class InvalidMoneyAmountError extends DomainError {
  readonly code = 'INVALID_MONEY_AMOUNT';

  constructor(amount: number) {
    super(`Invalid money amount in cents: ${amount}. Must be a safe non-negative integer.`);
  }
}

export class NegativeMoneyNotAllowedError extends DomainError {
  readonly code = 'NEGATIVE_MONEY_NOT_ALLOWED';

  constructor(amount: number) {
    super(`Negative money amount is not allowed: ${amount}`);
  }
}

export class CurrencyMismatchError extends DomainError {
  readonly code = 'CURRENCY_MISMATCH';

  constructor(expected: string, actual: string) {
    super(`Currency mismatch: expected ${expected}, got ${actual}`);
  }
}

export class InsufficientFundsError extends DomainError {
  readonly code = 'INSUFFICIENT_FUNDS';

  constructor(available: number, requested: number) {
    super(`Insufficient funds: available ${available} cents, requested ${requested} cents`);
  }
}

export class InvalidAllocationRatiosError extends DomainError {
  readonly code = 'INVALID_ALLOCATION_RATIOS';

  constructor(message: string) {
    super(message);
  }
}

export class InvalidPercentageError extends DomainError {
  readonly code = 'INVALID_PERCENTAGE';

  constructor(message: string) {
    super(message);
  }
}

export class InvalidTaxIdError extends DomainError {
  readonly code = 'INVALID_TAX_ID';

  constructor(value: string) {
    super(`Invalid CNPJ tax ID: "${value}"`);
  }
}

export class InvalidStateTransitionError extends DomainError {
  readonly code = 'INVALID_STATE_TRANSITION';

  constructor(entity: string, currentState: string, action: string) {
    super(`Cannot perform "${action}" on ${entity} in state "${currentState}"`);
  }
}

export class UnauthorizedTransitionActorError extends DomainError {
  readonly code = 'UNAUTHORIZED_TRANSITION_ACTOR';

  constructor(role: string, action: string) {
    super(`Actor with role "${role}" is not allowed to perform "${action}"`);
  }
}

export class DeliverableRequiredError extends DomainError {
  readonly code = 'DELIVERABLE_REQUIRED';

  constructor() {
    super('Deliverable URL or notes are required when submitting a milestone');
  }
}

export class MilestoneNotFoundError extends DomainError {
  readonly code = 'MILESTONE_NOT_FOUND';

  constructor(milestoneId: string) {
    super(`Milestone "${milestoneId}" not found in contract`);
  }
}

export class InvalidDisputeResolutionError extends DomainError {
  readonly code = 'INVALID_DISPUTE_RESOLUTION';

  constructor(message: string) {
    super(message);
  }
}

export class InvalidContractError extends DomainError {
  readonly code = 'INVALID_CONTRACT';

  constructor(message: string) {
    super(message);
  }
}
