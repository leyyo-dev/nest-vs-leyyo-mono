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
░██ ░██████  ░█████████░██    ░██
░██      ░██      ░███ ░██    ░██
░██ ░███████    ░███   ░██    ░██
░██░██   ░██  ░███     ░██   ░███
░██ ░█████░██░█████████ ░█████░██
                              ░██
                        ░███████

 ░███████ ░██    ░██░██░████░██    ░██ ░███████
░██    ░██░██    ░██░███    ░██    ░██░██    ░██
░██       ░██    ░██░██      ░██  ░██ ░█████████
░██    ░██░██   ░███░██       ░██░██  ░██
 ░███████  ░█████░██░██        ░███    ░███████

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
🟩 lazy-loading

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-lazy-curve-leyyo

Where lazy loading pays: the Leyyo applications of the topic, Leyyo on the `node:http` server.

- `dist/main.js`: twenty feature areas; each controller is imported at start, each service is a
  catalog unit (`defineUnit`, `src/areas/units.ts`), imported with its package by the first request
  that needs it.
- `dist/jobs-main.js`: four `@Scheduler` jobs of `@leyyo/scheduler`; the job classes are light, as
  their decorators run at start, and each `run()` resolves its service from a unit
  (`catalog.resolve`).
- `dist/jobs-plain-main.js`: the same four jobs written the plain way, each importing its service,
  and its package, at the top.

```sh
npm run build -w @leyyo/nest-vs-leyyo-lazy-curve-leyyo
npm start -w @leyyo/nest-vs-leyyo-lazy-curve-leyyo              # the areas; PORT, 7261 by default
npm run start:jobs -w @leyyo/nest-vs-leyyo-lazy-curve-leyyo     # the jobs on units
npm run start:jobs-plain -w @leyyo/nest-vs-leyyo-lazy-curve-leyyo
```

The jobs attach `ManualSchedulerProvider` of `@leyyo/scheduler/testing`, which times nothing: under
a parent with an IPC channel, `src/clock.ts` runs the job a message names with `scheduler.runDue`,
so `../commands/curve.cjs` drives a compressed clock. Their runs are kept in the memory store,
attached with its reason (`schedulers.attachMemory('main', { memory: { reason } })`, the reason in
`src/clock.ts`): the rows start as production, where `@leyyo/scheduler` refuses a memory store
without one (`leyyo.scheduler.memory-refused`), and a shared store would add its driver to the
packages the topic counts. The suite of the topic, `../suite`, and
`../commands/curve.cjs` run them next to the NestJS applications.
