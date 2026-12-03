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
🟩 decorators

🟦 typescript

🟥 x-nest-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-decorators-nest

Decorator utilities: the NestJS application of the topic: NestJS on Express, the decorators of the team on `Reflector.createDecorator`, `DiscoveryService.createDecorator` and `applyDecorators`, one entry point per mistake.

```sh
npm run build -w @leyyo/nest-vs-leyyo-decorators-nest
npm start -w @leyyo/nest-vs-leyyo-decorators-nest   # dist/baseline.main.js; PORT, 7262 by default
node dist/conflict.main.js                          # in this folder: any other entry point
curl http://127.0.0.1:7262/decorators/back-office
```

| Folder (`src/`) | Holds                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| `decorators/`   | `@Audited`, `@Report`, `@Export`, `@Roles`, `@AdminOnly`, and the list of the back-office decorators        |
| `lookup/`       | `DecoratorIndex` on the `DiscoveryService`, the `MetadataScanner` and the `Reflector`, and the three routes |
| `golevelup/`    | the same lookups on `@golevelup/nestjs-discovery`                                                           |
| `checked/`      | once per method and the conflict, written by hand around `@Report` and `@Export`                            |
| `shop/`         | the three services that carry the decorators                                                                |

| Entry points (`src/*.main.ts`)                                           | What                                                                             |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `baseline`, `golevelup`                                                  | the decorators used as meant; the lookups of NestJS and of the community package |
| `outside`                                                                | a plain class with `@Audited`, a plain class with only `@Report` on a method     |
| `on-class`                                                               | 1: `@Report` on a class                                                          |
| `conflict`                                                               | 2: `@Report` and `@Export` on one method                                         |
| `twice`                                                                  | 3: `@Report` twice on one method                                                 |
| `alias-target`                                                           | 4: `@AdminOnly` on a class                                                       |
| `checked`, `conflict.checked`, `conflict.checked.plain`, `twice.checked` | the checks written by hand: used as meant, and mistakes 2 and 3 with them        |

Two mistakes do not compile, so each is a project of its own that the build of this workspace
leaves alone: `src/assets/unbuilt/alias-argument/` (`@AdminOnly(['clerk'])`) and
`src/assets/unbuilt/typed-target/` (`@Report` and `@AdminOnly` typed as method decorators, on a
class). The suite runs `tsc` on them and starts what `tsc` emitted for the first.

`conflict.checked`, `conflict.checked.plain` and `twice.checked` stop on purpose.

The suite of the topic, `../suite`, runs it next to the other framework's application; the
results are in `../README.md`.
