import { InvalidTaxIdError } from '../errors/domain.error.js';

export class TaxId {
  private constructor(public readonly value: string) {}

  static create(raw: string): TaxId {
    const digits = raw.replace(/\D/g, '');
    if (!TaxId.isValidCnpj(digits)) {
      throw new InvalidTaxIdError(raw);
    }
    return new TaxId(digits);
  }

  get formatted(): string {
    return this.value.replace(
      /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
      '$1.$2.$3/$4-$5',
    );
  }

  equals(other: TaxId): boolean {
    return this.value === other.value;
  }

  private static isValidCnpj(digits: string): boolean {
    if (digits.length !== 14) return false;
    if (/^(\d)\1{13}$/.test(digits)) return false;

    const calcDigit = (base: string, weights: number[]): number => {
      const sum = base
        .split('')
        .reduce((acc, ch, idx) => acc + Number(ch) * weights[idx], 0);
      const rem = sum % 11;
      return rem < 2 ? 0 : 11 - rem;
    };

    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    const d1 = calcDigit(digits.slice(0, 12), w1);
    const d2 = calcDigit(digits.slice(0, 13), w2);

    return Number(digits[12]) === d1 && Number(digits[13]) === d2;
  }
}
