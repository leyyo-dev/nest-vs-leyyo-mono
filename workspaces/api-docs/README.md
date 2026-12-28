# API documents: two classes of one name

One application of the Velo bike shop with two `Address` classes in two folders: the billing one
(`street`, `city`, `taxId`) and the shipping one (`street`, `city`, `floor`). Each is the body and
the answer of a route (`POST /billing/addresses`, `POST /shipping/addresses`) and travels in an
event (`shop.invoice-issued` with the billing address, `shop.parcel-sent` with the shipping one).
The topic measures what the OpenAPI and AsyncAPI documents of each side make of the two classes,
and what a client generated from the OpenAPI document gets (nvl-26).

| Row                           | What it is                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------- |
| Leyyo                         | `@leyyo/doc-openapi` and `@leyyo/doc-asyncapi`, attached with no option; each class an `@Fqn` |
| Leyyo, no `@Fqn`              | the two classes as first written, with no `@Fqn` (`unnamed`)                                  |
| Leyyo, one FQN                | `@Fqn(FQN)` on both: the namespace and the class name, `velo.shop.Address` twice (`same-fqn`) |
| NestJS                        | `@nestjs/swagger` as its OpenAPI chapter sets it up; `@ApiProperty()` on the fields           |
| NestJS, the other order       | the same module with the shipping controller listed first (`reversed`)                        |
| NestJS, `@ApiSchema`          | the documented fix: `@ApiSchema({ name })` on each class (`named`)                            |
| `nestjs-asyncapi` (community) | 2.0.1, the AsyncAPI package the NestJS community uses; NestJS itself has no AsyncAPI document |

```sh
npm test -w @leyyo/vs-nest-api-docs
```

It needs no container: no broker runs, the documents are made from the code. The Leyyo
application attaches its Kafka broker (`BROKER_KAFKA_BROKERS=127.0.0.1:9`), which opens on the
first publish; nothing publishes, so nothing is dialled (nvl-t275). The NestJS application
connects no microservice: its `@EventPattern` handlers are written and nothing calls them.

Tested (2026-12-12): Node.js 26.12.1, TypeScript 6.0.3; `@nestjs/core`, `@nestjs/common` and
`@nestjs/microservices` 12.6.3 on Express, `@nestjs/swagger` 12.1.3, class-validator 0.15.1,
class-transformer 0.5.1; `@leyyo/core` 2.0.216, `@leyyo/server` 2.0.105 on `@leyyo/server-node`
2.0.22, `@leyyo/common-http` 2.0.74, `@leyyo/security` 2.0.31, `@leyyo/doc` 2.0.24,
`@leyyo/doc-openapi` 2.0.30, `@leyyo/doc-asyncapi` 2.0.26, `@leyyo/broker` 2.0.59,
`@leyyo/broker-kafka` 2.0.29; the client generator `@hey-api/openapi-ts` 0.99.0 (types only).
Tested again (2026-12-25) on `@leyyo/core` 2.0.295, `@leyyo/server` 2.0.153 on
`@leyyo/server-node` 2.0.43, `@leyyo/common-http` 2.0.89, `@leyyo/security` 2.0.55, `@leyyo/doc`
2.0.55, `@leyyo/doc-openapi` 2.0.44, `@leyyo/doc-asyncapi` 2.0.35, `@leyyo/broker` 2.0.102,
`@leyyo/broker-kafka` 2.0.50 and `@leyyo/cli` 2.0.170; what changed is marked with its version.

The Leyyo build runs `leyyo extract` first, as every Leyyo application does, and ships its
`src/assets/leyyo/types.json` in `dist/assets`; the core does not start in production without it
(`leyyo.core.di.records.missing`, on `@leyyo/core` 2.0.295, not on 2.0.282). The three variants share one
package, and gen takes them all: the two `Address` classes without `@Fqn` and the two with one
FQN do not stop it, because it records only handlers and `@Infer` classes, and these are
`@Field` classes. It does refuse a producer without an FQN (`leyyo.cli.gen.open`: its handler's
signature cannot be recorded), so each producer has an `@Fqn` of its own variant
(`velo.shop.InvoiceProducer`, `velo.shop.unnamed.InvoiceProducer`,
`velo.shop.sameFqn.InvoiceProducer`, ...); no test reads these names.

