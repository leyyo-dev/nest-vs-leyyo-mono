import { Fqn, Injectable } from '@leyyo/core';
import nodemailer from 'nodemailer';
import { FQN } from '../leyyo/namespace.ts';

/** Mails to riders, with Nodemailer; its JSON transport keeps the mail in the process. */
@Fqn(FQN)
@Injectable()
export class NotificationsService {
  private readonly _transport = nodemailer.createTransport({ jsonTransport: true });

  /** Reminds `to` that a bike is due back tomorrow. */
  async remind(to: string): Promise<string> {
    const info = await this._transport.sendMail({
      from: 'desk@velo.example',
      to,
      subject: 'Your bike is due back tomorrow',
      text: 'Please bring it to the shop you rented it from.',
    });
    return `reminder ${info.messageId} queued`;
  }
}
