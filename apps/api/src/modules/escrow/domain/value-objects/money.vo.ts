import {
  CurrencyMismatchError,
  InsufficientFundsError,
  InvalidAllocationRatiosError,
  InvalidMoneyAmountError,
  NegativeMoneyNotAllowedError,
} from '../errors/domain.error.js';
import { Percentage } from './percentage.vo.js';

export type Currency = 'BRL' | 'USD';

export class Money {
  private constructor(
    public readonly amountInCents: number,
    public readonly currency: Currency,
  ) {}

  static fromCents(amountInCents: number, currency: Currency = 'BRL'): Money {
    if (amountInCents < 0) {
      throw new NegativeMoneyNotAllowedError(amountInCents);
    }
    if (!Number.isSafeInteger(amountInCents)) {
      throw new InvalidMoneyAmountError(amountInCents);
    }
    return new Money(amountInCents, currency);
  }

  static zero(currency: Currency = 'BRL'): Money {
    return new Money(0, currency);
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.fromCents(this.amountInCents + other.amountInCents, this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    if (other.amountInCents > this.amountInCents) {
      throw new InsufficientFundsError(this.amountInCents, other.amountInCents);
    }
    return Money.fromCents(this.amountInCents - other.amountInCents, this.currency);
  }

  isGreaterThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.amountInCents > other.amountInCents;
  }

  isZero(): boolean {
    return this.amountInCents === 0;
  }

  equals(other: Money): boolean {
    return (
      this.amountInCents === other.amountInCents &&
      this.currency === other.currency
    );
  }

  splitByPercentage(percentage: Percentage): [Money, Money] {
    const partA = Math.floor((this.amountInCents * percentage.basisPoints) / 10_000);
    const partB = this.amountInCents - partA;
    return [
      Money.fromCents(partA, this.currency),
      Money.fromCents(partB, this.currency),
    ];
  }

  allocate(ratios: number[]): Money[] {
    if (ratios.length === 0) {
      throw new InvalidAllocationRatiosError('Allocation ratios cannot be empty');
    }
    if (ratios.some((r) => !Number.isFinite(r) || r < 0)) {
      throw new InvalidAllocationRatiosError('Allocation ratios must be non-negative');
    }

    const totalRatio = ratios.reduce((sum, r) => sum + r, 0);
    if (totalRatio <= 0) {
      throw new InvalidAllocationRatiosError('Sum of allocation ratios must be greater than zero');
    }

    let remainder = this.amountInCents;
    const shares = ratios.map((ratio) => {
      const share = Math.floor((this.amountInCents * ratio) / totalRatio);
      remainder -= share;
      return share;
    });

    for (let i = 0; i < remainder; i++) {
      shares[i % shares.length] += 1;
    }

    return shares.map((share) => Money.fromCents(share, this.currency));
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new CurrencyMismatchError(this.currency, other.currency);
    }
  }
}
