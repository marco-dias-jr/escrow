import type { FeePlan } from '../entities/contract.entity.js';
import { Money } from '../value-objects/money.vo.js';
import { Percentage } from '../value-objects/percentage.vo.js';

export interface FeeSplitResult {
  readonly grossAmount: Money;
  readonly platformFee: Money;
  readonly providerNetAmount: Money;
}

export interface FeeCalculationStrategy {
  calculate(grossAmount: Money): FeeSplitResult;
}

export class StandardTieredFeeStrategy implements FeeCalculationStrategy {
  private static readonly TIER_THRESHOLD_CENTS = 500_000; // R$ 5.000,00
  private static readonly LOW_TIER_FEE = Percentage.fromPercent(5);
  private static readonly HIGH_TIER_FEE = Percentage.fromPercent(3.5);

  calculate(grossAmount: Money): FeeSplitResult {
    const rate =
      grossAmount.amountInCents <= StandardTieredFeeStrategy.TIER_THRESHOLD_CENTS
        ? StandardTieredFeeStrategy.LOW_TIER_FEE
        : StandardTieredFeeStrategy.HIGH_TIER_FEE;

    const [platformFee, providerNetAmount] = grossAmount.splitByPercentage(rate);
    return { grossAmount, platformFee, providerNetAmount };
  }
}

export class EnterpriseFlatFeeStrategy implements FeeCalculationStrategy {
  private static readonly RATE = Percentage.fromPercent(1.5);
  private static readonly MIN_FEE_CENTS = 500; // R$ 5,00
  private static readonly MAX_FEE_CENTS = 50_000; // R$ 500,00

  calculate(grossAmount: Money): FeeSplitResult {
    const [rawFee] = grossAmount.splitByPercentage(EnterpriseFlatFeeStrategy.RATE);
    const clampedCents = Math.min(
      grossAmount.amountInCents,
      Math.max(
        EnterpriseFlatFeeStrategy.MIN_FEE_CENTS,
        Math.min(EnterpriseFlatFeeStrategy.MAX_FEE_CENTS, rawFee.amountInCents),
      ),
    );

    const platformFee = Money.fromCents(clampedCents, grossAmount.currency);
    const providerNetAmount = grossAmount.subtract(platformFee);
    return { grossAmount, platformFee, providerNetAmount };
  }
}

export class PromotionalZeroFeeStrategy implements FeeCalculationStrategy {
  calculate(grossAmount: Money): FeeSplitResult {
    return {
      grossAmount,
      platformFee: Money.zero(grossAmount.currency),
      providerNetAmount: grossAmount,
    };
  }
}

export class FeeStrategyResolver {
  private static readonly STRATEGIES: Record<FeePlan, FeeCalculationStrategy> = {
    STANDARD: new StandardTieredFeeStrategy(),
    ENTERPRISE: new EnterpriseFlatFeeStrategy(),
    CUSTOM: new PromotionalZeroFeeStrategy(),
  };

  static resolve(plan: FeePlan): FeeCalculationStrategy {
    return FeeStrategyResolver.STRATEGIES[plan];
  }
}
