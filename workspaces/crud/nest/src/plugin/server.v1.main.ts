// The bike service as first written, built with the Swagger CLI plugin: no `@ApiProperty`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { setupDocs } from '../shop/docs.ts';
import { AppModule } from './v1/app.module.ts';

await bootstrap(AppModule, setupDocs);
