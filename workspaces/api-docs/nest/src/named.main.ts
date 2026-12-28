// The documented fix: `@ApiSchema({ name })` on each `Address` class.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './named/app.module.ts';

await bootstrap(AppModule, (app) => {
  const config = new DocumentBuilder().setTitle('Velo shop').setVersion('1.0.0').build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
});
