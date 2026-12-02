// The entry point of the lazy application with reports and admin in a Piscina pool, as `nest new`
// writes it (without the optional `@nestjs/observe` instrument), listening on PORT at 127.0.0.1.
import { NestFactory } from '@nestjs/core';
import { AppModule } from './piscina/app.module.ts';

const app = await NestFactory.create(AppModule);
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
