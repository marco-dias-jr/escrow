import {
  CurrencyMismatchError,
  InsufficientFundsError,
  InvalidMoneyAmountError,
  NegativeMoneyNotAllowedError,
} from '../errors/domain.error.js';
import { Money } from './money.vo.js';
import { Percentage } from './percentage.vo.js';

describe('Money Value Object', () => {
  it('should add two Money instances immutably', () => {
    const a = Money.fromCents(10000, 'BRL');
    const b = Money.fromCents(5050, 'BRL');

    const result = a.add(b);

    expect(result.amountInCents).toBe(15050);
    expect(result.currency).toBe('BRL');
    expect(a.amountInCents).toBe(10000);
    expect(b.amountInCents).toBe(5050);
  });

  it('should reject non-integer cents', () => {
    expect(() => Money.fromCents(100.5, 'BRL')).toThrow(InvalidMoneyAmountError);
  });

  it('should reject negative cents', () => {
    expect(() => Money.fromCents(-1, 'BRL')).toThrow(NegativeMoneyNotAllowedError);
  });

  it('should throw CurrencyMismatchError when adding different currencies', () => {
    const brl = Money.fromCents(1000, 'BRL');
    const usd = Money.fromCents(1000, 'USD');

    expect(() => brl.add(usd)).toThrow(CurrencyMismatchError);
  });

  it('should throw InsufficientFundsError when subtracting more than available', () => {
    const balance = Money.fromCents(500, 'BRL');
    const debit = Money.fromCents(600, 'BRL');

    expect(() => balance.subtract(debit)).toThrow(InsufficientFundsError);
  });

  it('should allocate 10000 cents across [1, 1, 1] without losing any cent', () => {
    const total = Money.fromCents(10000, 'BRL');
    const parts = total.allocate([1, 1, 1]);

    expect(parts.map((p) => p.amountInCents)).toEqual([3334, 3333, 3333]);
    expect(parts.reduce((acc, p) => acc + p.amountInCents, 0)).toBe(10000);
  });

  it('should splitByPercentage preserving total cents', () => {
    const total = Money.fromCents(10001, 'BRL');
    const [partA, partB] = total.splitByPercentage(Percentage.fromPercent(50));

    expect(partA.amountInCents + partB.amountInCents).toBe(10001);
  });
});
