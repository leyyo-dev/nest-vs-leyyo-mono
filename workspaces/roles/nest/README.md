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

                 ░██                                                    ░██
                 ░██                                                    ░██
░██░████░███████ ░██ ░███████  ░███████ ░████████  ░███████  ░███████░████████
░███   ░██    ░██░██░██    ░██░██░██████░██    ░██░██    ░██░██         ░██
░██    ░██    ░██░██░█████████ ░███████ ░██    ░██░█████████ ░███████   ░██
░██    ░██    ░██░██░██              ░██░██    ░██░██              ░██  ░██
░██     ░███████ ░██ ░███████  ░███████ ░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 roles
🟩 jwt
🟩 nestjs-cls

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-roles-nest

Roles and the current user: the NestJS applications of the topic: the staff routes of the Velo
shop by role on NestJS 12, with the `AuthGuard` (on `@nestjs/jwt`), the `RolesGuard`, `@Roles()`
and `@Public()` of the authentication and authorization chapters, and the user of the running
call read from a request-scoped provider or from the store of `nestjs-cls`.

```sh
npm run build -w @leyyo/nest-vs-leyyo-roles-nest
npm start -w @leyyo/nest-vs-leyyo-roles-nest   # dist/main.js; PORT, 7262 by default
node dist/cls.main.js                          # in this folder: the row with nestjs-cls
node dist/local.main.js                        # in this folder: the guards on each controller
```

The key of the tokens is `JWT_SECRET` of the environment; the suite makes one per run. No key is
in the code.

| Entry point            | Row                                              | Sources                         | The current user                                              |
| ---------------------- | ------------------------------------------------ | ------------------------------- | ------------------------------------------------------------- |
| `src/main.ts`          | NestJS as documented: both guards as `APP_GUARD` | `src/scoped/`, `src/passed/`    | `Scope.REQUEST` with `@Inject(REQUEST)`; or passed down       |
| `src/cls.main.ts`      | NestJS with `nestjs-cls`: the same guards        | `src/cls/`                      | `cls.get('user')`, set by the guard; every provider singleton |
| `src/local.main.ts`    | the guards with `@UseGuards` on each controller  | `src/local/`                    | not read                                                      |
| none (compiled by tsc) | a typo in a role of the `Role` enum              | `src/assets/unbuilt/role-typo/` |                                                               |

The guards, the decorators, the `Role` enum and the controllers every row shares are in
`src/shop/`.

The suite of the topic, `../suite`, runs them next to the other framework's applications; the
results are in `../README.md`.
