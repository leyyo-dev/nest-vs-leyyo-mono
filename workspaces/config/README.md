# Config: a typed value with a default, and a secret added

Reading a typed config value with a default and adding a secret, on NestJS 12 with
`@nestjs/config` and on Leyyo (nvl-45). The same nine keys of the Velo shop (`SHOP_*`) are given
to five rows through the environment, a `.env` file or a JSON file; every row is built with its
application's compiler settings and started from `dist/` as a process of its own, and the suite
asserts what that process answered, what it wrote and how it ended.

```sh
npm test -w @leyyo/nest-vs-leyyo-config
```

It needs no container.

Tested (2026-12-12, macOS): Node.js 24.22.1, TypeScript 6.0.3; `@nestjs/core` and `@nestjs/common`
12.6.3 on Express, `@nestjs/config` 12.1.1, Joi 18.3.2, class-validator 0.15.1, class-transformer
0.5.1, and as a row of its own zod 4.6.7; `@leyyo/core` 2.0.216, `@leyyo/rule-validator` 2.0.21,
`@leyyo/server` 2.0.105 on `@leyyo/server-node` 2.0.22.

## The rows

| Row             | What it is                                                                                                                                        | Entry point     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| no schema       | `ConfigModule.forRoot({ load })` and `ConfigService.get<T>()`, the first form of the "Configuration" page of the NestJS docs                      | `nest/plain`    |
| Joi             | the same with a Joi `validationSchema`, as "Schema validation" of the page                                                                        | `nest/joi`      |
| class-validator | the same with the `validate` function, `plainToInstance(…, { enableImplicitConversion: true })` and `validateSync`, as "Custom validate function" | `nest/validate` |
| zod             | the same with a zod schema in `validate`: the community row                                                                                       | `nest/zod`      |
| Leyyo           | one `@Config` section with `@Field`s, read with `config.get(ShopConfig)`                                                                          | `leyyo/config`  |

Every NestJS row also has the namespace `shop` (`registerAs`), written as the page writes its
`database` namespace: `parseInt(process.env.…, 10) || 20`, `=== 'true'`.

The community row is zod and not `nest-typed-config`: in the week before the test npm counted
66 482 downloads of `nest-typed-config`, 12 466 386 of `@nestjs/config`, and zod is what the
`validate` option is most often given outside the docs (`nestjs-zod` alone had 1 717 131). A zod
schema also gives the type of the documented `ConfigService<Env, true>`. The boolean of the zod
row is `z.stringbool()`, the form zod 4 has for the environment.

The keys:

| Key                 | What                      | Rule on the rows that check                     | Default   |
| ------------------- | ------------------------- | ----------------------------------------------- | --------- |
| `SHOP_PORT`         | the port                  | an integer from 1 to 65535                      | 7262/7261 |
| `SHOP_IS_PREVIEW`   | a switch                  | a boolean                                       | `false`   |
| `SHOP_PAGE_SIZE`    | the bikes of a page       | an integer                                      | 20        |
| `SHOP_CURRENCY`     | the currency              | `EUR` or `TRY`                                  | `EUR`     |
| `SHOP_SUPPLIER_URL` | the supplier's API        | a URL                                           | required  |
| `SHOP_CACHE_TTL_MS` | a duration                | an integer                                      | 60000     |
| `SHOP_DB_PASSWORD`  | a secret                  | a text                                          | required  |
| `SHOP_SUPPLIER_KEY` | the secret added last     | a text that ends with `-key`                    | required  |
| `SHOP_MAIL_KEY`     | a secret added carelessly | none: one step is left out on each side (below) | –         |

The class-validator row has no defaults: the class of the docs has none, the read gives one
(`get('SHOP_PAGE_SIZE', 20)`).

## What the application holds

`GET /probe/config` answers every value with its type at run time. The NestJS handler reads
`this.configService.get<number>('SHOP_PAGE_SIZE')`, so TypeScript says `number | undefined` on
every NestJS row; the Leyyo handler reads `config.get(ShopConfig).pageSize`, a `number`.

