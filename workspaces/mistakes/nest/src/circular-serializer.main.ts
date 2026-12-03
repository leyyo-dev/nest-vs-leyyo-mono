// Mistake 9 with the `ClassSerializerInterceptor`: the handler returns an object that points back at itself.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './circular/app.module.ts';
import { serializing } from './shop/serializing.ts';

await bootstrap(AppModule, serializing);
