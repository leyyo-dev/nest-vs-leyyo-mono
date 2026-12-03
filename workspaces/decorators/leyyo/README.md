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

       ░██                                                ░██
       ░██                                                ░██
 ░████████ ░███████  ░███████  ░███████ ░██░████░██████░████████░███████ ░██░████░███████
░██    ░██░██    ░██░██    ░██░██    ░██░███         ░██  ░██  ░██    ░██░███   ░██
░██    ░██░█████████░██       ░██    ░██░██     ░███████  ░██  ░██    ░██░██     ░███████
░██   ░███░██       ░██    ░██░██    ░██░██    ░██   ░██  ░██  ░██    ░██░██           ░██
 ░█████░██ ░███████  ░███████  ░███████ ░██     ░█████░██  ░████░███████ ░██     ░███████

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
🟩 decorators

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-decorators-leyyo

Decorator utilities: the Leyyo application of the topic: Leyyo on the `node:http` server, the decorators of the team on the registry of `@leyyo/core`, one entry point per mistake.

```sh
npm run build -w @leyyo/nest-vs-leyyo-decorators-leyyo
npm start -w @leyyo/nest-vs-leyyo-decorators-leyyo   # dist/baseline.main.js; PRJ_PORT, 7261 by default
node dist/conflict.main.js                           # in this folder: any other entry point
curl http://127.0.0.1:7261/decorators/back-office
```

| Folder (`src/`) | Holds                                                                                                |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| `decorators/`   | `@Audited`, `@Report` and `@Export` (the back-office category, the conflict), `@Roles`, `@AdminOnly` |
| `lookup/`       | `DecoratorIndex`, which reads the registry in an `@OnReady` hook, and the three routes               |
| `shop/`         | the three services that carry the decorators, the config and the HTTP server                         |

| Entry points (`src/*.main.ts`) | What                                                                                    |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| `baseline`                     | the decorators used as meant                                                            |
| `outside`                      | a plain class with `@Audited`, a plain class with only `@Report` on a method            |
| `on-class`                     | 1: `@Report` on a class                                                                 |
| `conflict`, `conflict.plain`   | 2: `@Report` and `@Export` on one method, of a service and of a class with no decorator |
| `twice`                        | 3: `@Report` twice on one method                                                        |
| `alias-target`                 | 4: `@AdminOnly` on a class                                                              |

Two mistakes do not compile, so each is a project of its own that the build of this workspace
leaves alone: `src/assets/unbuilt/alias-argument/` (`@AdminOnly('clerk')`) and
`src/assets/unbuilt/typed-target/` (`@Report` typed as a method decorator, on a class). The suite
runs `tsc` on them and starts what `tsc` emitted for the first.

`on-class`, `conflict`, `conflict.plain`, `twice` and `alias-target` stop on purpose.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
