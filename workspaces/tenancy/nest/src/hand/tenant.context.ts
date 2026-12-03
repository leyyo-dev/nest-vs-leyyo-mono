import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { TenantStore } from './als.module.ts';

/** The shop of the running call, for the repositories and the cache keys. */
@Injectable()
export class TenantContext {
  constructor(private readonly als: AsyncLocalStorage<TenantStore>) {}

  /**
   * The tenant of the call. MikroORM's types refuse `string | undefined` in a condition, so the
   * team has to decide here what a call without a tenant is: this one refuses it.
   * @throws {UnauthorizedException} Outside a call, or when the caller named no tenant.
   */
  get id(): string {
    const tenant = this.als.getStore()?.tenantId;
    if (tenant === undefined) {
      throw new UnauthorizedException('No tenant');
    }
    return tenant;
  }
}
