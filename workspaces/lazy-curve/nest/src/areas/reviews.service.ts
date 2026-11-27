import { Injectable } from '@nestjs/common';
import { encode } from 'html-entities';

/** Reviews of bikes, escaped for the page with html-entities. */
@Injectable()
export class ReviewsService {
  /** The review as safe HTML. */
  render(text: string): string {
    return `<p>${encode(text)}</p>`;
  }
}
