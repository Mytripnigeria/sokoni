import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** Marks a staff-only route. The customer guard steps aside and AdminGuard checks the admin session instead. */
export const IS_ADMIN = 'isAdmin';
/** The staff permission a route needs. Read by AdminGuard. */
export const ADMIN_PERMISSION = 'adminPermission';

/** Marks a route as reachable without a session token. Every other route requires one. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
