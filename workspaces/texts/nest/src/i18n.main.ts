// The shop with nestjs-i18n, the community package: its module, its validation pipe and its
// exception filter, as its documentation sets them up.
import { NestFactory } from '@nestjs/core';
import { I18nValidationExceptionFilter, I18nValidationPipe } from 'nestjs-i18n';
import { AppModule } from './i18n/app.module.ts';

const app = await NestFactory.create(AppModule);
app.useGlobalPipes(new I18nValidationPipe({ whitelist: true, transform: true }));
app.useGlobalFilters(new I18nValidationExceptionFilter());
app.enableShutdownHooks();
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
