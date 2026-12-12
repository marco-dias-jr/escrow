import { InvalidPercentageError } from '../errors/domain.error.js';
import { Percentage } from './percentage.vo.js';

describe('Percentage Value Object', () => {
  it('should create from basis points and convert to percent/decimal', () => {
    const pct = Percentage.fromBasisPoints(250);
    expect(pct.toPercent()).toBe(2.5);
    expect(pct.toDecimal()).toBe(0.025);
  });

  it('should create from percent', () => {
    const pct = Percentage.fromPercent(12.5);
    expect(pct.basisPoints).toBe(1250);
    expect(pct.equals(Percentage.fromBasisPoints(1250))).toBe(true);
  });

  it('should reject out-of-range basis points', () => {
    expect(() => Percentage.fromBasisPoints(-1)).toThrow(InvalidPercentageError);
    expect(() => Percentage.fromBasisPoints(10001)).toThrow(InvalidPercentageError);
    expect(() => Percentage.fromBasisPoints(10.5)).toThrow(InvalidPercentageError);
  });
});
