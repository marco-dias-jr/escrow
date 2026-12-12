export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: 'CLIENT' | 'PROVIDER' | 'MEDIATOR';
}

export abstract class UserRepository {
  abstract findByEmail(email: string): Promise<UserSummary | null>;
  abstract findById(id: string): Promise<UserSummary | null>;
}
