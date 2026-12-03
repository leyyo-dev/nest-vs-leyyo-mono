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

░██                                                             ░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████   ░██████  ░████████ ░██
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██ ░██    ░██░██
░██░█████████░██    ░██░██    ░██░██    ░██  ░███████ ░██    ░██░██
░██░██       ░██   ░███░██   ░███░██    ░██ ░██   ░██ ░███   ░██░██
░██ ░███████  ░█████░██ ░█████░██ ░███████   ░█████░██░██░█████ ░██
                    ░██       ░██                     ░██
              ░███████  ░███████                      ░██

       ░██
       ░██
 ░████████ ░███████  ░███████  ░███████
░██    ░██░██    ░██░██    ░██░██
░██    ░██░██    ░██░██        ░███████
░██   ░███░██    ░██░██    ░██       ░██
 ░█████░██ ░███████  ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 openapi
🟩 asyncapi

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-api-docs

API documents, NestJS next to Leyyo: two Address classes in one application, what the OpenAPI and AsyncAPI documents and a generated client make of them.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each variant from its build in a process of its own on a free port, read the documents it serves,
run `@hey-api/openapi-ts` on the OpenAPI ones and assert what came out and what was printed.

```sh
npm test -w @leyyo/nest-vs-leyyo-api-docs
```

It needs no container.

| File               | Scenarios            |
| ------------------ | -------------------- |
| `api-docs.test.ts` | nvl-t262 to nvl-t276 |

The results are in `../README.md`.
