import { Money } from '../value-objects/money.vo.js';
import {
  EnterpriseFlatFeeStrategy,
  PromotionalZeroFeeStrategy,
  StandardTieredFeeStrategy,
} from './fee-calculation.strategy.js';

describe('FeeCalculationStrategy', () => {
  it.each([
    ['StandardTieredFeeStrategy', new StandardTieredFeeStrategy()],
    ['EnterpriseFlatFeeStrategy', new EnterpriseFlatFeeStrategy()],
    ['PromotionalZeroFeeStrategy', new PromotionalZeroFeeStrategy()],
  ])('%s should preserve 100% of grossAmount (133337 cents)', (_name, strategy) => {
    const gross = Money.fromCents(133_337, 'BRL');
    const result = strategy.calculate(gross);

    expect(result.platformFee.add(result.providerNetAmount).equals(gross)).toBe(true);
  });
});
