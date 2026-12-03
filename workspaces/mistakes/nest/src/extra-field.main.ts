// Mistake 8: the handler returns a field (`costCents`) its return type does not declare; with the `ClassSerializerInterceptor`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './extra-field/app.module.ts';
import { serializing } from './shop/serializing.ts';

await bootstrap(AppModule, serializing);
