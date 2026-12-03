// The entry point: `npm start` (`node dist/main.js`), with the documented default setup and the
// OpenAPI document of `@nestjs/swagger` at `/docs-json`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule, (app) => {
  const config = new DocumentBuilder().setTitle('Velo shop').setVersion('1.0.0').build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
});
