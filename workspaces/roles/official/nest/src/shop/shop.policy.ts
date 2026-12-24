import { Policy } from '@nestjs/authorization';
import { Role } from './role.enum.ts';
import type { ShopUser } from './shop-user.ts';

/**
 * The policy of the shop, as the authorization package writes one: each ability takes the user
 * (`null` for a guest) and answers whether the user may. The roles come from the token.
 */
@Policy()
export class ShopPolicy {
  /** The sales of the month: the admin only. */
  viewSales(user: ShopUser | null): boolean {
    return this._has(user, Role.Admin);
  }

  /** The open workshop jobs: a mechanic or the admin. */
  viewJobs(user: ShopUser | null): boolean {
    return this._has(user, Role.Mechanic) || this._has(user, Role.Admin);
  }

  /** The staff routes: the admin only. */
  manageStaff(user: ShopUser | null): boolean {
    return this._has(user, Role.Admin);
  }

  /** The rota: a mechanic. */
  editRota(user: ShopUser | null): boolean {
    return this._has(user, Role.Mechanic);
  }

  private _has(user: ShopUser | null, role: Role): boolean {
    return user?.roles?.includes(role) === true;
  }
}
