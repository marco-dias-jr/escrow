import { InvalidContractError } from '../errors/domain.error.js';
import { ContractFactory } from './contract.factory.js';

describe('ContractFactory', () => {
  it('should reject when clientId equals providerId', () => {
    expect(() =>
      ContractFactory.create({
        title: 'Invalid',
        clientId: 'same-id',
        providerId: 'same-id',
        currency: 'BRL',
        feePlan: 'STANDARD',
        milestones: [{ title: 'M1', amountInCents: 1000, dueDate: new Date() }],
      }),
    ).toThrow(InvalidContractError);
  });

  it('should reject when milestones array is empty', () => {
    expect(() =>
      ContractFactory.create({
        title: 'Invalid',
        clientId: 'c1',
        providerId: 'p1',
        currency: 'BRL',
        feePlan: 'STANDARD',
        milestones: [],
      }),
    ).toThrow(InvalidContractError);
  });

  it('should reject milestone with zero amount', () => {
    expect(() =>
      ContractFactory.create({
        title: 'Invalid',
        clientId: 'c1',
        providerId: 'p1',
        currency: 'BRL',
        feePlan: 'STANDARD',
        milestones: [{ title: 'M1', amountInCents: 0, dueDate: new Date() }],
      }),
    ).toThrow(InvalidContractError);
  });
});
