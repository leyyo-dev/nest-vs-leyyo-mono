'use strict';
/*
 * What measure.cjs drives: the two projects scaffolded in a temporary folder, the watch command
 * of each row started in its own process group, an edit of ../edits.json saved, the answer waited
 * for, the edit taken back. Nothing here knows a result.
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');

const TOPIC = path.resolve(__dirname, '..');
const EDITS = JSON.parse(fs.readFileSync(path.join(TOPIC, 'edits.json'), 'utf8'));

/** The releases of the two scaffolders; the suite pins the same ones. */
const LEYYO_CREATE_VERSION = '2.0.147';
const NEST_CLI_VERSION = '12.1.0';

const ALL_EDITS = ['body', 'dto', 'route', 'file', 'type-error'];

/**
 * The rows: the watch command of each side as its scaffolder writes it, then the SWC builder the
 * NestJS documentation names, without and with its type check. `leyyo-tsx` is not a scaffold: the
 * same project restarted by Node's own watcher without `leyyo extract`, to show what the generator
 * step costs in the loop; it runs only the edits that need no new generated record.
 *
 * `cycle` is what the command has written when its round for a save is over, `verdict` the line
 * of its type check, `refuses` the edits it does not serve.
 */
const ROWS = [
  {
    id: 'leyyo',
    side: 'leyyo',
    label: 'Leyyo: `npm run dev` (`leyyo extract --watch --run "node --import tsx src/main.ts"`)',
    command: ['npm', ['run', 'dev']],
    cycle: [/"message":"application started"| {2}application started( {2}|$)|the command ended/m],
    refuses: [],
    edits: ALL_EDITS,
  },
  {
    id: 'leyyo-tsx',
    side: 'leyyo',
    label:
      'Leyyo without the generator step: `DEPLOY_ENV=development node --watch --import tsx src/main.ts` (not the scaffold)',
    command: ['node', ['--watch', '--import', 'tsx', 'src/main.ts']],
    // What `leyyo extract --run` sets for the command it runs when nothing states an environment.
    env: { DEPLOY_ENV: 'development' },
    cycle: [/"message":"application started"| {2}application started( {2}|$)|Failed running/m],
    refuses: [],
    edits: ['body', 'dto', 'type-error'],
  },
  {
    id: 'nest',
    side: 'nest',
    label: 'NestJS: `npm run start:dev` (`nest start --watch`, tsc)',
    command: ['npm', ['run', 'start:dev']],
    cycle: [/Found 0 errors[\s\S]*successfully started|Found [1-9]\d* errors?\. Watching/],
    verdict: /Found \d+ errors?\. Watching/,
    refuses: ['type-error'],
    edits: ALL_EDITS,
  },
  {
    id: 'nest-swc',
    side: 'nest',
    label: 'NestJS: `nest start --watch -b swc`',
    command: ['npx', ['nest', 'start', '--watch', '-b', 'swc']],
    cycle: [/successfully started|Syntax Error/],
    refuses: [],
    edits: ALL_EDITS,
  },
  {
    id: 'nest-swc-check',
    side: 'nest',
    label: 'NestJS: `nest start --watch -b swc --type-check`',
    command: ['npx', ['nest', 'start', '--watch', '-b', 'swc', '--type-check']],
    cycle: [/successfully started|Syntax Error/, /TSC {2}Found/],
    verdict: /TSC {2}Found/,
    refuses: [],
    edits: ALL_EDITS,
  },
];

const KEPT_VARIABLES = ['PATH', 'HOME', 'USER', 'SHELL', 'LANG', 'TMPDIR', 'TERM'];

