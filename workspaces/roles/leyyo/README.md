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
░██░████░███████ ░██ ░███████  ░███████
░███   ░██    ░██░██░██    ░██░██
░██    ░██    ░██░██░█████████ ░███████
░██    ░██    ░██░██░██              ░██
░██     ░███████ ░██ ░███████  ░███████

░██
░██
░██ ░███████ ░██    ░██░██    ░██ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 roles
🟩 security
🟩 jwt

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-roles-leyyo

Roles and the current user: the Leyyo applications of the topic: the staff routes of the Velo
shop by role with `@leyyo/security` and the `jwt` scheme of `@leyyo/security-jwt`, and the user of
the running call read with `caller.userId` of `@leyyo/caller`, on the `node:http` server.

```sh
npm run build -w @leyyo/nest-vs-leyyo-roles-leyyo
npm start -w @leyyo/nest-vs-leyyo-roles-leyyo   # dist/main.js; PRJ_PORT, 7261 by default
node dist/local.main.js                         # in this folder: the rules on each controller
```

The key of the tokens is `SECURITY_JWT_SECRET` of the environment (HS256, at least 32 bytes); the
suite makes one per run. No key is in the code.

| Entry point               | Row or mistake                                    | Sources                         |
| ------------------------- | ------------------------------------------------- | ------------------------------- |
| `src/main.ts`             | the rules for the whole app (`pipeline.use`)      | `src/global/`, `src/shop/`      |
| `src/local.main.ts`       | the rules on each controller, and one without any | `src/local/`                    |
| `src/no-auth.main.ts`     | `@HasRole` on a route nobody authenticates        | `src/no-auth/`                  |
| `src/public-role.main.ts` | `@Public()` and `@HasRole` on one route           | `src/public-role/`              |
| none (compiled by tsc)    | a typo in a role of the team's own constant       | `src/assets/unbuilt/role-typo/` |

| File                                                               | What it is                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `src/shop/shop-security.provider.ts`                               | the security provider: the `jwt` scheme, the roles of the caller from its token |
| `src/shop/audit.service.ts`, `src/shop/orders.service.ts`          | the services below the handler; the lower one reads `caller.userId`             |
| `src/shop/order-placed.listener.ts`, `src/shop/stock.scheduler.ts` | the event handler and the job that ask who the user is                          |
| `src/shop/constructions.ts`                                        | the counter of constructed instances                                            |

The suite of the topic, `../suite`, runs them next to the other framework's applications; the
results are in `../README.md`.
