import { Fqn, Injectable } from '@leyyo/core';
import { encode } from 'html-entities';
import { FQN } from '../leyyo/namespace.ts';

/** Reviews of bikes, escaped for the page with html-entities. */
@Fqn(FQN)
@Injectable()
export class ReviewsService {
  /** The review as safe HTML. */
  render(text: string): string {
    return `<p>${encode(text)}</p>`;
  }
}
