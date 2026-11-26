import { Injectable } from '@nestjs/common';

/** Sends the e-mails of the shop. */
export interface Mailer {
  /** Sends a text to an address. */
  send(to: string, text: string): Promise<void>;
}

/** The mailer of the shop; the A1 modules provide it. */
@Injectable()
export class SmtpMailer implements Mailer {
  /** The mails it was asked to send; the sample sends none. */
  readonly sent: { to: string; text: string }[] = [];

  send(to: string, text: string): Promise<void> {
    this.sent.push({ to, text });
    return Promise.resolve();
  }
}
