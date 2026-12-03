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

                                 ░████░██
                                ░██
 ░███████  ░███████ ░████████░████████░██ ░████████
░██    ░██░██    ░██░██    ░██  ░██   ░██░██    ░██
░██       ░██    ░██░██    ░██  ░██   ░██░██    ░██
░██    ░██░██    ░██░██    ░██  ░██   ░██░██   ░███
 ░███████  ░███████ ░██    ░██  ░██   ░██ ░█████░██
                                                ░██
                                          ░███████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 config

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-config

Config, NestJS next to Leyyo: a typed value with a default, a secret added, and what each side checks at the start.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each entry point from its build in a process of its own on a free port with the environment of
the row, and assert what the process answered, what it wrote and how it ended.

```sh
npm test -w @leyyo/nest-vs-leyyo-config
```

It needs no container.

| File                   | What                                                                                            | Scenarios                                |
| ---------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `test/values.test.ts`  | a number, a boolean, a default, an empty value, a unit, a key misspelled in the environment     | nvl-t442 to nvl-t445, nvl-t455, nvl-t459 |
| `test/start.test.ts`   | keys missing and wrong at the start: the exit code, the message, whether it shows a value       | nvl-t446 to nvl-t449, nvl-t456           |
| `test/read.test.ts`    | a key misspelled where it is read, at run time and at compile time; a value read at import time | nvl-t450 to nvl-t452                     |
| `test/sources.test.ts` | a `.env` file next to the environment, the files of Leyyo, `process.env` after the start        | nvl-t453, nvl-t454, nvl-t460             |
| `test/secret.test.ts`  | a secret added with one step forgotten, per side                                                | nvl-t457, nvl-t458                       |

`test/runs.ts` starts the processes; the scenarios with a `.env` file or `config/default.json`
write it into a folder of the system's temporary folder and start the process there. nvl-t461 is
not used.

The results, the messages and what was not measured are in `../README.md`.
