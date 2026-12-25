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

░██                                 ░██
                                    ░██
░██░████████ ░████████ ░██    ░██░████████
░██░██    ░██░██    ░██░██    ░██   ░██
░██░██    ░██░██    ░██░██    ░██   ░██
░██░██    ░██░███   ░██░██   ░███   ░██
░██░██    ░██░██░█████  ░█████░██    ░████
             ░██
             ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 input

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-input

Hostile input, NestJS next to Leyyo: mass assignment with per-caller write rights, and bodies made to exhaust a server.

The scenarios of the topic: they build `../leyyo` and `../nest` (and the shared workspace), start
each entry point from its build in a process of its own on a free port, and assert what it
answered, what it wrote and whether it went on answering.

```sh
npm test -w @leyyo/nest-vs-leyyo-input
NVL_INPUT_RESULTS=1 npm test -w @leyyo/nest-vs-leyyo-input   # also writes ../results/input-{date}.json
```

Who is sooner, beyond the spread, is asserted only with `NVL_INPUT_RESULTS` set: that run is the
measurement, made alone by the protocol, and its results file is where the figures come from. A
plain `npm test` asserts the answers, the bytes and the messages, and writes a warning for a lead
that came out different, since it may share the machine with other suites (nvl-t219 came out
equal once at a load of 30).

It needs no container. The hostile bodies are made in `test/hostile.ts` when a scenario runs; none
is kept in a file.

| File                  | Part                                                      | Scenarios            |
| --------------------- | --------------------------------------------------------- | -------------------- |
| `test/assign.test.ts` | A: a customer writes `role`; `creditCents` is added later | nvl-t206 to nvl-t215 |
| `test/dos.test.ts`    | B: the body limits, an array, two nestings, 100,000 keys  | nvl-t216 to nvl-t221 |
| `test/hostile.ts`     | the bodies, the timed client, a fresh process per sample  | –                    |

The scenarios of part B take about two minutes: every cell is five fresh processes, one at a time.

The results, the messages and what was not measured are in `../README.md`.
