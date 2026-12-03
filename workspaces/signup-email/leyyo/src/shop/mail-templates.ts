import { TemplateMustache } from '@leyyo/template-mustache';

/** The Mustache engine of the e-mail bodies: the files of `src/assets/templates`, HTML escaped. */
export const mailTemplates = TemplateMustache.create().attach();
