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

       ░██                    ░██░██                     ░██
       ░██                    ░██                        ░██
 ░████████░██    ░██░████████ ░██░██ ░███████  ░██████░████████░███████
░██    ░██░██    ░██░██    ░██░██░██░██    ░██      ░██  ░██  ░██    ░██
░██    ░██░██    ░██░██    ░██░██░██░██        ░███████  ░██  ░█████████
░██   ░███░██   ░███░███   ░██░██░██░██    ░██░██   ░██  ░██  ░██
 ░█████░██ ░█████░██░██░█████ ░██░██ ░███████  ░█████░██  ░████░███████
                    ░██
                    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 duplicate

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-duplicate

Two framework copies, NestJS next to Leyyo: A3: a package of another team with its own copy of
the framework. The shop reads its stock through `stock-nest` (on `@nestjs/common`) and
`stock-leyyo` (on `@leyyo/core`), packages of this topic that stand for a package of another
team; the package throws the 404 of a model the shop has not.

npm installs a second copy under a package when its range of the framework does not meet the
application's (`node_modules/<package>/node_modules/@nestjs/common`). The scenario makes that
state by copying the installed framework under each stock package, starts the applications again
and removes the copies after it; the versions are the same, the instances are two.

```sh
npm test -w @leyyo/nest-vs-leyyo-duplicate
```

It needs no container.

| Case                                      | Leyyo                                                                                         | NestJS                                                                                                                                                                                                                                                                       |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| one copy (nvl-t1006)                      | 200 for a model in stock, 404 for one the shop has not                                        | the same                                                                                                                                                                                                                                                                     |
| the package with its own copy (nvl-t1007) | **does not start**: `leyyo.core.package.duplicate`, the message names the folder of each copy | **starts without a word** and serves the stock (the providers of the other copy are injected), but the 404 of the package is no `HttpException` of the application: **500** `Internal server error`, one `ERROR [ExceptionsHandler]` line that shows `status: 404` inside it |

- **Where NestJS is equal.** With one copy both answer the same, and the injection works across
  the two copies on NestJS too: its metadata keys are strings.
- **What breaks silently on NestJS.** A second `@nestjs/common` changes nothing at the start; it
  shows when an error of the other copy reaches the exception filter, which asks `instanceof
HttpException` of its own copy: every error the package throws on purpose becomes a 500.
  Other `instanceof` checks of the framework fail the same way (not asserted).
- **Where Leyyo is ahead.** The second copy is refused where it is imported, before a port
  opens, with the folders that hold the copies, and the fix is an npm question (`npm ls
@leyyo/core`, `overrides`).
- Leyyo's way is the stricter one: an application with a second copy does not run at all, also
  when the two copies would have worked together.

Tested on `@leyyo/core` 2.0.236, `@leyyo/server` 2.0.112; NestJS 12.6.3.

Not measured: two different versions of the framework, a second `@nestjs/core` (the
"can't resolve dependencies" of the complaint), a bundled copy.
