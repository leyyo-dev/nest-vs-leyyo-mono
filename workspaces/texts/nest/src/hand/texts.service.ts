import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';

/** The languages the shop has a text file for; the first is the default. */
export const LANGUAGES = ['en', 'tr'];

type TextFile = Readonly<Record<string, string>>;

/** The values a text is filled with. */
export type TextArgs = Readonly<Record<string, string | number | undefined>>;

const read = (language: string): TextFile =>
  JSON.parse(
    readFileSync(join(import.meta.dirname, `../assets/texts/${language}.json`), 'utf8'),
  ) as TextFile;

/** The texts of the shop: one flat JSON file per language, read once. */
@Injectable()
export class TextsService {
  private readonly texts = new Map(LANGUAGES.map((l) => [l, read(l)]));

  /** The text of a key in a language, else in English, else the key; `{name}` filled from `args`. */
  t(language: string, key: string, args: TextArgs = {}): string {
    const text = this.texts.get(language)?.[key] ?? this.texts.get('en')?.[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (_, name: string) => String(args[name] ?? ''));
  }
}
