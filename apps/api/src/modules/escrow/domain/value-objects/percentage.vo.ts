import { InvalidPercentageError } from '../errors/domain.error.js';

export class Percentage {
  private constructor(public readonly basisPoints: number) {}

  static fromBasisPoints(bps: number): Percentage {
    if (!Number.isSafeInteger(bps) || bps < 0 || bps > 10_000) {
      throw new InvalidPercentageError(
        `Basis points must be an integer between 0 and 10000, got ${bps}`,
      );
    }
    return new Percentage(bps);
  }

  static fromPercent(percent: number): Percentage {
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw new InvalidPercentageError(
        `Percentage must be between 0 and 100, got ${percent}`,
      );
    }
    const bps = Math.round(percent * 100);
    if (Math.abs(bps - percent * 100) > 1e-6) {
      throw new InvalidPercentageError(
        `Percentage supports at most 2 decimal places, got ${percent}`,
      );
    }
    return new Percentage(bps);
  }

  toPercent(): number {
    return this.basisPoints / 100;
  }

  toDecimal(): number {
    return this.basisPoints / 10_000;
  }

  equals(other: Percentage): boolean {
    return this.basisPoints === other.basisPoints;
  }
}
