// Secrets of the environment with the `redact` option of the default logger (`ConsoleLogger`,
// "Logger" page): the two fields of the namespace, masked at any depth.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { ConsoleLogger } from '@nestjs/common';
import { AppModule } from './env/app.module.ts';

// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS declares its options as a class and documents them as an object literal
await bootstrap(AppModule, undefined, {
  logger: new ConsoleLogger({ redact: ['dbPassword', 'apiKey'] }),
});
