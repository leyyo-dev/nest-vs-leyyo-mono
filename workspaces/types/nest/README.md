<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
                                ░██
                                ░██
░████████  ░███████  ░███████░████████    ░██    ░██ ░███████
░██    ░██░██    ░██░██         ░██░██████░██    ░██░██
░██    ░██░█████████ ░███████   ░██        ░██  ░██  ░███████
░██    ░██░██              ░██  ░██         ░██░██         ░██
░██    ░██ ░███████  ░███████    ░████       ░███    ░███████

░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████

   ░██
   ░██
░████████░██    ░██░████████  ░███████  ░███████
   ░██   ░██    ░██░██    ░██░██    ░██░██
   ░██   ░██    ░██░██    ░██░█████████ ░███████
   ░██   ░██   ░███░███   ░██░██              ░██
    ░████ ░█████░██░██░█████  ░███████  ░███████
                ░██░██
          ░███████ ░██

                                ░██
                                ░██
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 types

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-types-nest

Generics and interfaces as DTOs: the NestJS application of the topic: NestJS 12 on Express, in the
setup its documentation gives, and the same routes written with typia and nestia.

```sh
npm run build -w @leyyo/nest-vs-leyyo-types-nest   # tsc into dist/, then ttsc into dist/ttsc/
npm start -w @leyyo/nest-vs-leyyo-types-nest       # dist/main.js; PORT, 7262 by default
node dist/ttsc/typia.main.js                       # in this folder: the typia and nestia row
```

| Entry point (`src/*.main.ts`) | Built by                                 | What it is                                                                           |
| ----------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------ |
| `main`                        | `tsc` (TypeScript 6)                     | class-validator, class-transformer and `@nestjs/swagger`; the document: `/docs-json` |
| `typia.main`                  | `ttsc` (TypeScript 7), into `dist/ttsc/` | `src/typia/`: `@TypedBody`, `@TypedRoute`, `NestiaSwaggerComposer`; `/docs-json`     |
| `typia.main`                  | `tsc`, into `dist/` with the rest        | the same sources without the transform; stops at its start on purpose                |

| Route of `main`                                    | What it shows                                                          |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| `GET /bikes`, `GET /customers`                     | the page documented by a named class of the mixin factory              |
| `GET /bikes/inline`, `GET /customers/inline`       | the factory used in place in `@ApiOkResponse`                          |
| `GET /bikes/recipe`, `GET /customers/recipe`       | the generic-answer recipe: `@ApiExtraModels`, `getSchemaPath`, `allOf` |
| `GET /bikes/serialized`, `GET /bikes/exposed`      | `ClassSerializerInterceptor` with the page class, then with `@Expose`  |
| `POST /bikes/import`, `POST /bikes/import-generic` | the body as the factory's class, then as `GenericPageDto<BikeDto>`     |
| `POST /listings`, `POST /listings/interface`       | the body as a class with rules, then as an interface                   |

`native-typescript` is TypeScript 7 under an alias, the compiler `ttsc` runs; the repository's
`typescript` stays 6.0.3.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
