// CASL: the ability lists the fields a customer may write; the handler asks it for every field.
import { bootstrap } from './shop/bootstrap.ts';
import { AppModule } from './casl/app.module.ts';

await bootstrap(AppModule);
