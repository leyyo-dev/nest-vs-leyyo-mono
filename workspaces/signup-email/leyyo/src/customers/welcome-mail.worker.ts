import { texts } from '@leyyo/common-i18n';
import { callLanguage, Input, languagePolicy, Output } from '@leyyo/core';
import { InjectEmail, type EmailBase } from '@leyyo/email';
import { OnJob, Worker } from '@leyyo/queue';
import { mailTemplates } from '../shop/mail-templates.ts';
import { WelcomeMailInput } from './customer.dto.ts';

/** The texts of the mail: `velo.shop.WelcomeMail` of `src/assets/i18n`. */
const ROOT = 'velo.shop.WelcomeMail';

/** Sends the welcome e-mail of a job: the template in the customer's language, by SMTP. */
@Worker()
export class WelcomeMailWorker {
  @InjectEmail()
  private accessor _email!: EmailBase;

  /**
   * One try of a job; a failure is tried again by the queue. The job runs in the customer's
   * language when the service accepts it, else in the default one; the template and the subject
   * read it from the call.
   */
  @OnJob('customers.send-welcome')
  @Input(WelcomeMailInput)
  @Output('undefined')
  async send(data: WelcomeMailInput): Promise<void> {
    const language = languagePolicy.negotiate(data.language);
    if (language !== undefined) {
      callLanguage.set(language);
    }
    const html = await mailTemplates.render('emails/welcome', { name: data.name });
    await this._email.send({
      to: { address: data.email, name: data.name },
      subject: texts.find(ROOT, 'subject', { params: { name: data.name } }) ?? 'Welcome to Velo',
      html,
    });
  }
}
