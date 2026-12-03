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
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 roles
🟩 security

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-roles

Roles and the current user, NestJS next to Leyyo: a route by role, a new route with no decorator,
a role on a public route, and the user read deep in a service, after a timer, in an event handler
and in a job.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
the entry points from their builds, each in a process of its own on a free port, sign the tokens
with a key made for the run, and assert what each application answered, logged and constructed.

```sh
npm test -w @leyyo/nest-vs-leyyo-roles
```

It needs no container.

| File                        | Scenarios                                                                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test/routes.test.ts`       | nvl-t402 to nvl-t413: no token, a wrong role, an expired and a tampered token, a token of another service, a new route with no decorator, a role without authentication, a typo, class and method |
| `test/current-user.test.ts` | nvl-t414 to nvl-t418: the user two levels deep, after a timer, in an event handler, in a job; the instances created per request                                                                   |
| `test/tokens.ts`            | the key of the run and the tokens signed with it                                                                                                                                                  |

The results, the messages and what was not measured are in `../README.md`.
