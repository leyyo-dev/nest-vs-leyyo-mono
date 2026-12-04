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

   ░██                        ░██   ░██
   ░██                        ░██
░████████░███████  ░███████░████████░██░████████  ░████████
   ░██  ░██    ░██░██         ░██   ░██░██    ░██░██    ░██
   ░██  ░█████████ ░███████   ░██   ░██░██    ░██░██    ░██
   ░██  ░██              ░██  ░██   ░██░██    ░██░██   ░███
    ░████░███████  ░███████    ░████░██░██    ░██ ░█████░██
                                                        ░██
                                                  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 testing

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-testing

Tests a team writes, NestJS next to Leyyo: a unit test with three mocked dependencies and an e2e test of a protected route.

The scenarios of the topic. Here the tests of `../leyyo/test` and `../nest/test` are the subject:
the suite runs each side's own Vitest as a process and asserts which of its tests pass, which fail
and with what message; it lays a change (`src/assets/changes/`) over a copy of each application
(`../.run-*`, one per test file, removed when the run ends) and runs the unchanged tests and `tsc --noEmit` there; and
it builds both applications and starts them from `dist/` to see what the e2e tests should find.

```sh
npm test -w @leyyo/nest-vs-leyyo-testing
```

It needs no container.

| File                | Case   | Scenarios            |
| ------------------- | ------ | -------------------- |
| `test/unit.test.ts` | nvl-48 | nvl-t462 to nvl-t469 |
| `test/e2e.test.ts`  | nvl-49 | nvl-t470 to nvl-t477 |

`test/sides.ts` runs the test runners and the type checks, makes the changed copies and counts the
lines of a test file; the results are in `../README.md`.
