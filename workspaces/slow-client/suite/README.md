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
 ░███████ ░██ ░███████ ░██    ░██    ░██
░██       ░██░██    ░██░██    ░██    ░██
 ░███████ ░██░██    ░██ ░██  ░████  ░██
       ░██░██░██    ░██  ░██░██ ░██░██
 ░███████ ░██ ░███████    ░███   ░███

          ░██░██                      ░██
          ░██                         ░██
 ░███████ ░██░██ ░███████ ░████████░████████
░██    ░██░██░██░██    ░██░██    ░██  ░██
░██       ░██░██░█████████░██    ░██  ░██
░██    ░██░██░██░██       ░██    ░██  ░██
 ░███████ ░██░██ ░███████ ░██    ░██   ░████
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

# @leyyo/nest-vs-leyyo-slow-client

🟩 leyyo
🟩 velo
🟩 nestjs
🟩 comparison
🟩 slow-client

🟦 typescript

🟥 x-bare-app
🟥 x-mr-child

# @leyyo/nest-vs-leyyo-slow-client

A slow client (slowloris), NestJS next to Leyyo: the suite builds both applications, starts each
on a free port of 127.0.0.1 and opens plain sockets to it that are slow on purpose: headers
sent line by line, a body sent byte by byte, an answer that is never read, a connection left
idle. Every connection goes to an application the suite started itself, never to another host.

```sh
npm test -w @leyyo/nest-vs-leyyo-slow-client
```

Test ids nvl-t919 to nvl-t933 (nvl-t934 is not used). The suite asserts only what does not
depend on the clock of a busy machine; the times are measured by
`../commands/measure.cjs`. The results are in `../README.md`.
