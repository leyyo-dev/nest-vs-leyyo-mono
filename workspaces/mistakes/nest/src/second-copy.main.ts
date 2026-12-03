// Mistake 10: a second copy of `@nestjs/common` in node_modules, loaded by the plugin of the discounts.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './second-copy/app.module.ts';

await bootstrap(AppModule);
