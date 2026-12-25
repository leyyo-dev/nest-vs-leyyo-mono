import { Injectable } from '@leyyo/core';
import {
  entityEventCheck,
  EntityEventItems,
  type OutboxEvent,
  type OutboxHandler,
} from '@leyyo/entity';
import { InjectSql, type SqlBase } from '@leyyo/sql';

/**
 * Keeps the record events of the outbox as rows of `nvl_history.histories`: the part the history
 * service of leyyo/history-mono does behind a broker, written here as a handler of the outbox
 * relay, since that service is an application and no package.
 */
@Injectable()
export class HistoryKeeper implements OutboxHandler {
  @InjectSql()
  private accessor _db!: SqlBase;

  /** Only the record lifecycle events: the relay does not hold other topics for this handler. */
  handles(topic: string): boolean {
    return this._eventOf(topic) !== undefined;
  }

  /** Keeps one lifecycle event; a second copy of it is dropped by the key of the table. */
  async handle(topic: string, data: OutboxEvent['data']): Promise<void> {
    const event = this._eventOf(topic);
    if (event === undefined || !entityEventCheck.isRecord(topic, data)) {
      return;
    }
    await this._db.execute(
      `INSERT INTO nvl_history.histories
         (entity, record_id, revision, event, at, by, is_system, fields, "values")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (entity, record_id, revision, event) DO NOTHING`,
      [
        data.entity,
        data.id,
        data.revision,
        event,
        data.at ?? new Date().toISOString(),
        JSON.stringify(data.by ?? {}),
        data.isSystem ?? false,
        JSON.stringify(data.fields ?? []),
        JSON.stringify(data.values ?? {}),
      ],
    );
  }

  private _eventOf(topic: string): string | undefined {
    return EntityEventItems.find((e) => e.startsWith('record-') && topic.endsWith(`.${e}`));
  }
}
