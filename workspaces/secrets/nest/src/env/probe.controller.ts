import { execFileSync } from 'node:child_process';
import { ConflictException, Controller, Get, Inject, Logger, Post } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { storeConfig } from './store.config.ts';
import { StoreDownError } from './store-down.error.ts';

/** Prints the `STORE_*` keys of the environment it runs in. */
const CHILD_SCRIPT =
  "process.stdout.write(JSON.stringify(Object.keys(process.env).filter((k) => k.startsWith('STORE_')).sort()))";

/** What a probe of the environment found. */
interface EnvProbe {
  keys: string[];
  lengths: number[];
}

/** Routes only the scenarios call: where the two secrets of the store are, and where they go. */
@Controller('probe')
export class ProbeController {
  private readonly logger = new Logger(ProbeController.name);

  constructor(@Inject(storeConfig.KEY) private readonly store: ConfigType<typeof storeConfig>) {}

  /** The `STORE_*` keys of `process.env` now. */
  @Get('env')
  env(): EnvProbe {
    const keys = Object.keys(process.env)
      .filter((k) => k.startsWith('STORE_'))
      .sort();
    return { keys, lengths: this.lengths() };
  }

  /** The `STORE_*` keys a child process started now inherits. */
  @Get('child')
  child(): EnvProbe {
    const printed = execFileSync(process.execPath, ['-e', CHILD_SCRIPT], { encoding: 'utf8' });
    return { keys: JSON.parse(printed) as string[], lengths: this.lengths() };
  }

  /** A config dump: the namespace through the logger, and as JSON on stdout. */
  @Post('dump')
  dump(): { done: string } {
    this.logger.log({ msg: 'store config', ...this.store });
    console.log(`store config as JSON: ${JSON.stringify(this.store)}`);
    return { done: 'dump' };
  }

  /** A 409 whose body holds what the connection was tried with. */
  @Post('fail-409')
  failShown(): { done: string } {
    throw new ConflictException({ message: 'The store refused the connection', ...this.tried() });
  }

  /** A 500 with the same params. */
  @Post('fail-500')
  failInternal(): { done: string } {
    throw new StoreDownError('The store is down', this.tried());
  }

  /** A 500 whose message was written with the password in it. */
  @Post('fail-text')
  failText(): { done: string } {
    throw new StoreDownError(
      `no answer from postgres://velo:${this.store.dbPassword}@${this.store.host}/shop`,
    );
  }

  /** An error nobody catches, thrown after the answer: the process ends with it. */
  @Post('crash')
  crash(): { done: string } {
    const tried = this.tried();
    setImmediate(() => {
      throw new StoreDownError('The store is down', tried);
    });
    return { done: 'crash' };
  }

  /** What a connection was tried with: the secrets under a known name, another name, in the namespace and in an address. */
  private tried(): Record<string, unknown> {
    return {
      password: this.store.dbPassword,
      credential: this.store.apiKey,
      options: this.store,
      address: `postgres://velo:${this.store.dbPassword}@${this.store.host}/shop`,
    };
  }

  private lengths(): number[] {
    return [this.store.dbPassword.length, this.store.apiKey.length];
  }
}
