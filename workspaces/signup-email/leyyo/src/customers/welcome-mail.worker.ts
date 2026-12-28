import { i18n } from '@leyyo/common-i18n';
import { callLanguage, Input, Output, type HandlerContext } from '@leyyo/core';
import { InjectEmail, type EmailBase } from '@leyyo/email';
import { OnJob, QUEUE_JOB, Worker } from '@leyyo/queue';
import { mailTemplates } from '../shop/mail-templates.ts';
import { WelcomeMailInput } from './customer.dto.ts';
import { FQN } from '../shop/namespace.ts';

/** The texts of the mail: `velo.shop.WelcomeMail` of `src/assets/i18n`. */
const ROOT = FQN.of('WelcomeMail');

/** Sends the welcome e-mail of a job: the template in the customer's language, by SMTP. */
@Worker()
export class WelcomeMailWorker {
  @InjectEmail()
  private accessor _email!: EmailBase;

  /**
   * One try of a job; a failure is tried again by the queue. The job runs in the customer's
   * language when the service accepts it, else in the nearest one, else in the default one
   * (`callLanguage.prefer`); the template and the subject read it from the call. Every try carries
   * one `Message-ID`, made from the outbox event of the job (`event-id`), so a receiver that took
   * an earlier try drops the copy.
   */
  @OnJob('customers.send-welcome')
  @Input(WelcomeMailInput)
  @Output('undefined')
  async send(data: WelcomeMailInput, ctx: HandlerContext): Promise<void> {
    const job = ctx.get(QUEUE_JOB);
    callLanguage.prefer(data.language);
    const html = await mailTemplates.render('emails/welcome', { name: data.name });
    await this._email.send({
      to: { address: data.email, name: data.name },
      subject: i18n.show(ROOT, 'subject', { params: { name: data.name } }),
      html,
      idempotencyKey: job.headers['event-id'] ?? job.id,
    });
  }
}
