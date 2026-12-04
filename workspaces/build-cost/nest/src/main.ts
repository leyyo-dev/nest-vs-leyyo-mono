// The entry point as `nest new` writes it for an ES module project (without the optional
// `@nestjs/observe` instrument), with the global `ValidationPipe` of the documentation, listening
// on PORT at 127.0.0.1.
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

const app = await NestFactory.create(AppModule);
app.useGlobalPipes(new ValidationPipe());
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