/** The environment of a developer's terminal: nothing of the caller reaches the commands. */
const terminalEnv = (extra = {}) => ({
  ...Object.fromEntries(
    KEPT_VARIABLES.filter((name) => process.env[name] !== undefined).map((name) => [
      name,
      process.env[name],
    ]),
  ),
  ...extra,
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const plain = (text) => text.replaceAll(/\u001B\[[0-9;]*[A-Za-z]/g, '');

/** Runs a command to its end; never throws on a failed exit. */
const run = (cwd, command, args, extra = {}) =>
  new Promise((resolve, reject) => {
    const startedAt = performance.now();
    const child = spawn(command, args, {
      cwd,
      env: terminalEnv(extra),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk.toString('utf8')));
    child.stderr.on('data', (chunk) => (output += chunk.toString('utf8')));
    child.on('error', reject);
    child.on('close', (code) =>
      resolve({
        command: [command, ...args].join(' '),
        code: code ?? -1,
        output: plain(output),
        ms: performance.now() - startedAt,
      }),
    );
  });

const must = async (cwd, command, args) => {
  const ran = await run(cwd, command, args);
  if (ran.code !== 0) {
    throw new Error(`${ran.command} ended with ${ran.code}:\n${ran.output.slice(-3000)}`);
  }
  return ran;
};

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

/** Replaces `{{n}}` of a line with the number of the save. */
const fill = (lines, n) => lines.map((line) => line.replaceAll('{{n}}', String(n))).join('\n');

/**
 * Saves the changes of an edit, all files one after the other as an editor's "save all" does, and
 * returns what takes them back: the files as they were, a created file deleted.
 */
const save = (project, changes, n) => {
  const before = new Map();
  for (const change of changes) {
    const file = path.join(project, change.file);
    if (!before.has(file)) {
      before.set(file, fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined);
    }
  }
  for (const change of changes) {
    const file = path.join(project, change.file);
    if (change.create !== undefined) {
      fs.writeFileSync(file, `${fill(change.create, n)}\n`);
      continue;
    }
    const text = fs.readFileSync(file, 'utf8');
    const from = fill(change.from, n);
    if (!text.includes(from)) {
      throw new Error(`${change.file} no longer holds:\n${from}`);
    }
    fs.writeFileSync(file, text.replace(from, fill(change.to, n)));
  }
  return () => {
    for (const [file, text] of before) {
      if (text === undefined) {
        fs.rmSync(file, { force: true });
      } else {
        fs.writeFileSync(file, text);
      }
    }
  };
};

/** The probe of an edit for one save. */
const probeOf = (probe, n) => ({
  path: probe.path,
  includes: probe.includes.replaceAll('{{n}}', String(n)),
});

/** A watch command that keeps running, in a process group of its own. */
class Running {
  constructor(child, url) {
    this._child = child;
    this._output = '';
    this.url = url;
    this.code = undefined;
    const collect = (chunk) => (this._output += chunk.toString('utf8'));
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('close', (code) => (this.code = code ?? -1));
  }

  get output() {
    return plain(this._output);
  }

  /**
   * Sends a GET; status 0 when nothing answers on the port. On `node:http`, not `fetch`: undici of
   * Node.js 24.22 throws `setTypeOfService EINVAL` outside the promise when the app closes the
   * socket while it restarts, which ended the run of 2026-12-27 after 2 h 23 min.
   */
  get(route) {
    return new Promise((resolve) => {
      const request = http.get(
        `${this.url}${route}`,
        { headers: { Connection: 'close' }, agent: false },
        (response) => {
          let body = '';
          response.setEncoding('utf8');
          response.on('data', (chunk) => (body += chunk));
          response.on('end', () => resolve({ status: response.statusCode ?? 0, body }));
          response.on('error', () => resolve({ status: 0, body: '' }));
        },
      );
      request.on('error', () => resolve({ status: 0, body: '' }));
    });
  }

  /**
   * Asks every 20 ms until the answer is a 200 with the text of the probe, or the time is up.
   * `ms` is from the call to the start of the request that got the answer's end.
   */
  async until(probe, timeoutMs) {
    const startedAt = performance.now();
    let reply = await this.get(probe.path);
    while (
      !(reply.status === 200 && reply.body.includes(probe.includes)) &&
      performance.now() - startedAt < timeoutMs &&
      this.code === undefined
    ) {
      await sleep(20);
      reply = await this.get(probe.path);
    }
    return {
      isDone: reply.status === 200 && reply.body.includes(probe.includes),
      ms: performance.now() - startedAt,
      reply,
    };
  }

  /** Waits until the output from `from` on matches; whether it did in time. */
  async outputMatching(pattern, timeoutMs, from = 0) {
    const deadline = Date.now() + timeoutMs;
    while (!pattern.test(this.output.slice(from)) && Date.now() < deadline) {
      await sleep(25);
    }
    return pattern.test(this.output.slice(from));
  }

  /** Waits until the command wrote nothing for `quietMs`. */
  async quiet(quietMs, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    let length = this._output.length;
    let since = Date.now();
    while (Date.now() - since < quietMs && Date.now() < deadline) {
      await sleep(50);
      if (this._output.length !== length) {
        length = this._output.length;
        since = Date.now();
      }
    }
  }

  async ended(timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (this.code === undefined && Date.now() < deadline) {
      await sleep(50);
    }
    return this.code;
  }

  /** Stops the command and its children: only its own process group. */
  async stop() {
    const pid = this._child.pid;
    if (pid === undefined || this.code !== undefined) {
      return;
    }
    for (const signal of ['SIGTERM', 'SIGKILL']) {
      try {
        process.kill(-pid, signal);
      } catch {
        return;
      }
      if ((await this.ended(5000)) !== undefined) {
        return;
      }
    }
  }
}

/** Starts the watch command of a row with `PORT` set to a free port. */
const start = async (project, row) => {
  const port = await freePort();
  const [command, args] = row.command;
  const child = spawn(command, args, {
    cwd: project,
    env: terminalEnv({ PORT: String(port), ...row.env }),
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  return new Running(child, `http://127.0.0.1:${port}`);
};

/**
 * Scaffolds the project of a side in `work`, gives it the resource of its generator and the state
 * every edit starts from; the NestJS project also gets the two packages of the SWC builder.
 */
const scaffold = async (side, work) => {
  fs.mkdirSync(work, { recursive: true });
  const project = path.join(work, 'velo-shop');
  if (side === 'leyyo') {
    await must(work, 'npm', ['create', '--yes', `@leyyo@${LEYYO_CREATE_VERSION}`, 'velo-shop']);
    await must(project, 'npm', ['install']);
    await must(project, 'npx', ['leyyo', 'generate', 'resource', 'Bike', '--no-remote']);
  } else {
    await must(work, 'npx', [
      '--yes',
      `@nestjs/cli@${NEST_CLI_VERSION}`,
      'new',
      'velo-shop',
      '--package-manager',
      'npm',
    ]);
    await must(project, 'npx', [
      'nest',
      'generate',
      'resource',
      'bikes',
      '--type',
      'rest',
      '--crud',
    ]);
    await must(project, 'npm', ['install', '--save-dev', '@swc/cli', '@swc/core']);
  }
  save(project, EDITS[side].setup, 0);
  return project;
};

/** The versions of some packages installed in a project. */
const versionsOf = (project, names) =>
  Object.fromEntries(
    names.flatMap((name) => {
      const file = path.join(project, 'node_modules', name, 'package.json');
      return fs.existsSync(file) ? [[name, JSON.parse(fs.readFileSync(file, 'utf8')).version]] : [];
    }),
  );

module.exports = {
  EDITS,
  LEYYO_CREATE_VERSION,
  NEST_CLI_VERSION,
  ROWS,
  probeOf,
  run,
  save,
  scaffold,
  sleep,
  start,
  versionsOf,
};
