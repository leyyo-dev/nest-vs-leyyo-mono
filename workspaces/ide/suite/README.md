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

░██                                               ░██       ░██
░██                                                         ░██
░██ ░███████ ░██    ░██░██    ░██ ░███████        ░██ ░████████ ░███████
░██░██    ░██░██    ░██░██    ░██░██    ░██░██████░██░██    ░██░██    ░██
░██░█████████░██    ░██░██    ░██░██    ░██       ░██░██    ░██░█████████
░██░██       ░██   ░███░██   ░███░██    ░██       ░██░██   ░███░██
░██ ░███████  ░█████░██ ░█████░██ ░███████        ░██ ░█████░██ ░███████
                    ░██       ░██
              ░███████  ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 ide

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-ide

The IDE experience, NestJS next to Leyyo: what the TypeScript language service finds, renames, completes and reports in the two applications.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
a `tsserver` of the repository's TypeScript on each application and ask it what an editor asks:
definition, implementation, references, rename, completion, diagnostics. A rename is written to a
copy of the application (`../.run-*`, removed afterwards), built with the application's compiler
settings and started from its own `dist/`.

```sh
npm test -w @leyyo/nest-vs-leyyo-ide
```

It needs no container.

| File                       | What                                            | Scenarios            |
| -------------------------- | ----------------------------------------------- | -------------------- |
| `test/navigation.test.ts`  | go to definition, go to implementation, symbols | nvl-t522 to nvl-t525 |
| `test/references.test.ts`  | find all references                             | nvl-t526 to nvl-t528 |
| `test/rename.test.ts`      | rename symbol, and the application after it     | nvl-t529 to nvl-t535 |
| `test/completion.test.ts`  | completion in decorators; the plugin of Leyyo   | nvl-t536 to nvl-t538 |
| `test/diagnostics.test.ts` | what is underlined before a build               | nvl-t539, nvl-t540   |
| `test/code.test.ts`        | the code counts                                 | nvl-t541             |

`test/ts-server.ts` speaks the protocol of tsserver over its standard input and output;
`test/copies.ts` makes, changes, builds and removes the copies.

The results, the messages and what was not measured are in `../README.md`.
