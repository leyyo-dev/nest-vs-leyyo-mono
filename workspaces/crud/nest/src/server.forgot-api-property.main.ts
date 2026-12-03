// `color` added everywhere, but without its two `@ApiProperty()`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { setupDocs } from './shop/docs.ts';
import { AppModule } from './forgot-api-property/app.module.ts';

await bootstrap(AppModule, setupDocs);
