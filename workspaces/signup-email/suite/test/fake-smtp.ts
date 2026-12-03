// A fake SMTP server of the suite, on `node:net`: a process of its own (this file run by Node.js)
// that keeps the messages it took and can be told how to answer the next ones. The suite talks to
// it over a small HTTP port. It speaks only what nodemailer needs: EHLO, MAIL FROM, RCPT TO, DATA,
// RSET, NOOP and QUIT, without TLS and without AUTH. No mail leaves the machine.
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer as createHttpServer } from 'node:http';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';

/**
 * How the server answers a message: `temporary` refuses it after DATA with 451, `refuse` refuses
 * the recipient with 550, `drop` takes the message and closes the connection without an answer,
 * `hang` takes the message text and never answers.
 */
export type FakeSmtpMode = 'temporary' | 'refuse' | 'drop' | 'hang';

/** A message the server took: the envelope and the text as it came. */
export interface FakeSmtpMessage {
  readonly from: string;
  readonly to: readonly string[];
  readonly raw: string;
}

/** What the server saw so far. */
export interface FakeSmtpState {
  /** The messages it answered 250 for, and those of `drop`. */
  readonly messages: readonly FakeSmtpMessage[];
  /** The tries: every MAIL FROM it was sent. */
  readonly attempts: number;
}

/** A message as a reader sees it: the decoded subject and bodies. */
export interface ReadMail {
  readonly to: readonly string[];
  readonly subject: string;
  readonly messageId: string;
  readonly html: string;
  /** The plain-text part; `undefined` when the message has none. */
  readonly text: string | undefined;
}

const FILE = fileURLToPath(import.meta.url);

const bytesOfQuoted = (text: string): Buffer =>
  Buffer.from(
    text
      .replace(/=\r\n/g, '')
      .replace(/=([0-9A-F]{2})/gi, (_, hex: string) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      ),
    'latin1',
  );

/** The headers of a part, unfolded, and its body. */
const partOf = (raw: string): { header: (name: string) => string; body: string } => {
  const split = raw.indexOf('\r\n\r\n');
  const head = raw.slice(0, split).replace(/\r\n[ \t]+/g, ' ');
  return {
    header: (name) => new RegExp(`^${name}: (.*)$`, 'im').exec(head)?.[1]?.trim() ?? '',
    body: raw.slice(split + 4),
  };
};

/** The text of a part, by its `Content-Transfer-Encoding`. */
const textOf = (part: { header: (name: string) => string; body: string }): string => {
  const encoding = part.header('Content-Transfer-Encoding').toLowerCase();
  const bytes =
    encoding === 'base64'
      ? Buffer.from(part.body, 'base64')
      : encoding === 'quoted-printable'
        ? bytesOfQuoted(part.body)
        : Buffer.from(part.body, 'utf8');
  return bytes.toString('utf8').trim();
};

/** Reads a message as a mail reader would: the subject (RFC 2047), the HTML and the text part. */
export const readMail = (message: FakeSmtpMessage): ReadMail => {
  const whole = partOf(message.raw);
  const subject = whole
    .header('Subject')
    .replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_, charset: string, kind: string, text: string) =>
      new TextDecoder(charset).decode(
        kind.toUpperCase() === 'B'
          ? Buffer.from(text, 'base64')
          : bytesOfQuoted(text.replaceAll('_', ' ')),
      ),
    );
  const boundary = /boundary="?([^";]+)"?/i.exec(whole.header('Content-Type'))?.[1];
  const parts =
    boundary === undefined
      ? [whole]
      : whole.body
          .split(`--${boundary}`)
          .slice(1, -1)
          .map((p) => partOf(p.replace(/^\r\n/, '')));
  const find = (type: string): string | undefined => {
    const part = parts.find((p) => p.header('Content-Type').startsWith(type));
    return part === undefined ? undefined : textOf(part);
  };
  return {
    to: message.to,
    subject,
    messageId: whole.header('Message-ID'),
    html: find('text/html') ?? '',
    text: find('text/plain'),
  };
};

/** The fake SMTP server as the suite holds it: its port for the applications, and its state. */
export class FakeSmtp {
  private readonly _child: ChildProcess;
  private readonly _control: string;
  /** The SMTP port the applications send to (`EMAIL_SMTP_PORT`, `SMTP_PORT`). */
  readonly port: number;

  private constructor(child: ChildProcess, port: number, control: number) {
    this._child = child;
    this.port = port;
    this._control = `http://127.0.0.1:${String(control)}`;
  }

