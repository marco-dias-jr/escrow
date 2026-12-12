import { InvalidTaxIdError } from '../errors/domain.error.js';
import { TaxId } from './tax-id.vo.js';

describe('TaxId Value Object', () => {
  it('should accept valid CNPJ with and without mask and treat them as equal', () => {
    const masked = TaxId.create('11.222.333/0001-81');
    const unmasked = TaxId.create('11222333000181');

    expect(masked.value).toBe('11222333000181');
    expect(masked.formatted).toBe('11.222.333/0001-81');
    expect(masked.equals(unmasked)).toBe(true);
  });

  it('should reject CNPJ with all repeated digits', () => {
    expect(() => TaxId.create('11.111.111/1111-11')).toThrow(InvalidTaxIdError);
  });

  it('should reject CNPJ with invalid check digit', () => {
    expect(() => TaxId.create('11.222.333/0001-82')).toThrow(InvalidTaxIdError);
  });
});