| Given                        | no schema                                               | Joi             | class-validator                     | zod             | Leyyo              | Test     |
| ---------------------------- | ------------------------------------------------------- | --------------- | ----------------------------------- | --------------- | ------------------ | -------- |
| `SHOP_PAGE_SIZE=25`          | the string `"25"`; `pageSize + 1` is `"251"`            | `25`            | `25`                                | `25`            | `25`               | nvl-t442 |
| `SHOP_IS_PREVIEW=false`      | the string `"false"`; `if (isPreview)` is taken         | `false`         | **`true`**                          | `false`         | `false`            | nvl-t443 |
| `SHOP_IS_PREVIEW=yes`        | the string `"yes"`                                      | the start stops | `true`                              | `true`          | `true`             | nvl-t461 |
| `SHOP_IS_PREVIEW=maybe`      | the string `"maybe"`                                    | the start stops | **`true`**                          | the start stops | the start stops    | nvl-t461 |
| `SHOP_PAGE_SIZE` not set     | `undefined`; 20 with `get(key, 20)`                     | `20`            | `undefined`; 20 with `get(key, 20)` | `20`            | `20`               | nvl-t444 |
| `SHOP_PAGE_SIZE=` (empty)    | `""`, also with `get(key, 20)`; `pageSize + 1` is `"1"` | the start stops | `0`                                 | `0`             | `20`, the default  | nvl-t445 |
| `SHOP_CACHE_TTL_MS=30s`      | `"30s"`; the namespace's `parseInt` hands `30`          | the start stops | the start stops                     | the start stops | the start stops    | nvl-t455 |
| `SHOP_PAGE_SZIE=50` (a typo) | 20 or `undefined`, no line                              | `20`, no line   | `undefined`, no line                | `20`, no line   | `20` and a warning | nvl-t459 |

- **`get<number>()` is a claim, not a cast.** Without a schema the value is the string of the
  environment whatever the type parameter says, and the application runs with it: `"25" + 1`,
  `if ("false")` (nvl-t442, nvl-t443). The namespace of the docs, which parses each key by hand,
  is right in these two cases on every row.
- **With a schema the NestJS rows hand a number.** Joi, class-validator and zod convert, and
  `ConfigService.get` answers the converted value (nvl-t442).
- **The class-validator form of the docs hands `true` for `false`.** `enableImplicitConversion`
  turns the string into a boolean with `Boolean("false")`, and `@IsBoolean()` then passes; `maybe`
  is `true` the same way (nvl-t443, nvl-t461). Joi takes `true` and `false` only; zod's
  `stringbool` and Leyyo take a list of words (`yes`, `no`, `1`, `0`, `on`, `off`, …) and refuse
  the rest.
- **An empty value is four things.** A string that the default of the read does not replace (no
  schema), an error (Joi), `0` (class-validator: `Number("")`; zod: `z.coerce.number()`), or
  "not set" (Leyyo) (nvl-t445).
- **No row has a unit.** There is no duration or size type on either side; the key carries the
  unit in its name (`_MS`), and `30s` stops the start on the four rows that check. The
  `parseInt` of the namespace reads `30s` as 30 milliseconds and writes no line (nvl-t455).
- **A key misspelled in the environment** is unknown to every schema and passes (Joi runs with
  `allowUnknown: true` under `@nestjs/config`). Leyyo starts too and writes the developer warning
  `leyyo.core.config.unmatched`, "SHOP_PAGE_SZIE (env) matches no config field" (nvl-t459).

## A start with a key missing or wrong

| Given                                        | no schema                                                                                                    | Joi, class-validator, zod, Leyyo                                  | Test     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | -------- |
| the three required keys missing              | starts; the values are `undefined`; no line                                                                  | exit code 1; all three keys named in one start                    | nvl-t446 |
| `SHOP_PORT=abc`                              | logs "Nest application successfully started"; listens on a Unix socket named `abc` in its folder, on no port | exit code 1; the key named                                        | nvl-t447 |
| `SHOP_CURRENCY=USD`                          | runs with `USD`                                                                                              | exit code 1; the key named                                        | nvl-t448 |
| `SHOP_SUPPLIER_URL=supplier`                 | runs with `supplier`                                                                                         | exit code 1; the key named                                        | nvl-t449 |
| the password pasted into `SHOP_SUPPLIER_KEY` | runs with it                                                                                                 | exit code 1; the key and the pattern named, the value not printed | nvl-t456 |

`workspaces/mistakes` (mistake 6, nvl-t113, nvl-t114) measured a missing key and a malformed
integer on class-validator, Joi and Leyyo, and five mistakes at once; the rows above add the row
without a schema, zod, and the other kinds of value.

