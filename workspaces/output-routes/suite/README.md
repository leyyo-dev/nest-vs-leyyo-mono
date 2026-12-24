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

                       ░██                          ░██
                       ░██                          ░██
 ░███████ ░██    ░██░████████░████████ ░██    ░██░████████
░██    ░██░██    ░██   ░██   ░██    ░██░██    ░██   ░██
░██    ░██░██    ░██   ░██   ░██    ░██░██    ░██   ░██
░██    ░██░██   ░███   ░██   ░███   ░██░██   ░███   ░██
 ░███████  ░█████░██    ░████░██░█████  ░█████░██    ░████
                             ░██
                             ░██

                              ░██
                              ░██
░██░████░███████ ░██    ░██░████████░███████  ░███████
░███   ░██    ░██░██    ░██   ░██  ░██    ░██░██
░██    ░██    ░██░██    ░██   ░██  ░█████████ ░███████
░██    ░██    ░██░██   ░███   ░██  ░██              ░██
░██     ░███████  ░█████░██    ░████░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 output
🟩 routes

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-output-routes

Output and routes, NestJS next to Leyyo: A10, A11 and A14: answers as a whitelist, circular answers, a fixed segment after /:id.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests.

```sh
npm test -w @leyyo/nest-vs-leyyo-output-routes
```

It needs no container.

The table of what each framework answers is in the README of the repository.

## The documented options of NestJS (nvl-t1104 to nvl-t1106)

`output-routes.test.ts` (samples-t9 to samples-t12) runs the NestJS application as first written:
no route option, no serializer. NestJS 12 documents an option for each of its rows, and
`documented.test.ts` starts `nest/dist/documented.main.js` and `nest/dist/conflict.main.js` with
them (`@nestjs/common` 12.7.6; `nest-application-options.interface.d.ts:38-50`,
`serializer/standard-schema-serializer.interceptor.d.ts`). These are the rows that score:

| Row                                               | NestJS, as documented                                                                                    | Leyyo                        | Test                   |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------------------- |
| A14 `/bikes/featured` after `/bikes/:id`          | `routeResolutionStrategy: 'specificity'`: 200, the same bikes                                            | 200, by default              | nvl-t1104              |
| the same, with the order kept                     | `routeConflictPolicy: { shadow: 'error' }`: the start is refused, both handlers named                    | -                            | nvl-t1105              |
| A10 a customer with `passwordHash` returned       | `StandardSchemaSerializerInterceptor` and `@SerializeOptions({ schema })`: 200 without it, the same body | 200 without it, by `@Output` | nvl-t1106              |
| A11 a branch whose bikes point back, with a type  | the same interceptor and a schema: 200, the same body                                                    | 200                          | nvl-t1106              |
| a route without a schema / without an answer type | 500, nothing checked                                                                                     | 500, the handler named       | nvl-t1106, samples-t12 |

So the claim of the first rows narrows: NestJS has the same results with one option of
`NestFactory.create` for the route order and one interceptor plus a schema per route for the
answer. What stays Leyyo's is the default: a fixed segment wins in any order without an option,
and the answer of a typed route is a whitelist without a second declaration (NestJS writes the
schema next to the class it returns, 23 lines of zod here, and a route that forgets
`@SerializeOptions` sends the record as it is). Neither scenario has a `@Secret` field, so these
rows say nothing about secrets in an answer (see `workspaces/secrets`). `zod` is imported by
`nest/src/documented/schemas.ts` from the root of the repository; it is not yet a dependency in
`nest/package.json`.
