import { texts } from '@leyyo/common-i18n';
import { callLanguage, Input, Output } from '@leyyo/core';
import { InjectEmail, type EmailBase } from '@leyyo/email';
import { OnJob, Worker } from '@leyyo/queue';
import { mailTemplates } from '../shop/mail-templates.ts';
import { WelcomeMailInput } from './customer.dto.ts';

/**
 * The worker with the wrong call: it sets the stored language with `callLanguage.set`, which
 * throws for a tag the service does not accept, instead of `callLanguage.prefer`.
 */
@Worker()
export class SetLanguageMailWorker {
  @InjectEmail()
  private accessor _email!: EmailBase;

  /** One try of a job. */
  @OnJob('customers.send-welcome')
  @Input(WelcomeMailInput)
  @Output('undefined')
  async send(data: WelcomeMailInput): Promise<void> {
    callLanguage.set(data.language);
    const html = await mailTemplates.render('emails/welcome', { name: data.name });
    await this._email.send({
      to: { address: data.email, name: data.name },
      subject:
        texts.find('velo.shop.WelcomeMail', 'subject', { params: { name: data.name } }) ??
        'Welcome to Velo',
      html,
    });
  }
}