### The keys and a mistake of another kind in one start, on Leyyo

The README of `@leyyo/core` 2.0.167 says a start whose config fails also runs the checks of the
classes that need no config ("the catalog's entries, the constraints of the decorators
(`requiresClass`, conflicts), the unions of DTOs and the rules of the type records") and fails
once with a `StartCheckError` whose items are the `ConfigLoadError` and each problem. Measured
with the three keys missing in an application that also has two mistakes in its classes
(`leyyo/several`): the field `@Field('number | leyyo.core.Integer')` of a DTO (a union that names
a type and the type it is part of), and a class with an `@OnBootstrap()` method and no
`@Injectable()`, which a controller takes with `@Inject` (nvl-t446).

| Start                                                        | What it names                                                                                                                              |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1: the three keys missing                                    | exit code 1, `leyyo.core.StartCheckError` "The start found 3 problems": the `ConfigLoadError` with the three keys, the hook, and the union |
| 2: the keys given, the union left as it is                   | exit code 1, `leyyo.core.StartCheckError` "The start found 2 problems": the hook and the union, each once                                  |
| the keys given, the union the only mistake (`several.union`) | exit code 1, `leyyo.core.type.held-member`, alone                                                                                          |
| the three keys missing, no mistake in a class (`config`)     | exit code 1, `leyyo.core.ConfigLoadError` itself, as before                                                                                |

```text
"message":"application start failed" … "error":{"name":"leyyo.core.StartCheckError","group":"developer",
"message":"The start found 3 problems","params":{"count":3,
  "hint":"One start ran every check it could, so each item is a problem of its own: the config first, then what the checks of the classes found.",
  "fix":"Fix each item; the next start names those left."}, "items":[
  {"name":"leyyo.core.ConfigLoadError","message":"Config could not be loaded","params":{"count":3, … the three keys …}, "items":[ … ]},
  {"name":"leyyo.core.DeveloperError","code":"leyyo.core.decorator.requires-class",
   "message":"@leyyo.core.OnBootstrap can be used only in classes marked with @leyyo.core.Injectable: PriceList.warm (src/several/price-list.ts:15) is in a class with no class decorator",
   "params":{ … "fix":"Mark the class of PriceList.warm (src/several/price-list.ts:15) with @leyyo.core.Injectable, or move the member to such a class."}},
  {"name":"leyyo.core.DeveloperError","code":"leyyo.core.type.held-member",
   "message":"leyyo.core.Integer is part of number, so number | leyyo.core.Integer is number",
   "params":{"where":"PriceDto.cents","union":"number | leyyo.core.Integer","member":"leyyo.core.Integer","holder":"number",
   "hint":"A union takes the first member a value fits; a member inside another is never taken, so its rules never run.",
   "fix":"Write number alone, or drop number: leyyo.core.Integer."}}]}
```

So one start names mistakes of three kinds: the config, the hook in a class without a class
decorator (with its member and its source line, since `@leyyo/core` 2.0.215; up to 2.0.214 it was
left out of that start, and the next start named it alone), and a union of a DTO. With the keys
given, the start names the hook and the union together, each once (`@leyyo/core` 2.0.223 and
2.0.224; up to 2.0.222 the hook stopped the start alone, and on 2.0.222 and 2.0.223 a mistake
could be named twice). A single mistake is thrown alone, as itself, not in a `StartCheckError`. With a class decorator on the class (`@Fqn`), the same
`requires-class` stops the import, before the start, as the conflict of `workspaces/mistakes`
does (seen while writing the scenario; not kept as a test).

NestJS has no counterpart of the two class mistakes (class-validator checks no union at the
start, and a provider without `@Injectable()` and without dependencies runs), so no NestJS row
was written here; `workspaces/mistakes` has the comparison with mistakes both sides can make
(nvl-t123, nvl-t124), where the conflict of its Leyyo application stops the import and no
`StartCheckError` is reached.

What each row writes; the lines of the stacks are left out.

The three keys missing (nvl-t446):

```text
Joi              ERROR [ExceptionHandler] Error: Config validation error: SHOP_SUPPLIER_URL: "SHOP_SUPPLIER_URL" is required
                 SHOP_DB_PASSWORD: "SHOP_DB_PASSWORD" is required
                 SHOP_SUPPLIER_KEY: "SHOP_SUPPLIER_KEY" is required
class-validator  ERROR [ExceptionHandler] Error: An instance of EnvironmentVariables has failed the validation:
                  - property SHOP_SUPPLIER_URL has failed the following constraints: isUrl
                 ,An instance of EnvironmentVariables has failed the validation:
                  - property SHOP_DB_PASSWORD has failed the following constraints: isString
                 ,An instance of EnvironmentVariables has failed the validation:
                  - property SHOP_SUPPLIER_KEY has failed the following constraints: matches
zod              ERROR [ExceptionHandler] ZodError: [
                   { "expected": "string", "code": "invalid_type", "path": [ "SHOP_SUPPLIER_URL" ],
                     "message": "Invalid input: expected string, received undefined" },
                   … the same for SHOP_DB_PASSWORD and SHOP_SUPPLIER_KEY (seven lines each as printed)
Leyyo            "message":"application start failed" … "error":{"name":"leyyo.core.ConfigLoadError","group":"developer",
                 "message":"Config could not be loaded","params":{"count":3,"hint":"The config is checked as a whole at start; …",
                 "fix":"Correct these keys (environment, .env or the config files); the fix of each says whether it may be left unset:
                 SHOP_SUPPLIER_URL: required, not set (a value of leyyo.core.Url)
                 SHOP_DB_PASSWORD: required, not set (a value of leyyo.core.PlainText)
                 SHOP_SUPPLIER_KEY: required, not set (a value of leyyo.core.PlainText)"}, "items":[ … one ConfigValueError per key ]}
```

The wrong values, the sentence per key:

| Given                         | Joi                                                                | class-validator (the constraints) | zod                                                     | Leyyo                                   | Test     |
| ----------------------------- | ------------------------------------------------------------------ | --------------------------------- | ------------------------------------------------------- | --------------------------------------- | -------- |
| `SHOP_PORT=abc`               | `"SHOP_PORT" must be a number`                                     | `max, min, isInt`                 | `Invalid input: expected number, received NaN`          | `must be a value of leyyo.core.Port`    | nvl-t447 |
| `SHOP_CURRENCY=USD`           | `"SHOP_CURRENCY" must be one of [EUR, TRY]`                        | `isIn`                            | `Invalid option: expected one of "EUR"\|"TRY"`          | `must be one of 'EUR' \| 'TRY'`         | nvl-t448 |
| `SHOP_SUPPLIER_URL=supplier`  | `"SHOP_SUPPLIER_URL" must be a valid uri`                          | `isUrl`                           | `Invalid URL`                                           | `Must be a URL`                         | nvl-t449 |
| `SHOP_CACHE_TTL_MS=30s`       | `"SHOP_CACHE_TTL_MS" must be a number`                             | `isInt`                           | `Invalid input: expected number, received NaN`          | `must be a value of leyyo.core.Integer` | nvl-t455 |
| `SHOP_IS_PREVIEW=maybe`       | `"SHOP_IS_PREVIEW" must be a boolean`                              | passes, `true`                    | `Invalid option: expected one of "true"\|"1"\|"yes"\|…` | `must be a value of boolean`            | nvl-t461 |
| `SHOP_SUPPLIER_KEY` no `-key` | `"SHOP_SUPPLIER_KEY" fails to match the required pattern: /-key$/` | `matches`                         | `Invalid string: must match pattern /-key$/`            | `Must match /-key$/`                    | nvl-t456 |

- **Without a schema nothing stops.** The application starts with three keys missing and with
  every wrong value, and writes no line about any of them (nvl-t446 to nvl-t449). With
  `SHOP_PORT=abc`, `app.listen` takes the string as the path of a Unix socket: the log says
  "successfully started" and no port answers (nvl-t447).
- **The four rows that check behave alike**: exit code 1 before a port is opened, every wrong
  key of the start named at once (nvl-t446), no value printed, the pasted password neither
  (nvl-t448, nvl-t449, nvl-t456).
- **Joi's sentences are the plainest**: "is required", "must be one of [EUR, TRY]". zod names the
  allowed values too. class-validator gives the names of its constraints, and for a missing key
  the constraint the key would have failed (`isUrl`, `matches`). Leyyo says "required, not set"
  and the type for a missing key since `@leyyo/core` 2.0.308 (up to 2.0.307 "Expected
  leyyo.core.PlainText at $.supplierUrl, got undefined"), and "must be one of 'EUR' | 'TRY'" or
  "must be a value of <type>" for a value that does not fit since 2.0.310 (up to 2.0.309 its type
  and the path of the field, "... at $.currency, got string"). None prints the value.
- **Only Leyyo adds what to do**, per key: "Set SHOP_SUPPLIER_URL to a value of
  leyyo.core.PlainText." for a required key (nvl-t446), and "…, or leave it unset for the field's
  default." for a key that has one (nvl-t447). Up to `@leyyo/core` 2.0.159 the sentence offered
  the default for required keys too.

## Where the value is read

| What                                                                    | NestJS                                                                                         | Leyyo                                                 | Test     |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------- |
| `configService.get<number>('SHOP_PAGE_SZIE')`                           | compiles; `undefined` at run time on every row, no line                                        | there is no string key to misspell                    | nvl-t450 |
| `configService.get<number>('shop.pageSzie')`, into the namespace        | compiles; `undefined`                                                                          | –                                                     | nvl-t450 |
| the same with a default, `get('SHOP_PAGE_SZIE', 20)`                    | `20`: the default hides the typo                                                               | –                                                     | nvl-t450 |
| `getOrThrow('SHOP_PAGE_SZIE')`                                          | a 500 when the route is called: `TypeError: Configuration key "SHOP_PAGE_SZIE" does not exist` | –                                                     | nvl-t450 |
| `ConfigService<Env, true>` and `get('SHOP_PAGE_SZIE', { infer: true })` | does not compile (TS2769, "No overload matches this call")                                     | –                                                     | nvl-t451 |
| the injected namespace, `this.shop.pageSzie`                            | does not compile (TS2551, "Did you mean 'pageSize'?")                                          | –                                                     | nvl-t451 |
| `config.get(ShopConfig).pageSzie`                                       | –                                                                                              | does not compile (TS2551, "Did you mean 'pageSize'?") | nvl-t451 |
| a value read while the modules load, the key in the `.env` file         | `process.env.SHOP_PAGE_SIZE` is `undefined`; the application starts                            | not run                                               | nvl-t452 |
| the same, the key in the environment                                    | the string `"30"`; the application starts                                                      | `config.get` stops the process, exit code 1           | nvl-t452 |

Leyyo at the import (nvl-t452):

```text
DeveloperError: Config is read before it is loaded (velo.shop.ShopConfig); load runs at the config stage
  params: {
    section: 'velo.shop.ShopConfig',
    hint: 'The lifecycle loads the config at its config stage; values read earlier (e.g. at import) do not exist yet.',
    fix: 'Read velo.shop.ShopConfig with config.get(...) after the config stage, e.g. in an @OnBootstrap hook or a handler, never at module load.',
    '$code': 'leyyo.core.config.not-loaded'
  },
  where: 'src/early/price-list.ts:5'
}
```

- **The first read of the NestJS docs is not checked by the compiler.** `get<T>('KEY')` takes any
  string and any `T`; a misspelled key is `undefined` on every row, with or without a schema
  (nvl-t450). The two typed forms of the same page, `ConfigService<Env, true>` with
  `{ infer: true }` and the injected namespace (`ConfigType<typeof shopConfig>`), refuse the typo
  at compile time, the namespace with the same message as Leyyo (nvl-t451).
- **On Leyyo the typed read is the only read.** The section is a class; a field is a property
  (nvl-t451).
- **At import time NestJS answers by where the key is.** A module that reads `process.env` when
  it is imported (a constant, an option of a decorator) gets `undefined` for a key of the `.env`
  file, because `ConfigModule` reads the file later, and the application starts with it; with the
  key in the environment the same line works. Leyyo's `config.get` refuses the read at import and
  names the line of the source, `src/early/price-list.ts:5` (nvl-t452).

## Where the values come from

| What                                                     | NestJS (all four rows)                                                                                                               | Leyyo                                                                                            | Test     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | -------- |
| a `.env` file in the folder                              | read by `ConfigModule.forRoot()`                                                                                                     | not read by Leyyo: `npm start` of `leyyo new` is `node --env-file-if-exists=.env`                | nvl-t453 |
| `SHOP_PAGE_SIZE=25` in the file, `40` in the environment | 40: the environment wins                                                                                                             | 40: the environment wins (the rule of Node.js)                                                   | nvl-t453 |
| started with plain `node`, the keys only in `.env`       | starts (the module reads the file)                                                                                                   | the start stops on the three keys and says `.env` has them but was not read (since core 2.0.307) | nvl-t454 |
| `config/default.json` with a currency and a page size    | no such file (`load: [() => …]` is the team's to write)                                                                              | read; the environment wins over it (40), the currency of the file is used                        | nvl-t454 |
| `process.env` after a start from the `.env` file         | every key of the file, the two secrets too; Joi and zod also write the defaults they filled (`SHOP_CACHE_TTL_MS`, `SHOP_IS_PREVIEW`) | the keys of the file without the two `@Secret` keys                                              | nvl-t460 |

## A secret added

`SHOP_SUPPLIER_KEY` is the secret added last. What is written for it:

```ts
// Leyyo: one place, the section
@Field('leyyo.core.PlainText')
@Matches(/-key$/)
@Secret()
supplierKey!: string;

// NestJS: the schema (here Joi) …
SHOP_SUPPLIER_KEY: Joi.string().pattern(/-key$/).required(),
// … and the namespace, or a `get<string>('SHOP_SUPPLIER_KEY')` where it is used
supplierKey: process.env['SHOP_SUPPLIER_KEY'],
```

What each step is checked by, and what happens when it is left out:

| Step                                         | NestJS                                                                                                | Leyyo                                                                    | Test               |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------ |
| the key is set in the deployment             | checked at the start when the schema has it                                                           | checked at the start: a field without a default is required              | nvl-t446           |
| the key is in the schema                     | left out: the application starts without the key, the namespace holds `undefined`, no line            | no such step: the field is the schema                                    | nvl-t457           |
| the key is read with its right name          | `get('KEY')`: not checked, `undefined`; the typed forms: at compile time                              | at compile time                                                          | nvl-t450, nvl-t451 |
| the value fits its rule                      | checked at the start, the value not printed                                                           | checked at the start, the value not printed                              | nvl-t456           |
| the value is masked in logs and error params | no feature (`workspaces/secrets`, nvl-t235, nvl-t236)                                                 | `@Secret()`; left out: the dump writes the value in clear, no line warns | nvl-t458           |
| the key leaves `process.env` after the start | no feature (nvl-t233); the `.env` file's keys are written into `process.env` by the module (nvl-t460) | `@Secret()`; left out: the key stays                                     | nvl-t458           |

`SHOP_MAIL_KEY` is the careless case on both sides: on NestJS it is in the namespace and in no
schema, on Leyyo the field has no `@Secret()` and is optional.

- NestJS, every row: the start passes without the key and the dump prints `mailKey: undefined`
  (nvl-t457).
- Leyyo, with the key set: `process.env` still has `SHOP_MAIL_KEY` while `SHOP_DB_PASSWORD` and
  `SHOP_SUPPLIER_KEY` are gone, and the dump is (nvl-t458)

  ```json
  { "dbPassword": "[Redacted]", "supplierKey": "***", "mailKey": "Foobar123!!-mail" }
  ```

Where a secret of the environment shows up after the start (a child process, a config dump, the
params of an error, a crash, the diagnostic report) is measured in `workspaces/secrets`
(nvl-t233 to nvl-t241) and not repeated here.

## Code

Lines without blank lines and comments.

| What                                                            | no schema          | Joi                                 | class-validator                                     | zod                                             | Leyyo                                                 |
| --------------------------------------------------------------- | ------------------ | ----------------------------------- | --------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------- |
| the eight keys from `SHOP_PORT` to `SHOP_SUPPLIER_KEY`, checked | nothing, unchecked | 15 lines more in the module, 1 file | 49 lines, 2 files (`env.validation.ts`, the module) | 18 lines, 2 files (`env.schema.ts`, the module) | 24 lines of the section, 1 file (27 up to 2026-12-27) |
| the namespace `shop` with six of them, parsed by hand           | 9 lines, 1 file    | the same 9                          | the same 9                                          | the same 9                                      | – (the section is the typed object)                   |
| one secret more, with its pattern                               | 1 line             | 2 lines in 2 files                  | 3 lines in 2 files                                  | 2 lines in 2 files                              | 4 lines in 1 file, one of them `@Secret()`            |
| the application of the row (the probes included)                | 93 lines, 5 files  | 108 lines, 5 files                  | 142 lines, 6 files                                  | 111 lines, 6 files                              | 147 lines, 7 files (150 up to 2026-12-27)             |

A Leyyo field takes one to three lines (a decorator per line), a Joi or zod key one: the section is
longer than the Joi and the zod schema. Since `@leyyo/core` 2.0.319 (2026-12-27) a key with a
format names it in its type, `@Field('leyyo.core.Port')`, one line where `@Field('leyyo.core.Integer')`
and `@Port()` took two, and a wrong value names the format: `SHOP_PORT: must be a value of
leyyo.core.Port` (nvl-t447, common-t2284). The Leyyo application is longer as a whole: a DTO for
every answer and the files of `shop/` (the namespace, the guard, the server's start).

## Where NestJS is ahead or equal

- **A number, a boolean and a default with Joi or zod**: equal to Leyyo (nvl-t442 to nvl-t444).
- **Keys missing or wrong at the start, with Joi, class-validator or zod**: equal. Exit code 1,
  every key of the start named at once, no value printed (nvl-t446 to nvl-t449, nvl-t455,
  nvl-t456).
- **The sentences**: equal on a wrong value since `@leyyo/core` 2.0.310 (2026-12-26, nvl-1034):
  "must be one of [EUR, TRY]" against "must be one of 'EUR' | 'TRY'", where Leyyo gave the type
  and the path, "got string" of a value that is always text (nvl-t448). For a missing key they are equal since `@leyyo/core`
  2.0.308 (2026-12-26, nvl-1034): "is required" against "required, not set (a value of
  leyyo.core.PlainText)", where Leyyo said "Expected leyyo.core.PlainText at $.supplierUrl, got
  undefined" before (nvl-t446). Only
  Leyyo adds a fix per key; since `@leyyo/core` 2.0.160 it no longer offers a default a required
  key does not have (nvl-t446).
- **An empty value**: Joi refuses `SHOP_PAGE_SIZE=` at the start; Leyyo takes the default without
  a line (nvl-t445). Which is right depends on the team; Joi's is the one that cannot hide a
  mistake of the deployment.
- **The `.env` file**: NestJS is ahead. `ConfigModule` reads it; Leyyo leaves it to
  `node --env-file-if-exists`, and started without the flag it stops on keys that are in the file
  (nvl-t453, nvl-t454). Up to `@leyyo/core` 2.0.305 its message named ".env" among the places to
  correct; since 2.0.307 (2026-12-26, nvl-1034) it says that `.env` of the folder has those keys
  but the process did not read it, and names `node --env-file-if-exists=.env`. Reading the file
  itself stays Node.js's: the core reads it only to explain a failed start.
- **The environment over the `.env` file**: equal (nvl-t453).
- **A misspelled key at the read, with the typed forms of the docs**: equal, a compile error; the
  injected namespace gives the same "Did you mean 'pageSize'?" (nvl-t451).
- **A value read at import time, the key in the environment**: NestJS answers it; Leyyo refuses
  `config.get` at import (nvl-t452).
- **A unit of a duration**: equal, no row has one (nvl-t455).
- **A secret's value in the message of a failed start**: equal, not printed (nvl-t456).
- **A careless secret**: equal in kind. Each side has one step that nothing checks: the schema on
  NestJS (nvl-t457), `@Secret()` on Leyyo (nvl-t458).
- **Lines**: the Joi and the zod schema are shorter than the Leyyo section (15 and 18 lines
  against 24, 27 before the format types of 2026-12-27), and every NestJS application is shorter
  than the Leyyo one. On the same work, the keys checked and read as a typed object, the schema
  takes the 9 lines of the `shop` namespace too: 24 lines with Joi, 27 with zod and 58 with
  class-validator against the 24 of the section, equal to Joi (recounted 2026-12-27, nvl-1034).

## Left as it is, on purpose

- **`config.get` refuses a read at import** (nvl-t452). At import the sources are not all read:
  the config files, the settings of a ConfigMap and the overrides of a test come at the config
  stage, so a value read earlier would be the environment's alone, the same line giving another
  value by where the key is set, as NestJS's `undefined` for a key of the `.env` file shows. One
  answer for every source is the refusal, with the line of the source and a fix that names
  `@OnBootstrap` or a handler. A value a decorator needs at import is a constant of the code, or
  an option the area reads at start.

- **A key is a field with its decorators, one per line.** The type, the secret mark and a
  pattern sit on the key they belong to, and the section is the object the code reads, typed, so
  there is no second place that names the keys. A Joi or zod key is one line in the schema, and
  the typed object is written again beside it.
- **Every answer of the sample has a DTO.** It is what the API document and the check of the
  answer read; the NestJS applications return plain objects. The DTOs of the answers are 57
  lines (the probe's 44), more than the difference of the applications (147 lines against 93 to
  142).

## Findings on the Leyyo side

1. The README of `@leyyo/core` has no section that tells how to write a config section: `@Config`,
   which field is required, the default, `.env`. It describes the start (`ConfigLoadError`),
   `config.preset` and the warnings; the section of this topic was written from the JSDoc of the
   decorators and from the config page of the site.
2. The message of a failed start says "Correct these keys (environment, .env or the config
   files)", and Leyyo reads no `.env` file: started with plain `node`, the keys of the file are
   missing (nvl-t454).
3. Corrected in `@leyyo/core` 2.0.160: up to 2.0.159 the same message ended "or unset them for
   their defaults", and each item "or leave it unset for the field's default", for required keys
   that have no default. Now the message says "the fix of each says whether it may be left
   unset", and only the item of a key with a default offers it (nvl-t446, nvl-t447).
4. Corrected in `@leyyo/core` 2.0.308 (nvl-1034): up to 2.0.307 a missing required key was
   reported as a type mismatch, "Expected leyyo.core.PlainText at $.supplierUrl, got undefined",
   without the word "required" or "missing"; now it reads "required, not set (a value of
   leyyo.core.PlainText)" (nvl-t446).
5. Two `@Secret` fields of one section are masked two ways in one log line: `"[Redacted]"` for
   the field with a type only, `"***"` for the field that also has a rule (`@Matches`), whichever
   decorator is written first (nvl-t458).
6. A field that holds a key and has no `@Secret()` is written in clear and stays in
   `process.env`; nothing warns (nvl-t458).
7. An empty value of an optional key is taken as "not set" without a line (nvl-t445).
8. Up to `@leyyo/core` 2.0.222 the checks of the classes were not gathered with each other when
   the keys were given: the hook stopped the start alone and the union came only in the next
   start; 2.0.223 gathers them, and 2.0.224 names each mistake once (nvl-t446). (Up to 2.0.214 the
   first start left the hook out, and `StartCheckError` had no `hint` and no `fix` of its own;
   both are fixed in 2.0.215.)

## Not measured

- `nest-typed-config`; `ConfigModule.forFeature`, `expandVariables`, `envFilePath` with several
  files, `ignoreEnvFile`, `cache`, `ConfigModule.envVariablesLoaded`, conditional modules.
- Joi with `validationOptions` (`allowUnknown: false`, `abortEarly: true`); `z.coerce.boolean()`
  in place of `z.stringbool()`; defaults as initializers of the class-validator class.
- Other class mistakes next to a config error: a catalog entry, a conflict, a rule of a type
  record; more than one class mistake in the first start; a config error next to a missing
  provider or a route check, which the README of `@leyyo/core` says still show on their own.
- A required key given empty; a number with a decimal point or an exponent; a port out of range
  (`workspaces/mistakes` has `SHOP_STOCK_PORT=99999`).
- Leyyo's `config.report()`, `@Alias`, `forkConfig`, `switchable`, `onDemand`, `config.preset`,
  `@ClearEnv`, a section's `validate`, `<environment>.json` next to `default.json`, `${VAR}` in a
  file; a change while running (`@leyyo/app-config`, measured in `workspaces/live`, nvl-29) and a
  config server (`@leyyo/app-config-client`).
- The text log of a developer machine (`IS_LOCAL=true`) for a failed start, and `.TODO.md`.
- The Leyyo import-time error started from another folder than the application's (its `where` is
  then a path relative to that folder).
- The lint rules of either side for config (`leyyo.env.missing` of the editor module, a rule that
  forbids `process.env` outside the namespace).
- Where a secret shows up after the start: `workspaces/secrets`.
- The Fastify adapter, `nest build`, SWC, a CommonJS build of the NestJS application; Windows
  (keys that ignore case); Linux.
