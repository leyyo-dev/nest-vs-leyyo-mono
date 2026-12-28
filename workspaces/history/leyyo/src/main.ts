// The entry point: the bikes as an entity on PostgreSQL (`SQL_POSTGRES_*`). The history is declared
// as the reader of the bike's lifecycle events with their values, so every write of the repository
// leaves a record event in the outbox, in its transaction; the relay hands the events to
// `HistoryKeeper`, which keeps them. The user of a call comes from its token.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './bikes.controller.ts';
import './history.controller.ts';
import './later.controller.ts';
import { caller } from '@leyyo/caller';
import { container, lifecycle, pipeline, registry } from '@leyyo/core';
import { entities, entityContext } from '@leyyo/entity';
import { EntityOutbox } from '@leyyo/entity/outbox';
import { PostgresRecordStore } from '@leyyo/record-postgres';
import { ProtectEntity } from '@leyyo/protect-entity';
import { Authenticate } from '@leyyo/security';
import { JwtSecurityProvider } from '@leyyo/security-jwt';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';
import { Bike } from './bike.ts';
import { HistoryKeeper } from './history-keeper.ts';

const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresRecordStore.create('main').database(database).schema('nvl_history').attach();
// The values of `@Pii` fields go into the events protected; the key ring lives in the entity store
// and is wrapped by `PROTECT_MASTER_KEYS` of the environment.
ProtectEntity.create().configure({ store: 'main' }).attach();
// The key of the tokens is `SECURITY_JWT_SECRET` of the environment, never in the code.
JwtSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();

entityContext.use({ user: () => caller.userId });
// Without a declared reader a write leaves no event (since `@leyyo/entity` of 2026-12-23).
entities.hook({ lifecycle: { hasValues: true } }, { models: [Bike] });
EntityOutbox.create()
  .configure({ handlers: [container.get(HistoryKeeper)] })
  .attach();
pipeline.use(registry.get(Authenticate));

await lifecycle.start();
