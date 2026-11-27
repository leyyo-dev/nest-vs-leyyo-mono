// The entry point of the eager application, as `nest new` writes it (without the optional
// `@nestjs/observe` instrument), listening on PORT at 127.0.0.1.
import { NestFactory } from '@nestjs/core';
import { AppModule } from './eager/app.module.ts';

const app = await NestFactory.create(AppModule);
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
