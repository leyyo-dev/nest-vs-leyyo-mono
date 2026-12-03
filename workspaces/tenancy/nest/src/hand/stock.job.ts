import { AsyncLocalStorage } from 'node:async_hooks';
import { EntityManager, MikroORM } from '@mikro-orm/core';
import { CreateRequestContext } from '@mikro-orm/decorators/legacy';
import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import type { TenantStore } from './als.module.ts';
import { Bike } from './bike.entity.ts';
import { BikesRepository } from './bikes.repository.ts';

/** What a job of the start saw: the bikes it counted, or the error that stopped it. */
export interface JobOutcome {
  readonly job: string;
  readonly models?: readonly string[];
  readonly error?: string;
  readonly message?: string;
}

/**
 * The work of the application outside any request: it fills both shops, then counts the stock
 * twice, once as a job that names no shop and once inside the shop `north`.
 */
@Injectable()
export class StockJob implements OnApplicationBootstrap {
  /** What the jobs saw, in order; `GET /later/report` answers it. */
  readonly outcomes: JobOutcome[] = [];

  constructor(
    // Read by `@CreateRequestContext()`.
    private readonly orm: MikroORM,
    private readonly em: EntityManager,
    private readonly als: AsyncLocalStorage<TenantStore>,
    private readonly bikes: BikesRepository,
  ) {}

  /** Creates the table, seeds the shops and runs the two counts. */
  @CreateRequestContext()
  async onApplicationBootstrap(): Promise<void> {
    await this.orm.schema.create();
    this.em.create(Bike, { id: 'n-1', model: 'North Gravel', price: 1200, tenant: 'north' });
    this.em.create(Bike, { id: 'n-2', model: 'North Sprint', price: 900, tenant: 'north' });
    this.em.create(Bike, { id: 's-1', model: 'South Cruiser', price: 700, tenant: 'south' });
    await this.em.flush();
    await this.count('no-tenant', () => this.models());
    await this.count('in-north', () => this.als.run({ tenantId: 'north' }, () => this.models()));
  }

  private async models(): Promise<string[]> {
    return (await this.bikes.findAll()).map((b) => b.model);
  }

  private async count(job: string, work: () => Promise<string[]>): Promise<void> {
    try {
      this.outcomes.push({ job, models: await work() });
    } catch (e) {
      const error = e as Error;
      this.outcomes.push({ job, error: error.name, message: error.message });
    }
  }
}
