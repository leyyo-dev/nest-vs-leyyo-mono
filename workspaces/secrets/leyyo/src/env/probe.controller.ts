import { execFileSync } from 'node:child_process';
import { config, InjectLogger, NoInput, Output, type ErrorParams, type Logger } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { DoneDto, EnvProbeDto, type Done, type EnvProbe } from './probe.dto.ts';
import { StoreConfig } from './store.config.ts';
import { StoreDownError } from './store-down.error.ts';
import { StoreRefusedError } from './store-refused.error.ts';

/** Prints the `STORE_*` keys of the environment it runs in. */
const CHILD_SCRIPT =
  "process.stdout.write(JSON.stringify(Object.keys(process.env).filter((k) => k.startsWith('STORE_')).sort()))";

/** Routes only the scenarios call: where the two secrets of the store are, and where they go. */
@Controller({ path: '/probe' })
@Public()
export class ProbeController {
  @InjectLogger()
  private accessor _log!: Logger;

  /** The `STORE_*` keys of `process.env` now. */
  @Get('/env')
  @NoInput()
  @Output(EnvProbeDto)
  env(): EnvProbe {
    const keys = Object.keys(process.env)
      .filter((k) => k.startsWith('STORE_'))
      .sort();
    return { keys, lengths: this._lengths() };
  }

  /** The `STORE_*` keys a child process started now inherits. */
  @Get('/child')
  @NoInput()
  @Output(EnvProbeDto)
  child(): EnvProbe {
    const printed = execFileSync(process.execPath, ['-e', CHILD_SCRIPT], { encoding: 'utf8' });
    return { keys: JSON.parse(printed) as string[], lengths: this._lengths() };
  }

  /** A config dump: the section through the logger, the report of the keys, and the section as JSON on stdout. */
  @Post('/dump')
  @NoInput()
  @Output(DoneDto)
  dump(): Done {
    const store = config.get(StoreConfig);
    this._log.info('store config', store);
    this._log.info('config keys', {
      keys: config.report().filter((r) => r.key.startsWith('STORE_')),
    });
    console.log(`store config as JSON: ${JSON.stringify(store)}`);
    return { done: 'dump' };
  }

  /** A 409 whose params hold what the connection was tried with. */
  @Post('/fail-409')
  @NoInput()
  @Output(DoneDto)
  failShown(): Done {
    throw new StoreRefusedError(this._tried());
  }

  /** A 500 with the same params. */
  @Post('/fail-500')
  @NoInput()
  @Output(DoneDto)
  failInternal(): Done {
    throw new StoreDownError(this._tried());
  }

  /** A 500 whose message was written with the password in it. */
  @Post('/fail-text')
  @NoInput()
  @Output(DoneDto)
  failText(): Done {
    const store = config.get(StoreConfig);
    throw new StoreDownError(
      `no answer from postgres://velo:${store.dbPassword}@${store.host}/shop`,
    );
  }

  /** An error nobody catches, thrown after the answer: the process ends with it. */
  @Post('/crash')
  @NoInput()
  @Output(DoneDto)
  crash(): Done {
    const tried = this._tried();
    setImmediate(() => {
      throw new StoreDownError(tried);
    });
    return { done: 'crash' };
  }

  /** What a connection was tried with: the secrets under a known name, another name, in the section and in an address. */
  private _tried(): ErrorParams {
    const store = config.get(StoreConfig);
    return {
      password: store.dbPassword,
      credential: store.apiKey,
      options: store,
      address: `postgres://velo:${store.dbPassword}@${store.host}/shop`,
    };
  }

  private _lengths(): number[] {
    const store = config.get(StoreConfig);
    return [store.dbPassword.length, store.apiKey.length];
  }
}
