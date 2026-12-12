export abstract class WalletRepository {
  abstract getBalanceCents(userId: string): Promise<number>;
  abstract credit(userId: string, amountInCents: number): Promise<number>;
  abstract debit(userId: string, amountInCents: number): Promise<number>;
}
