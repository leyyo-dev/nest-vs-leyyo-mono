// The video desk of the shop on the Express adapter, the default of NestJS: a customer uploads
// the recording of a test ride, hundreds of megabytes large; the routes differ in where multer
// keeps the file, and one takes it in chunks that can be resumed (`@tus/server`).
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

// The suite stops one process with the documented `forceCloseConnections` (nvl-t996), which
// closes the open connections on a stop instead of waiting for them.
const forceClose = process.env['NEST_FORCE_CLOSE_CONNECTIONS'] === 'true';
// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS declares its options as a class and documents them as an object literal
await bootstrap(AppModule, undefined, { forceCloseConnections: forceClose });
