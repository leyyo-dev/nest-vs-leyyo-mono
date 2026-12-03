// The naive handler: `PATCH /customers/:id` writes every field of its DTO, `role` included.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './naive/app.module.ts';

await bootstrap(AppModule);
