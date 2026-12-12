export interface AuditLogRecord {
  id: string;
  contractId: string;
  actorId: string;
  commandName: string;
  payload: Record<string, unknown>;
  createdAt: Date;
}

export abstract class AuditLogRepository {
  abstract append(log: AuditLogRecord): Promise<void>;
  abstract findByContractId(contractId: string): Promise<AuditLogRecord[]>;
}
