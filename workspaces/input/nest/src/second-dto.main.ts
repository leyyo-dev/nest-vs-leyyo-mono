// A second DTO: `role` only in the DTO of an admin route behind the roles guard.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './second-dto/app.module.ts';

await bootstrap(AppModule);