  /** Starts the server process and waits for its two ports. */
  static start(): Promise<FakeSmtp> {
    const child = spawn(process.execPath, [FILE], { stdio: ['ignore', 'pipe', 'inherit'] });
    return new Promise((resolve, reject) => {
      child.once('error', reject);
      child.stdout.once('data', (chunk: Buffer) => {
        const ports = JSON.parse(chunk.toString('utf8')) as { smtp: number; control: number };
        resolve(new FakeSmtp(child, ports.smtp, ports.control));
      });
    });
  }

  /** The messages and the tries so far. */
  async state(): Promise<FakeSmtpState> {
    return (await (await fetch(`${this._control}/state`)).json()) as FakeSmtpState;
  }

  /** The next `times` messages are answered in the mode (`-1`: every one from now on). */
  async plan(mode: FakeSmtpMode, times: number): Promise<void> {
    await fetch(`${this._control}/plan?mode=${mode}&times=${String(times)}`, { method: 'POST' });
  }

  /** Forgets the messages, the tries and the plan. */
  async reset(): Promise<void> {
    await fetch(`${this._control}/reset`, { method: 'POST' });
  }

  /** Stops the process. */
  stop(): void {
    this._child.kill('SIGKILL');
  }
}

/** The server process itself. */
const serve = (): void => {
  let messages: FakeSmtpMessage[] = [];
  let attempts = 0;
  let plan: { mode: FakeSmtpMode; times: number } | undefined;

  const takePlan = (): FakeSmtpMode | undefined => {
    if (plan === undefined || plan.times === 0) {
      return undefined;
    }
    if (plan.times > 0) {
      plan.times--;
    }
    return plan.mode;
  };

  const onConnection = (socket: Socket): void => {
    let buffer = '';
    let isData = false;
    let from = '';
    let to: string[] = [];
    let mode: FakeSmtpMode | undefined;
    const reply = (line: string): void => {
      socket.write(`${line}\r\n`);
    };
    const onLine = (line: string): void => {
      const command = line.slice(0, 4).toUpperCase();
      if (command === 'EHLO' || command === 'HELO') {
        reply('250-fake.velo.example\r\n250 8BITMIME');
      } else if (command === 'MAIL') {
        attempts++;
        mode = takePlan();
        from = /<([^>]*)>/.exec(line)?.[1] ?? '';
        to = [];
        reply('250 OK');
      } else if (command === 'RCPT') {
        if (mode === 'refuse') {
          reply('550 5.1.1 No such user here');
        } else {
          to.push(/<([^>]*)>/.exec(line)?.[1] ?? '');
          reply('250 OK');
        }
      } else if (command === 'DATA') {
        isData = true;
        reply('354 End data with <CR><LF>.<CR><LF>');
      } else if (command === 'QUIT') {
        reply('221 Bye');
        socket.end();
      } else {
        reply('250 OK');
      }
    };
    const onMessage = (raw: string): void => {
      if (mode === 'hang') {
        return;
      }
      if (mode === 'temporary') {
        reply('451 4.3.0 Try again later');
        return;
      }
      messages.push({ from, to, raw: raw.replace(/^\.\./gm, '.') });
      if (mode === 'drop') {
        socket.destroy();
        return;
      }
      reply('250 OK: queued');
    };
    socket.on('error', () => undefined);
    socket.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      for (;;) {
        if (isData) {
          const end = buffer.indexOf('\r\n.\r\n');
          if (end === -1) {
            return;
          }
          const raw = buffer.slice(0, end);
          buffer = buffer.slice(end + 5);
          isData = false;
          onMessage(raw);
        } else {
          const end = buffer.indexOf('\r\n');
          if (end === -1) {
            return;
          }
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          onLine(line);
        }
      }
    });
    reply('220 fake.velo.example ESMTP');
  };

  const smtp = createServer(onConnection);
  const control = createHttpServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    if (url.pathname === '/plan') {
      plan = {
        mode: url.searchParams.get('mode') as FakeSmtpMode,
        times: Number(url.searchParams.get('times')),
      };
    } else if (url.pathname === '/reset') {
      messages = [];
      attempts = 0;
      plan = undefined;
    }
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ messages, attempts }));
  });
  smtp.listen(0, '127.0.0.1', () => {
    control.listen(0, '127.0.0.1', () => {
      const ports = {
        smtp: (smtp.address() as AddressInfo).port,
        control: (control.address() as AddressInfo).port,
      };
      process.stdout.write(`${JSON.stringify(ports)}\n`);
    });
  });
};

if (process.argv[1] === FILE) {
  serve();
}
