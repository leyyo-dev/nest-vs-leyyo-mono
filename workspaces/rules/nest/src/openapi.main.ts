// The same shop with its OpenAPI document served, as the OpenAPI chapter of the documentation
// sets it up; no `@Api...` decorator is added to the mixin or the DTOs.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule, (app) => {
  const config = new DocumentBuilder().setTitle('Velo shop').setVersion('1.0.0').build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
});
