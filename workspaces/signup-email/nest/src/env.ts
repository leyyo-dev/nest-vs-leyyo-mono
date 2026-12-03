/** Where the servers are: PostgreSQL (`SQL_POSTGRES_*`), the SMTP server (`SMTP_*`), the outbox. */
export const ENV = {
  database: {
    host: process.env['SQL_POSTGRES_HOST'] ?? '127.0.0.1',
    port: Number(process.env['SQL_POSTGRES_PORT'] ?? 5432),
    database: process.env['SQL_POSTGRES_DATABASE'] ?? '',
    username: process.env['SQL_POSTGRES_USER'] ?? '',
    password: process.env['SQL_POSTGRES_PASSWORD'] ?? '',
  },
  smtp: {
    host: process.env['SMTP_HOST'] ?? '127.0.0.1',
    port: Number(process.env['SMTP_PORT'] ?? 587),
  },
  from: process.env['SMTP_FROM'] ?? 'Velo <hello@velo.example>',
  outboxSchema: process.env['OUTBOX_SCHEMA'] ?? 'nest_outbox',
  /** `OUTBOX_RELAY=off`: a pod that only adds messages. */
  isRelay: process.env['OUTBOX_RELAY'] !== 'off',
};
