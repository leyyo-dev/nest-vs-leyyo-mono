// The entry point: every row of the Leyyo side in one application, each under its own path, on
// one PostgreSQL (`SQL_POSTGRES_*`). The plain, checked and locked rows write the table
// `nvl_lost_update.bikes` with statements of `@leyyo/sql`; the entity row keeps its bikes in the
// entity store on the same connection.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './plain/bikes.controller.ts';
import './checked/bikes.controller.ts';
import './locked/bikes.controller.ts';
import './entity/bike.repo.ts';
import './entity/bike.controller.ts';
import { lifecycle } from '@leyyo/core';
import { PostgresEntityStore } from '@leyyo/entity-postgres';
import { CredentialsInvalidError, PlainSecurityProvider } from '@leyyo/security';
import { SQL_POSTGRES_CONFIG, SqlPostgres } from '@leyyo/sql-postgres';

SqlPostgres.create().configure(SQL_POSTGRES_CONFIG).attach();
PostgresEntityStore.create().database('main').schema('nvl_lost_update').attach();
// An `EntityController` carries `@Authenticate()` on its ref routes, served or not, so the start
// asks for a security provider with the default scheme `jwt`; the routes of the topic are
// `@Public()` and no call reaches the scheme, which accepts no token.
PlainSecurityProvider.create()
  .security({
    schemes: {
      jwt: {
        extract: () => undefined,
        verify: () => {
          throw new CredentialsInvalidError();
        },
        challenge: () => 'Bearer',
      },
    },
  })
  .attach();

await lifecycle.start();