## Results

| What                                                | Leyyo                                                                                                                       | NestJS                                                                                            | Test                         |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------- |
| `Address` schemas in the OpenAPI document           | 2: `velo.shop.billing.Address`, `velo.shop.shipping.Address`                                                                | **1**: `Address`, with the shipping fields; `taxId` is nowhere in the document                    | nvl-t262, nvl-t263           |
| Where the billing route points                      | body and answer: `$ref` to `velo.shop.billing.Address`, with `taxId` (the body in place before `@leyyo/doc-openapi` 2.0.36) | body and answer: `$ref` to `Address`, **the shipping shape**                                      | nvl-t262, nvl-t263           |
| Which class wins                                    | –                                                                                                                           | the class of the controller listed last in `controllers`; the other order gives the billing shape | nvl-t264                     |
| What says so                                        | –                                                                                                                           | one `WARN` line when the document is first built; no file, no route; the document is served       | nvl-t265                     |
| The routes themselves                               | billing takes `taxId`, 422 for the shipping shape: as documented                                                            | billing takes `taxId`, **400 for the body its document describes**                                | nvl-t266, nvl-t268           |
| The documented fix                                  | –                                                                                                                           | `@ApiSchema({ name })` on each class: 2 schemas, each route its own, no warning                   | nvl-t267                     |
| The two classes without `@Fqn`                      | starts, routes work; the OpenAPI document is **500** with `leyyo.core.contract.name-clash` in the log                       | –                                                                                                 | nvl-t272                     |
| The two classes with one FQN                        | the process ends while loading the second class: `leyyo.core.fqn.duplicated`                                                | –                                                                                                 | nvl-t274                     |
| AsyncAPI document of the two events                 | 2 channels, 2 messages, 4 schemas; each payload refers to the `Address` of its folder                                       | no document; the OpenAPI document has nothing of the handlers                                     | nvl-t275, nvl-t276           |
| AsyncAPI, the two classes without `@Fqn`            | **500**, `leyyo.core.contract.name-clash`, the message names the two fields                                                 | –                                                                                                 | nvl-t273                     |
| `nestjs-asyncapi` 2.0.1                             | –                                                                                                                           | does not install next to `@nestjs/swagger` 12 (`ERESOLVE`); forced, it fails at import            | by hand, see below           |
| Generated client, body of `POST /billing/addresses` | `VeloShopBillingAddress = { street: string; city: string; taxId: string }`                                                  | `Address = { street: string; city: string; floor: number }`; with `@ApiSchema`: `BillingAddress`  | nvl-t269, nvl-t270, nvl-t271 |

## The OpenAPI documents, as produced

### Leyyo (`GET /infra/openapi.json`, nvl-t262)

```json
"/billing/addresses": {
  "post": {
    "operationId": "BillingController.keep",
    "requestBody": {
      "required": true,
      "content": {
        "application/json": {
          "schema": { "$ref": "#/components/schemas/velo.shop.billing.Address" }
        }
      }
    },
    "responses": {
      "201": {
        "description": "Created",
        "content": {
          "application/json": {
            "schema": { "$ref": "#/components/schemas/velo.shop.billing.Address" }
          }
        }
      }
    }
  }
}
```

`/shipping/addresses` is the same with `floor` (`"type": "integer"`) and
`velo.shop.shipping.Address`. Both schemas are under `components.schemas` with the fields of
their class. The body and the answer are both a `$ref`. Since `@leyyo/doc-openapi` 2.0.36 a body
that is the whole input class is a `$ref` to its component (its README, doc-t227); before, the
body was written in place, field by field, and only the answer was a `$ref`. (The `example` of
each body and answer and the 422 answer are left out above.)

### NestJS (`GET /docs-json`, nvl-t263)

```json
"/billing/addresses": {
  "post": {
    "operationId": "BillingController_keep",
    "requestBody": {
      "required": true,
      "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Address" } } }
    },
    "responses": {
      "201": {
        "description": "",
        "content": { "application/json": { "schema": { "$ref": "#/components/schemas/Address" } } }
      }
    }
  }
}
```

