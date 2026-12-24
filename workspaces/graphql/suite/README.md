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

                                     ░██                 ░██
                                     ░██                 ░██
 ░████████░██░████░██████  ░████████ ░████████  ░████████░██
░██    ░██░███         ░██ ░██    ░██░██    ░██░██    ░██░██
░██    ░██░██     ░███████ ░██    ░██░██    ░██░██    ░██░██
░██   ░███░██    ░██   ░██ ░███   ░██░██    ░██░██   ░███░██
 ░█████░██░██     ░█████░██░██░█████ ░██    ░██ ░█████░██░██
       ░██                 ░██                        ░██
 ░███████                  ░██                        ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 graphql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-graphql

GraphQL, NestJS next to Leyyo: A27: N+1 and DataLoader, guards per field, expected errors in the log.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests.

```sh
npm test -w @leyyo/nest-vs-leyyo-graphql
```

It needs no container.

The table of what each framework answers is in the README of the repository.

## The rows that score

- **A guard on a field, under a public root.** nvl-t3 is NestJS as first written: `@UseGuards` on
  a `@ResolveField`, which does not run unless `fieldResolverEnhancers: ['guards']` is set
  (`@nestjs/graphql` 14.3.0, `dist/interfaces/gql-module-options.interface.d.ts:80-83`). With that one option (nvl-t4, `guards.main.ts`)
  the guard runs per field: the staff read the note, every other caller gets `null` and one
  `FORBIDDEN` error per order, where Leyyo gives `null` without an error. nvl-t4 is the row that
  scores: equal on what is read, NestJS adds one error per order to the answer.
- **An outage in a resolver.** nvl-t5 throws `ServiceUnavailableException`, an
  `IntrinsicException` that NestJS's external exception filter does not log
  (`@nestjs/core/exceptions/external-exception-filter.js:5-8`), so "Nest logs neither" is an
  effect of that choice. The client of a service that is down throws an error of its own:
  `stockReportDown` throws `WarehouseDownError`, and NestJS logs it at `error` with its stack
  (nvl-t1108). Equal on the log for the outage; what stays Leyyo's is the answer (503 and
  `leyyo.core.ServiceUnavailableError` against `INTERNAL_SERVER_ERROR` on both NestJS rows) and
  the `debug` line for the 404, of which NestJS logs nothing (nvl-t5).
