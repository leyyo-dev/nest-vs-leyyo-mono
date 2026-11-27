import { Injectable } from '@nestjs/common';
import { parse, stringify } from 'smol-toml';

/** The shop's settings, read and written as TOML with smol-toml. */
@Injectable()
export class SettingsService {
  /** The settings, read from TOML and written back. */
  read(): string {
    const settings = parse('[shop]\nopens = "09:00"\nbikes = 40\n');
    return stringify(settings);
  }
}
