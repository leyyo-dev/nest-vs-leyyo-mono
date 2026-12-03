// The community row: typia and nestia. Built twice: by `tsc` with the rest of the application
// (`dist/typia.main.js`, no transform) and by `ttsc` on TypeScript 7 (`dist/ttsc/typia.main.js`),
// the compiler typia 15 needs for its transform. The OpenAPI document is composed by nestia from
// the same types and served at `/docs-json`.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { NestiaSwaggerComposer } from '@nestia/sdk';
import { TypiaModule } from './typia/typia.module.ts';

await bootstrap(TypiaModule, async (app) => {
  const document = await NestiaSwaggerComposer.document(app, { openapi: '3.1' });
  app
    .getHttpAdapter()
    .get('/docs-json', (_request: unknown, response: { json(body: unknown): void }) => {
      response.json(document);
    });
});
