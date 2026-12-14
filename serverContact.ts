import crypto from 'crypto';
import type { Express, Request, RequestHandler, Response } from 'express';

export type ContactMessageStatus = 'new' | 'read' | 'replied' | 'archived';

export interface ContactMessageRecord {
  id: string;
  referenceCode: string;
  name: string;
  email: string;
  topic: string;
  otherTopic?: string;
  message: string;
  status: ContactMessageStatus;
  adminNote: string;
  emailDispatched: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ContactStoreData {
  messages: ContactMessageRecord[];
}

export interface RegisterContactDeps {
  app: Express;
  contactFile: string;
  readCloudBackedJson: <T>(
    filePath: string,
    fallback: T,
    options?: { bypassCache?: boolean }
  ) => Promise<T>;
  writeJsonAtomic: (filePath: string, data: unknown) => Promise<boolean | void>;
  withFileLock?: <T>(filePath: string, fn: () => Promise<T>) => Promise<T>;
  requireAdminRole: RequestHandler;
  checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) => boolean;
  detectSpamKeyword: (text: string) => string | null;
  sanitizeText: (raw: unknown, maxLen: number) => string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_STATUSES: ContactMessageStatus[] = ['new', 'read', 'replied', 'archived'];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function registerContactRoutes({
  app,
  contactFile,
  readCloudBackedJson,
  writeJsonAtomic,
  withFileLock,
  requireAdminRole,
  checkRateLimit,
  detectSpamKeyword,
  sanitizeText,
}: RegisterContactDeps) {
  const runWithLock = <T>(fn: () => Promise<T>): Promise<T> =>
    withFileLock ? withFileLock(contactFile, fn) : fn();

  const readStore = async (bypassCache = false): Promise<ContactStoreData> => {
    const raw = await readCloudBackedJson<Partial<ContactStoreData>>(
      contactFile,
      { messages: [] },
      bypassCache ? { bypassCache: true } : undefined
    );
    const messages = Array.isArray(raw?.messages)
      ? raw.messages.filter(
          (m): m is ContactMessageRecord =>
            Boolean(m) && typeof m === 'object' && typeof m.id === 'string' && typeof m.message === 'string'
        )
      : [];
    return { messages };
  };

  const writeStore = async (next: ContactStoreData) => {
    await writeJsonAtomic(contactFile, next);
  };

  app.post('/api/contact', async (req: Request, res: Response) => {
    try {
      const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
      if (!checkRateLimit(`contact:${ip}`, 10, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'ส่งข้อความถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้งนะครับ',
        });
        return;
      }

      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const name = sanitizeText(body.name, 100);
      const email = sanitizeText(body.email, 140).toLowerCase();
      const topic = sanitizeText(body.topic, 100) || 'สอบถาม';
      const otherTopic = sanitizeText(body.otherTopic, 100);
      const message = sanitizeText(body.message, 2500);

      if (!name) {
        res.status(400).json({ error: 'NAME_REQUIRED', message: 'กรุณากรอกชื่อผู้ติดต่อ' });
        return;
      }
      if (!email || !EMAIL_RE.test(email)) {
        res.status(400).json({ error: 'INVALID_EMAIL', message: 'รูปแบบอีเมลไม่ถูกต้อง' });
        return;
      }
      if (topic === 'อื่นๆ (โปรดระบุ)' && !otherTopic) {
        res.status(400).json({ error: 'OTHER_TOPIC_REQUIRED', message: 'กรุณาระบุหัวข้อที่ต้องการติดต่อ' });
        return;
      }
      if (!message || message.length < 3) {
        res.status(400).json({
          error: 'MESSAGE_TOO_SHORT',
          message: 'กรุณากรอกรายละเอียดข้อความอย่างน้อย 3 ตัวอักษร',
        });
        return;
      }

      const spamHit = detectSpamKeyword(`${name} ${topic} ${otherTopic} ${message}`);
      if (spamHit) {
        res.status(400).json({
          error: 'SPAM_OR_UNSAFE_CONTENT',
          message: 'ข้อความมีคำที่ไม่เหมาะสม กรุณาตรวจสอบและแก้ไขใหม่อีกครั้ง',
        });
        return;
      }

      const now = new Date().toISOString();
      const referenceCode = `PFD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const effectiveTopic =
        topic === 'อื่นๆ (โปรดระบุ)' && otherTopic ? `${topic}: ${otherTopic}` : topic;

      let emailDispatched = false;
      const resendKey = (process.env.RESEND_API_KEY || '').trim();
      if (resendKey) {
        try {
          const fromEmail =
            (process.env.RESEND_FROM_EMAIL || '').trim() || 'PRIZE FOR DICE <onboarding@resend.dev>';
          const toEmail =
            (process.env.CONTACT_TO_EMAIL || '').trim() || 'prizeofdice@gmail.com';
          const mailResp = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            signal:
              typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
                ? AbortSignal.timeout(5000)
                : undefined,
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromEmail,
              to: [toEmail],
              reply_to: email,
              subject: `[PRIZE FOR DICE Contact #${referenceCode}] ${effectiveTopic}`,
              html: `
                <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #E6E3EF;border-radius:16px">
                  <p style="font-size:12px;letter-spacing:0.1em;color:#6D4AFF;font-weight:700;margin:0 0 8px">PRIZE FOR DICE · CONTACT MESSAGE</p>
                  <h2 style="margin:0 0 12px;color:#22212A">ข้อความใหม่จากหน้าติดต่อ (#${referenceCode})</h2>
                  <p style="margin:4px 0;color:#444"><strong>ผู้ส่ง:</strong> ${escapeHtml(name)}</p>
                  <p style="margin:4px 0;color:#444"><strong>อีเมล:</strong> ${escapeHtml(email)}</p>
                  <p style="margin:4px 0 16px;color:#444"><strong>หัวข้อ:</strong> ${escapeHtml(effectiveTopic)}</p>
                  <div style="padding:16px;background:#F7F5FF;border:1px solid #DFD6FF;border-radius:12px;white-space:pre-wrap;color:#22212A;line-height:1.6">${escapeHtml(message)}</div>
                </div>
              `,
            }),
          });
          emailDispatched = mailResp.ok;
        } catch {
          emailDispatched = false;
        }
      }

      const record: ContactMessageRecord = {
        id: `ct_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        referenceCode,
        name,
        email,
        topic,
        otherTopic: otherTopic || undefined,
        message,
        status: 'new',
        adminNote: '',
        emailDispatched,
        createdAt: now,
        updatedAt: now,
      };

      await runWithLock(async () => {
        const store = await readStore(true);
        const nextMessages = [record, ...store.messages].slice(0, 2000);
        await writeStore({ messages: nextMessages });
      });

      res.status(201).json({
        ok: true,
        id: record.id,
        referenceCode: record.referenceCode,
        createdAt: record.createdAt,
        emailDispatched,
      });
    } catch {
      res.status(500).json({
        error: 'CONTACT_SUBMIT_FAILED',
        message: 'ไม่สามารถบันทึกข้อความได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  app.get('/api/admin/contact-messages', requireAdminRole, async (_req: Request, res: Response) => {
    try {
      const store = await readStore(true);
      const sorted = [...store.messages].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      const counts = {
        total: sorted.length,
        newCount: sorted.filter((m) => m.status === 'new').length,
        readCount: sorted.filter((m) => m.status === 'read').length,
        repliedCount: sorted.filter((m) => m.status === 'replied').length,
        archivedCount: sorted.filter((m) => m.status === 'archived').length,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        messages: sorted,
        counts,
        emailNotificationConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
      });
    } catch {
      res.status(500).json({ error: 'FAILED_TO_LOAD_CONTACT_MESSAGES' });
    }
  });

  app.patch(
    '/api/admin/contact-messages/:messageId',
    requireAdminRole,
    async (req: Request, res: Response) => {
      try {
        const messageId = String(req.params.messageId || '').trim();
        const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
        const updated = await runWithLock(async () => {
          const store = await readStore(true);
          const idx = store.messages.findIndex((m) => m.id === messageId);
          if (idx === -1) return null;
          const current = store.messages[idx];
          const nextStatusRaw = typeof body.status === 'string' ? body.status : current.status;
          const nextStatus: ContactMessageStatus = VALID_STATUSES.includes(
            nextStatusRaw as ContactMessageStatus
          )
            ? (nextStatusRaw as ContactMessageStatus)
            : current.status;
          const nextNote =
            typeof body.adminNote === 'string'
              ? sanitizeText(body.adminNote, 1000)
              : current.adminNote;

          const nextRecord: ContactMessageRecord = {
            ...current,
            status: nextStatus,
            adminNote: nextNote,
            updatedAt: new Date().toISOString(),
          };
          const nextMessages = [...store.messages];
          nextMessages[idx] = nextRecord;
          await writeStore({ messages: nextMessages });
          return nextRecord;
        });
        if (!updated) {
          res.status(404).json({ error: 'MESSAGE_NOT_FOUND' });
          return;
        }
        res.json({ ok: true, message: updated });
      } catch {
        res.status(500).json({ error: 'FAILED_TO_UPDATE_CONTACT_MESSAGE' });
      }
    }
  );

  app.delete(
    '/api/admin/contact-messages/:messageId',
    requireAdminRole,
    async (req: Request, res: Response) => {
      try {
        const messageId = String(req.params.messageId || '').trim();
        const removed = await runWithLock(async () => {
          const store = await readStore(true);
          const nextMessages = store.messages.filter((m) => m.id !== messageId);
          if (nextMessages.length === store.messages.length) return false;
          await writeStore({ messages: nextMessages });
          return true;
        });
        if (!removed) {
          res.status(404).json({ error: 'MESSAGE_NOT_FOUND' });
          return;
        }
        res.json({ ok: true, id: messageId });
      } catch {
        res.status(500).json({ error: 'FAILED_TO_DELETE_CONTACT_MESSAGE' });
      }
    }
  );
}