```json
"components": {
  "schemas": {
    "Address": {
      "type": "object",
      "properties": {
        "street": { "type": "string" },
        "city": { "type": "string" },
        "floor": { "type": "number" }
      },
      "required": ["street", "city", "floor"]
    }
  }
}
```

`/shipping/addresses` has the same two `$ref`s. The module lists `BillingController` before
`ShippingController`; the schema is the class the scan met last. With the two controllers in the
other order (`reversed.app.module.ts`) the one `Address` schema has `taxId` and no `floor`, and
the shipping route points to it (nvl-t264).

What NestJS prints, once, when the document is first asked for, not at start (nvl-t265):

```text
[Nest] 17571  - 12/03/2026, 6:42:25 PM    WARN Duplicate DTO detected: "Address" is defined multiple times with different schemas.
Consider using unique class names or applying @ApiExtraModels() decorator with custom schema names.
Note: This will throw an error in the next major version.
```

It names the schema, not the two classes, their files or the routes. The document is served with
status 200 all the same. The setup is the documentation's (`SwaggerModule.setup('docs', app,
documentFactory)`), which builds the document on the first request: an application whose
document nobody opens prints nothing.

### What a consumer of the NestJS document gets wrong

- A client generated from it types the billing body as the shipping address: `taxId` is in no
  type of the generated file (nvl-t270). The code it lets a developer write,
  `{ street, city, floor }` to `POST /billing/addresses`, is answered 400,
  `["taxId should not be empty", "taxId must be a string"]`, because the route validates its own
  class (nvl-t266). The answer's type has `floor`, which the route does not send, and lacks `taxId`,
  which it sends.
- Swagger UI and any contract test built on the document show and check the same wrong shape.
- Which of the two routes is wrong changes with the order of `controllers` in the module
  (nvl-t264), so moving a line in a module changes the published contract of another route.

### The fix on the NestJS side (nvl-t267, nvl-t271)

```ts
import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ name: 'BillingAddress' })
export class Address {
```

2 files, +2 −1 lines each (the decorator and its import). The document then has `BillingAddress`
and `ShippingAddress`, each route points to its own, the warning is gone and the generated client
has `body: BillingAddress` with `taxId`. Renaming one class instead touches 6 lines in 3 files of
this application (the class, three lines of the controller's file, two of the event's);
that count is read from the sources, the renamed variant is not built.

## Leyyo: when the two classes cannot be told apart

### No `@Fqn` (`unnamed`, nvl-t272, nvl-t273)

The application starts and both routes answer 201 with their own fields; nothing is logged about
the classes until a document is asked for. `GET /infra/openapi.json` then answers 500 with
`{"name":"leyyo.core.InternalError","message":"Internal error", ...}`, the second time as the
first, and the log has the warning and, per request, the error (JSON lines, shortened):

```text
"code":"leyyo.core.fqn.missing"
"message":"Address reaches a contract (an API document, a schema or the wire) without an FQN, so it is named Address there"

"code":"leyyo.core.contract.name-clash"
"message":"OpenAPI: \"Address\" names two types, Address (a class without an FQN) (at POST /billing/addresses (BillingController.keep)) and Address (a class without an FQN) (at POST /shipping/addresses (ShippingController.keep))"
"hint":"A contract refers to a type by its name, so one name stands for one type; a number added to the second would change with the load order and hide the clash."
"fix":"Give each class an FQN from the namespace of its own project, so their names differ:\n@Fqn(FQN)\nclass ...\nor rename one of them; a class the framework makes is named after its source (the entity, the base of a mapped type)."
```

`GET /infra/asyncapi.json` answers 500 the same way; its message says where the two classes are
used:

```text
"message":"AsyncAPI: \"Address\" names two types, Address (a class without an FQN) (at InvoiceIssued.address) and Address (a class without an FQN) (at ParcelSent.address)"
```

So the clash is refused, not written: no document with one `Address` for two classes leaves the
application. In the running application it surfaces when a document is built (the first request
of it), not at start; the routes are not affected. The build says it before that: `leyyo extract`
(`@leyyo/cli-manifest` 2.0.123 and later) warns of two classes with `@Field` fields, one name and
no FQN, each with the file of the other (nvl-t1144):

```text
WARN  leyyo.cli.Cli  Address has no FQN, and neither has the Address of src/unnamed/shipping/address.ts: a document that reaches both is refused (leyyo.core.contract.name-clash); give each @Fqn(FQN), or rename one  file=src/unnamed/billing/address.ts:4
WARN  leyyo.cli.Cli  Address has no FQN, and neither has the Address of src/unnamed/billing/address.ts: a document that reaches both is refused (leyyo.core.contract.name-clash); give each @Fqn(FQN), or rename one  file=src/unnamed/shipping/address.ts:4
```

The fix: `@Fqn(FQN.of('billing.Address'))` and `@Fqn(FQN.of('shipping.Address'))`, 2 files, +3 −1
lines each (the decorator, the import of the namespace, `Fqn` added to the import of
`@leyyo/core`). That is `main`.

### One FQN for both (`same-fqn`, nvl-t274)

`@Fqn(FQN)` on both classes asks for `velo.shop.Address` twice. The process ends with a non-zero
code while it loads the second class, before the application starts; this is
`leyyo.core.fqn.duplicated` of the registry, not `leyyo.core.contract.name-clash`:

```text
DeveloperError: FQN "velo.shop.Address" is already used
    at setFqn (.../node_modules/@leyyo/core/dist/chunk-SPAGYZKY.js:1677:11)
    ...
  params: {
    fqn: 'velo.shop.Address',
    hint: 'An FQN finds one target; two targets with it are two names that clash, or two copies of one package.',
    fix: 'Rename one of the two targets that use "velo.shop.Address" (a copied @Fqn is the usual cause), or load one copy of the package (npm ls; overrides in package.json).',
    '$code': 'leyyo.core.fqn.duplicated'
  },
  where: 'src/same-fqn/shipping/address.ts:6'
```

## The AsyncAPI documents

### Leyyo (`GET /infra/asyncapi.json`, nvl-t275)

```json
"components": {
  "messages": {
    "shop.invoice-issued": { "payload": { "$ref": "#/components/schemas/velo.shop.InvoiceIssued" } },
    "shop.parcel-sent": { "payload": { "$ref": "#/components/schemas/velo.shop.ParcelSent" } }
  },
  "schemas": {
    "velo.shop.billing.Address": { "properties": { "street": {}, "city": {}, "taxId": {} } },
    "velo.shop.InvoiceIssued": {
      "properties": {
        "invoiceId": { "type": "string", "minLength": 1 },
        "address": { "$ref": "#/components/schemas/velo.shop.billing.Address" }
      }
    },
    "velo.shop.shipping.Address": { "properties": { "street": {}, "city": {}, "floor": {} } },
    "velo.shop.ParcelSent": {
      "properties": {
        "parcelId": { "type": "string", "minLength": 1 },
        "address": { "$ref": "#/components/schemas/velo.shop.shipping.Address" }
      }
    }
  }
}
```

(Shortened: the headers, examples and field schemas of the addresses are left out.) The two
`send` operations are `InvoiceProducer.issued` and `ParcelProducer.sent`. What was written for
it: the second line of `ApiDocSetup.attach()`.

A producer needs an attached broker: with none, the start fails with `leyyo.broker.not-found`
("No broker of this name"). The application therefore attaches `BrokerKafka`, which logs
`connection left for its first use` and dials nothing while nothing is published.

### NestJS (nvl-t276)

NestJS has no AsyncAPI document: its documentation has no chapter for one, and `@nestjs/swagger`
writes nothing for `@EventPattern` handlers or their payload classes. The two events of the
NestJS application are documented nowhere.

### `nestjs-asyncapi` 2.0.1 (by hand, not in the suite)

The package cannot be a dependency of this repository, so its row is not a test. In an empty
folder with `@nestjs/common`, `@nestjs/core`, `@nestjs/microservices` and
`@nestjs/platform-express` `^12.6.3`, `@nestjs/swagger` `^12.1.3` and `nestjs-asyncapi` `^2.0.1`
(2026-12-03):

```text
$ npm install
npm error code ERESOLVE
npm error ERESOLVE unable to resolve dependency tree
npm error Found: @nestjs/swagger@12.1.3
npm error Could not resolve dependency:
npm error peer @nestjs/swagger@"^7.0.0 || ^8.0.0 || ^11.0.0" from nestjs-asyncapi@2.0.1
```

Installed with `--legacy-peer-deps`, an application of the two events decorated with
`@AsyncApiReceive` compiles and stops when it is started:

```text
Error [ERR_PACKAGE_PATH_NOT_EXPORTED]: Package subpath './dist/utils/validate-path.util' is not defined by "exports" in .../node_modules/@nestjs/swagger/package.json
```

The package reads files inside `@nestjs/swagger/dist`, which version 12 does not export. How
it names two `Address` classes is therefore not measured; it builds its schemas with the schema
factory of `@nestjs/swagger` (read from its code, not run).

## The generated client

`@hey-api/openapi-ts` 0.99.0 with its `@hey-api/typescript` plugin only, run by the suite on the
document each application serves.

From the Leyyo document (nvl-t269):

```ts
export type VeloShopBillingAddress = { street: string; city: string; taxId: string };
export type BillingControllerKeepData = {
  body: VeloShopBillingAddress;
  path?: never;
  query?: never;
  url: '/billing/addresses';
};
export type BillingControllerKeepResponses = { 201: VeloShopBillingAddress };
```

From the NestJS document (nvl-t270):

```ts
export type Address = { street: string; city: string; floor: number };
export type BillingControllerKeepData = {
  body: Address;
  path?: never;
  query?: never;
  url: '/billing/addresses';
};
export type BillingControllerKeepResponses = { 201: Address };
```

From the NestJS document with `@ApiSchema` (nvl-t271): `body: BillingAddress`, with
`BillingAddress = { street: string; city: string; taxId: string }`.

`openapi-typescript` 7.13.0 was the first choice; its peer range is `typescript@^5.x`, so it is
not a dependency of this repository (TypeScript 6.0.3). Run by hand in a folder of its own on the
same two documents, it gives the same result: the Leyyo billing body with `taxId`, the NestJS one
`components["schemas"]["Address"]`.

## Code

Lines are code lines: no blank lines, no comments, as Prettier lays them out.

| What                                                  | Leyyo                                                          | NestJS                                                                                         |
| ----------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| One `Address` class                                   | 11 lines (9 without its `@Fqn`)                                | 7 lines (three decorators on a line, NestJS's own style)                                       |
| One domain (address, route, event, sender or handler) | 4 files, 49 lines (11, 15, 10, 13)                             | 4 files, 36 lines (7, 11, 7, 11)                                                               |
| The OpenAPI document                                  | 1 line and 1 import in `api-doc-setup.service.ts` (11 lines)   | 2 lines and 1 import in `main.ts`; `@ApiProperty()` per field, `@ApiCreatedResponse` per route |
| The AsyncAPI document                                 | 1 line and 1 import in the same file                           | no feature                                                                                     |
| Telling the two classes apart                         | 2 files, +3 −1 each (`@Fqn`, written from the start in `main`) | 2 files, +2 −1 each (`@ApiSchema({ name })`)                                                   |

The Leyyo setup (`shop/`: guard, namespace, config, server attach), the broker line of `main.ts`
and the NestJS module are not counted in any row.

## Where NestJS is ahead or equal

- **Leyyo ahead: when it shows.** NestJS notices the two classes of one name when the document
  is first built, with one `WARN` line that names no file (nvl-t265). Leyyo's application does
  too (nvl-t272), and since `@leyyo/cli-manifest` 2.0.123 `leyyo extract`, the first step of the
  build, warns of the two classes without an FQN: one line per class, with its file and line
  and the file of the other (nvl-t1144). An application whose document nobody asks for still
  gets that warning at build time.
- **Ahead: lines.** The fix is one line shorter per class (`@ApiSchema` against `@Fqn` and the
  import of the namespace), and a domain is 36 lines against 47.
- **Equal: the body in the document.** With `@ApiSchema` the body of a route is a `$ref` to a
  named schema, so the generated client has a named type for it (`BillingAddress`, nvl-t271).
  Since `@leyyo/doc-openapi` 2.0.36 the Leyyo body is a `$ref` too, and the client's body type is
  `VeloShopBillingAddress` (nvl-t262, nvl-t269); before, Leyyo wrote the body in place and the
  client's body type had no name, and NestJS was ahead here.
- **Ahead: the document stays readable.** The NestJS document is served with its warning; the
  Leyyo application without `@Fqn` serves no document at all, and a caller outside `development`
  sees only `Internal error` (nvl-t272); on a developer machine the 500 carries the clash in its
  `chain`, with both routes (nvl-t1139). For a developer who only wants to look at the other
  routes, NestJS answers; kept so on purpose, see below.
- **Ahead: no broker to attach.** The NestJS application starts with its handlers and no
  transport. The Leyyo application does not start with a producer and no broker attached
  (`leyyo.broker.not-found`); attached and unused, it dials nothing (nvl-t275). Kept so on
  purpose, see below.

## Left as it is, on purpose

Decided 2026-12-26 (nvl-1025, by the session that works the nvl items):

- **A document with one name for two classes is refused, not served.** The NestJS document that
  is served is wrong: its route takes the billing shape and answers 400 for the body its document
  describes (nvl-t266, nvl-t268), and a client generated from it is wrong the same way. A refused
  document can't be copied into a client; the developer reads why in the log and, in
  `development`, in the answer (nvl-t1139).
- **A producer needs a broker at the start.** A producer without a broker is a setup that cannot
  publish; found at the start (`leyyo.broker.not-found`), it never becomes a lost event at the
  first publish in production. A service that only documents its events attaches the broker and
  pays nothing: it dials nothing until a message is sent.
- **The fix takes one line more per class** (2026-12-27, nvl-1025): `@Fqn(FQN.of('billing.Address'))`
  and the import of the project's namespace, against `@ApiSchema({ name })`. The FQN comes from the
  one namespace of the project, so two packages can't pick the same name by hand, and the same
  name serves the document, the errors on the wire, the registry and the log. A `name` typed per
  class would give that up to save the import.

## Where Leyyo is weaker than expected

- **The OpenAPI clash named neither the routes nor the files** up to `@leyyo/doc-openapi` 2.0.45;
  since 2.0.46 it names the route and the member of each class
  (`at POST /billing/addresses (BillingController.keep)`), as the AsyncAPI message names the
  fields (nvl-t272, nvl-t273). It names no file; `leyyo extract` names the files at build time
  (nvl-t1144). Before 2.0.36 the message named
  `"Address.Response"`, a schema that is in no source and in no document.
- **The caller of the document gets `Internal error`** outside `development`; the reason is in the
  log of the application (nvl-t272), and in the answer's `chain` on a developer machine
  (nvl-t1139, since `@leyyo/core` 2.0.305).
- **Two classes with one FQN are not `leyyo.core.contract.name-clash`.** They are refused earlier,
  as `leyyo.core.fqn.duplicated`, when the second class loads; its `where` names the source line
  of the second file only, not the class that has the FQN already (nvl-t274).
- **The warning `leyyo.core.fqn.missing` comes late.** It is logged when a document is asked for,
  not at start and not when the routes answer (nvl-t272).

## Not measured

- `nestjs-asyncapi` on NestJS 12: it does not install or run (above), so how it names two classes
  is unknown.
- The NestJS CLI plugin of `@nestjs/swagger` (fields without `@ApiProperty()`), `nest build`
  itself, and `leyyo openapi` / `leyyo asyncapi` of the leyyo CLI (the documents without a
  running application).
- The events on a real broker: no message is published or read on either side.
- Renaming a class as the fix, on either side: counted from the sources, not built.
- Other generators (`openapi-generator`, `orval`, `swagger-typescript-api`).
