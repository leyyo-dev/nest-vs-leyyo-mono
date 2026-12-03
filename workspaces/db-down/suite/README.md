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

░██                                                      ░██░██
░██                                                      ░██░██
░██ ░███████ ░██    ░██░██    ░██ ░███████         ░████████░████████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██    ░██░██    ░██
░██░██       ░██   ░███░██   ░███░██    ░██       ░██   ░███░███   ░██
░██ ░███████  ░█████░██ ░█████░██ ░███████         ░█████░██░██░█████
                    ░██       ░██
              ░███████  ░███████

       ░██
       ░██
 ░████████ ░███████ ░██    ░██    ░██░████████
░██    ░██░██    ░██░██    ░██    ░██░██    ░██
░██    ░██░██    ░██ ░██  ░████  ░██ ░██    ░██
░██   ░███░██    ░██  ░██░██ ░██░██  ░██    ░██
 ░█████░██ ░███████    ░███   ░███   ░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 db-down
🟩 postgresql

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-db-down

The database down, NestJS next to Leyyo: down at start, readiness, recovery, a slow database and
a shutdown while it is down (nvl-57).

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each entry point from its build in a process of its own on a free port, and assert how it ended,
what it printed and what it answered.

```sh
export SQL_POSTGRES_HOST=127.0.0.1 SQL_POSTGRES_PORT=35432 SQL_POSTGRES_DATABASE=leyyo_test
export SQL_POSTGRES_USER=... SQL_POSTGRES_PASSWORD=...
npm test -w @leyyo/nest-vs-leyyo-db-down
```

It needs the container `ly-postgres` of the leyyo catalog; without `SQL_POSTGRES_HOST` every test
is skipped. The suite never touches the container: every scenario puts a TCP proxy of its own
(`test/database-proxy.ts`, a `node:net` server in the suite's process) between the application and
PostgreSQL and closes it (new connections refused, the open ones cut), opens it or makes it slow.
Each test file creates a schema of its own (`nvl_db_down_start`, `nvl_db_down_running`) with one
table, hands it to the applications as `SAMPLE_SCHEMA`, and drops it at its end.

| File                     | Scenarios                                                |
| ------------------------ | -------------------------------------------------------- |
| `test/start.test.ts`     | nvl-t682 to nvl-t691, nvl-t700                           |
| `test/running.test.ts`   | nvl-t692 to nvl-t699                                     |
| `test/database-proxy.ts` | the proxy                                                |
| `test/processes.ts`      | starting a process that may never listen, and the probes |

The results, the messages and what was not measured are in `../README.md`.
