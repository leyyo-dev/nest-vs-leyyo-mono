// The entry point of the 50-route application on Express, the default platform of `nest new`:
// the global `ValidationPipe` of the documentation, listening on PORT at 127.0.0.1.
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { App50Module } from './app-50.module.ts';

const app = await NestFactory.create(App50Module);
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
