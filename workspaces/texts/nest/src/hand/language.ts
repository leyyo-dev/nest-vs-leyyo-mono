import { LANGUAGES } from './texts.service.ts';

/** What the filter and the services need of the Express request. */
export interface LanguageRequest {
  acceptsLanguages(...languages: string[]): string | false;
}

/** The language of a request: the best of `Accept-Language` the shop has, else English. */
export const languageOf = (request: LanguageRequest): string =>
  request.acceptsLanguages(...LANGUAGES) || 'en';
