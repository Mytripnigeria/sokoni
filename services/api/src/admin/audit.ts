import type { Prisma } from '@prisma/client';

export interface AuditInput {
  actorId: string;
  /** A dotted code such as `listing.hide`. The dashboard turns it into a sentence. */
  action: string;
  entityType: string;
  entityId: string;
  /** Human name of the thing changed, shown in the audit log. */
  label: string;
  /** Extra detail, such as the values before and after a change. Never secrets. */
  details?: Record<string, unknown>;
}

/** Writes one audit row. Call it inside the same transaction as the change, so a change is never unlogged. */
export async function recordAudit(db: Pick<Prisma.TransactionClient, 'auditLog'>, input: AuditInput): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      after: { label: input.label, ...(input.details ?? {}) } as Prisma.InputJsonValue,
    },
  });
}
