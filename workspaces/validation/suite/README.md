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

                   ░██░██       ░██           ░██   ░██
                   ░██          ░██           ░██
░██    ░██░██████  ░██░██ ░████████ ░██████░████████░██ ░███████ ░████████
░██    ░██     ░██ ░██░██░██    ░██      ░██  ░██   ░██░██    ░██░██    ░██
 ░██  ░██ ░███████ ░██░██░██    ░██ ░███████  ░██   ░██░██    ░██░██    ░██
  ░██░██ ░██   ░██ ░██░██░██   ░███░██   ░██  ░██   ░██░██    ░██░██    ░██
   ░███   ░█████░██░██░██ ░█████░██ ░█████░██  ░████░██ ░███████ ░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 validation

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-validation

Input validation, NestJS next to Leyyo: A6, A7, A8, A9 and C1: nested DTOs, query booleans, null, unknown fields, bodies that are no object.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each from its build in a process of its own on a free port, and send both the same requests.

```sh
npm test -w @leyyo/nest-vs-leyyo-validation
```

It needs no container.

The table of what each framework answers is in the README of the repository.

## A7 written as documented (nvl-1066)

The first A7 row (samples-t3) converts the query boolean with `@Type(() => Boolean)`, which turns
`"false"` into `Boolean("false")`, `true`. That decorator is not in the NestJS documentation; the
validation chapter gives two ways of its own, the primitive conversion of the `ValidationPipe`
with `transform: true` for a parameter typed `boolean`, and `ParseBoolPipe`
(`application/validation.md:278-303` of docs.nestjs.com). The row `nest/src/documented.main.ts`
writes `GET /bikes` both ways, next to the global `ValidationPipe({ whitelist: true, transform:
true })` of every topic. samples-t3 stays as "first written" and does not score.

| Request                               | Leyyo                       | NestJS, primitive conversion (`inStock`) | NestJS, `ParseBoolPipe` (`isElectric`) | Test      |
| ------------------------------------- | --------------------------- | ---------------------------------------- | -------------------------------------- | --------- |
| `?inStock=false`                      | 200, the bikes not in stock | 200, the bikes not in stock              | –                                      | nvl-t1099 |
| `?isElectric=false`                   | 200, the bikes not electric | –                                        | 200, the bikes not electric            | nvl-t1100 |
| `?inStock=maybe`, `?isElectric=maybe` | 422                         | 200, read as `false`                     | 200, read as `false`                   | nvl-t1101 |

- **`false` is read as `false` on both** when NestJS is written as its documentation shows: the
  first-written result ("Nest filters for true") is the cost of `@Type(() => Boolean)`, not of
  NestJS. **Equal.**
- **A text that is no boolean** is a 422 on Leyyo and a silent `false` on NestJS, on both
  documented ways: the global pipe runs before the parameter's pipe, and its conversion makes
  `false` of anything but `"true"` (`@nestjs/common` `pipes/validation.pipe.js`, `transformPrimitive`)
  before `ParseBoolPipe` sees it. `ParseBoolPipe` alone refuses it with a 400; the chapter offers it
  for a setup without auto-transformation. Leyyo is ahead here, on a narrower case than the first
  row claimed.
- samples-t4 (no conversion at all: a 400 for `"false"`) is unchanged: it fails closed, and the
  documented ways above are what a team adds.
