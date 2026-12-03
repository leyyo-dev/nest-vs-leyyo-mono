// The photo desk of the shop on the Express adapter, the default of NestJS: a customer uploads a
// photo of a bike with a caption; the routes differ in where multer keeps the file.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
