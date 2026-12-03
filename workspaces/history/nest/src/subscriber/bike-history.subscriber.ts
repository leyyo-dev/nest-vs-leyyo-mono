import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import {
  DataSource,
  type EntityManager,
  type EntitySubscriberInterface,
  type InsertEvent,
  type RemoveEvent,
  type UpdateEvent,
} from 'typeorm';
import { Bike } from '../shop/bike.entity.ts';
import { BikeHistory, type BikeAction, type FieldChange } from './bike-history.entity.ts';
import type { ShopStore } from './shop-store.ts';

/**
 * Writes a row of history for every bike TypeORM inserts, updates or removes, as the subscriber
 * section of the database chapter registers one, in the transaction of the write (the manager of
 * the event). The user comes from the CLS store.
 */
@Injectable()
export class BikeHistorySubscriber implements EntitySubscriberInterface<Bike> {
  constructor(
    dataSource: DataSource,
    private readonly cls: ClsService<ShopStore>,
  ) {
    dataSource.subscribers.push(this);
  }

  /** Only the bikes. */
  listenTo(): typeof Bike {
    return Bike;
  }

  /** A new bike: every field as it was written. */
  async afterInsert(event: InsertEvent<Bike>): Promise<void> {
    const changes = Object.fromEntries(
      event.metadata.columns.map((c) => [
        c.propertyName,
        { after: c.getEntityValue(event.entity) as unknown },
      ]),
    );
    await this.keep(event.manager, 'created', event.entity, changes);
  }

  /** A changed bike: the columns TypeORM found changed, before and after. */
  async afterUpdate(event: UpdateEvent<Bike>): Promise<void> {
    const before = event.databaseEntity as Bike | undefined;
    const after = event.entity as Bike | undefined;
    // An update that never loaded the bike (`repository.update`, a query builder) brings neither.
    if (!before || !after) {
      return;
    }
    const changes = Object.fromEntries(
      event.updatedColumns.map((c) => [
        c.propertyName,
        {
          before: c.getEntityValue(before) as unknown,
          after: c.getEntityValue(after) as unknown,
        },
      ]),
    );
    await this.keep(event.manager, 'updated', after, changes);
  }

  /** A removed bike: the row as the database had it. */
  async afterRemove(event: RemoveEvent<Bike>): Promise<void> {
    const before = event.databaseEntity as Bike | undefined;
    if (!before) {
      return;
    }
    await this.keep(event.manager, 'removed', before, {});
  }

  private async keep(
    manager: EntityManager,
    action: BikeAction,
    bike: Bike,
    changes: Record<string, FieldChange>,
  ): Promise<void> {
    const row = new BikeHistory();
    row.bikeId = bike.id;
    row.action = action;
    row.userId = this.cls.get('user')?.sub ?? null;
    row.changes = changes;
    // eslint-disable-next-line @typescript-eslint/no-misused-spread -- the row as plain data is what the history keeps
    row.snapshot = { ...bike };
    await manager.save(row);
  }
}
