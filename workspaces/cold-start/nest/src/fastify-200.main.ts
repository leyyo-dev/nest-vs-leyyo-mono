// The entry point of the 200-route application on Fastify (`@nestjs/platform-fastify`, the
// other platform of the documentation): the same module and pipe, listening on PORT at 127.0.0.1.
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { App200Module } from './app-200.module.ts';

const app = await NestFactory.create<NestFastifyApplication>(App200Module, new FastifyAdapter());
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
