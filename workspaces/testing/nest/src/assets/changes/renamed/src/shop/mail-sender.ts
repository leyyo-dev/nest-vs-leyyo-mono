import { Injectable } from '@nestjs/common';

/** Sends the e-mails of the shop; the real one would talk to an SMTP server. */
@Injectable()
export class MailSender {
  /** The addresses the real sender delivered to, so a test can see that it ran. */
  readonly delivered: string[] = [];

  /** Sends a mail with a subject to an address. */
  sendMail(to: string, subject: string): Promise<void> {
    this.delivered.push(`${to}: ${subject}`);
    return Promise.resolve();
  }
}
