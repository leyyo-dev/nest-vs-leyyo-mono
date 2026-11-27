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
░████████  ░███████  ░███████░████████
░██    ░██░██    ░██░██         ░██
░██    ░██░█████████ ░███████   ░██
░██    ░██░██              ░██  ░██
░██    ░██ ░███████  ░███████    ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 lazy-loading

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-lazy-curve-nest

Where lazy loading pays: the NestJS applications of the topic, NestJS 12 on Express, all on the
same twenty area services (`src/areas`).

- `dist/eager-main.js`: the areas as feature modules imported by the application module
  (`src/eager`).
- `dist/lazy-main.js`: the controllers in the application module, each loading its area's module
  with `LazyModuleLoader` as the documentation shows (`src/lazy`).
- `dist/jobs-eager-main.js`: four jobs on `@nestjs/schedule` the documented way, `@Cron` on a
  provider method with the service imported at the top (`src/jobs-eager`).
- `dist/jobs-lazy-main.js`: the same four jobs, each run loading its area's module through
  `LazyModuleLoader` (`src/jobs-lazy`).

```sh
npm run build -w @leyyo/nest-vs-leyyo-lazy-curve-nest
npm start -w @leyyo/nest-vs-leyyo-lazy-curve-nest                  # eager modules; PORT, 7262 by default
npm run start:lazy -w @leyyo/nest-vs-leyyo-lazy-curve-nest         # LazyModuleLoader
npm run start:jobs -w @leyyo/nest-vs-leyyo-lazy-curve-nest         # @Cron, eager
npm run start:jobs-lazy -w @leyyo/nest-vs-leyyo-lazy-curve-nest    # @Cron with LazyModuleLoader
```

The jobs set `waitForCompletion: true`, so `fireOnTick` waits for a run. Under a parent with an IPC
channel, `src/clock.ts` stops the real timers of the jobs and runs the job a message names with
`fireOnTick`, so `../commands/curve.cjs` drives a compressed clock. The `import()` calls name the
built `.js` files, as in `workspaces/lazy`.
