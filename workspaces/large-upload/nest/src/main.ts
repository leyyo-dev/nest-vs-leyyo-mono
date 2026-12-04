// The video desk of the shop on the Express adapter, the default of NestJS: a customer uploads
// the recording of a test ride, hundreds of megabytes large; the routes differ in where multer
// keeps the file, and one takes it in chunks that can be resumed (`@tus/server`).
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule);
