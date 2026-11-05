import { ConflictException } from '@nestjs/common';
import type { ActorType, Order, Prisma } from '@prisma/client';
import { canTransitionOrder, type OrderStatus } from '@sokoni/domain';

export interface Actor {
  type: ActorType;
  id?: string | null;
}

/**
 * Moves an order to a new status through the domain state machine and records the event.
 * The caller must already hold the order row lock (SELECT ... FOR UPDATE) inside `tx`.
 */
export async function moveOrder(
  tx: Prisma.TransactionClient,
  order: Pick<Order, 'id' | 'status'>,
  to: OrderStatus,
  actor: Actor,
  changes: Omit<Prisma.OrderUpdateInput, 'status'> = {},
  metadata?: Prisma.InputJsonValue,
): Promise<void> {
  const from = order.status as OrderStatus;
  if (!canTransitionOrder(from, to)) {
    throw new ConflictException(`Order is ${from.toLowerCase().replace(/_/g, ' ')} and cannot become ${to.toLowerCase().replace(/_/g, ' ')}`);
  }
  await tx.order.update({ where: { id: order.id }, data: { ...changes, status: to } });
  await tx.orderEvent.create({
    data: {
      orderId: order.id,
      fromStatus: from,
      toStatus: to,
      actorType: actor.type,
      actorId: actor.id ?? null,
      metadata,
    },
  });
}

/** Locks one order row for the rest of the transaction. Every money or status change starts here. */
export async function lockOrder(tx: Prisma.TransactionClient, orderId: string): Promise<Order | null> {
  const rows = await tx.$queryRaw<Order[]>`SELECT * FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
  return rows[0] ?? null;
}

/** Locks one user row. Serialises payout requests so two withdrawals cannot both spend the same balance. */
export async function lockUser(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}

/** Locks one listing row. Stops two buyers reserving the same item. */
export async function lockListing(tx: Prisma.TransactionClient, listingId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Listing" WHERE id = ${listingId} FOR UPDATE`;
}

/** Buyers can report a problem for this long after delivery. After that the order completes on its own. */
export const AUTO_CONFIRM_AFTER_MS = 3 * 24 * 60 * 60 * 1000;
