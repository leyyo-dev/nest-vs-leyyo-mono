// The entry point: the bikes as an entity on PostgreSQL (`SQL_POSTGRES_*`). Every write of the
// repository leaves a record event in the outbox, in its transaction; the relay hands the events
// to `HistoryKeeper`, which keeps them. The user of a call comes from its token.
import './guard.ts';
import './app-setup.service.ts';
import './bikes.controller.ts';
import './history.controller.ts';
import './later.controller.ts';
import { caller } from '@leyyo/caller';
import { container, lifecycle, pipeline, registry } from '@leyyo/core';
import { entityContext, entityLoops, OutboxRelay } from '@leyyo/entity';
import { PostgresEntityStore } from '@leyyo/entity-postgres';
import { dataProtection } from '@leyyo/protect';
import { EntityKeyStore } from '@leyyo/protect-entity';
import { Authenticate } from '@leyyo/security';
import { JwtSecurityProvider } from '@leyyo/security-jwt';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';
import { HistoryKeeper } from './history-keeper.ts';

const database = SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresEntityStore.create('main').database(database).schema('nvl_history').attach();
// The values of `@Pii` fields go into the events protected; the key ring lives in the entity store
// and is wrapped by `PROTECT_MASTER_KEYS` of the environment.
dataProtection.configure({ store: new EntityKeyStore() });
// The key of the tokens is `SECURITY_JWT_SECRET` of the environment, never in the code.
JwtSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();

entityContext.use({ user: () => caller.userId });
entityLoops.add(new OutboxRelay({ handlers: [container.get(HistoryKeeper)] }));
pipeline.use(registry.get(Authenticate));

await lifecycle.start();
