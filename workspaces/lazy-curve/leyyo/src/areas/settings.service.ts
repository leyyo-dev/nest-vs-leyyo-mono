import { Fqn, Injectable } from '@leyyo/core';
import { parse, stringify } from 'smol-toml';
import { FQN } from '../leyyo/namespace.ts';

/** The shop's settings, read and written as TOML with smol-toml. */
@Fqn(FQN)
@Injectable()
export class SettingsService {
  /** The settings, read from TOML and written back. */
  read(): string {
    const settings = parse('[shop]\nopens = "09:00"\nbikes = 40\n');
    return stringify(settings);
  }
}
