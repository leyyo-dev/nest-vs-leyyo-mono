// Personal data with the `redact` option of the default logger (`ConsoleLogger`, "Logger" page):
// the three field names, masked at any depth, in errors and their causes too.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ConsoleLogger } from '@nestjs/common';
import { AppModule } from './pii/app.module.ts';

// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS declares its options as a class and documents them as an object literal
await bootstrap(AppModule, undefined, {
  logger: new ConsoleLogger({ redact: ['email', 'phone', 'taxNo'] }),
});
