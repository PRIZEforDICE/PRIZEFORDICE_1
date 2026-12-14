import { ScheduleEvent } from '../types/cms';

export type ReminderLeadOption = 30 | 60 | 180 | 1440;

export const REMINDER_LEAD_OPTIONS: { minutes: ReminderLeadOption; labelTh: string; labelEn: string }[] = [
  { minutes: 30, labelTh: 'เตือนก่อน 30 นาที', labelEn: '30 mins before' },
  { minutes: 60, labelTh: 'เตือนก่อน 1 ชม.', labelEn: '1 hour before' },
  { minutes: 180, labelTh: 'เตือนก่อน 3 ชม.', labelEn: '3 hours before' },
  { minutes: 1440, labelTh: 'เตือนล่วงหน้า 1 วัน', labelEn: '1 day before' },
];

interface ParsedEventRange {
  allDay: boolean;
  startUtc: Date;
  endUtc: Date;
  ymdStart: string;
  ymdEndExclusive: string;
}

function parseTimeToken(token: string): { hour: number; minute: number } | null {
  const cleaned = token.trim().toUpperCase();
  // Match 12-hour format like "7 PM", "8:15 PM", "11:30 AM"
  const match12 = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (match12) {
    let hour = Number(match12[1]);
    const minute = match12[2] ? Number(match12[2]) : 0;
    const ampm = match12[3];
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return { hour, minute };
    }
  }
  // Match 24-hour format like "19:00", "20.15", "09:30"
  const match24 = cleaned.match(/^(\d{1,2})[:.](\d{2})/);
  if (match24) {
    const hour = Number(match24[1]);
    const minute = Number(match24[2]);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return { hour, minute };
    }
  }
  return null;
}

function parseScheduleEventRange(ev: ScheduleEvent): ParsedEventRange {
  const fallbackDate = `2026-12-${String(ev.dayOfMonth || 1).padStart(2, '0')}`;
  const dateStr = typeof ev.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ev.date)
    ? ev.date
    : fallbackDate;

  const [yStr, mStr, dStr] = dateStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);

  const ymdStart = `${yStr}${mStr}${dStr}`;
  const nextDayDate = new Date(Date.UTC(year, month - 1, day + 1));
  const ymdEndExclusive = [
    nextDayDate.getUTCFullYear(),
    String(nextDayDate.getUTCMonth() + 1).padStart(2, '0'),
    String(nextDayDate.getUTCDate()).padStart(2, '0'),
  ].join('');

  const timeRaw = (ev.startTime || ev.timeDisplay || '').trim();
  const isTba =
    !timeRaw ||
    /tba|all\s*day|รอประกาศ|ทั้งวัน/i.test(ev.timeDisplay || '') && !ev.startTime;

  let startHm = ev.startTime ? parseTimeToken(ev.startTime) : null;
  let endHm = ev.endTime ? parseTimeToken(ev.endTime) : null;

  if (!startHm && ev.timeDisplay) {
    const parts = ev.timeDisplay.split(/[-–~]/);
    if (parts[0]) startHm = parseTimeToken(parts[0]);
    if (parts[1] && !endHm) endHm = parseTimeToken(parts[1]);
  }

  if (isTba || !startHm) {
    return {
      allDay: true,
      startUtc: new Date(Date.UTC(year, month - 1, day, 0, 0, 0)),
      endUtc: nextDayDate,
      ymdStart,
      ymdEndExclusive,
    };
  }

  // Convert Thailand ICT (UTC+7) directly into UTC timestamp
  const startUtcMs = Date.UTC(year, month - 1, day, startHm.hour - 7, startHm.minute, 0);
  let endUtcMs: number;
  if (endHm) {
    endUtcMs = Date.UTC(year, month - 1, day, endHm.hour - 7, endHm.minute, 0);
    if (endUtcMs <= startUtcMs) {
      endUtcMs = startUtcMs + 2 * 60 * 60 * 1000;
    }
  } else {
    endUtcMs = startUtcMs + 2 * 60 * 60 * 1000;
  }

  return {
    allDay: false,
    startUtc: new Date(startUtcMs),
    endUtc: new Date(endUtcMs),
    ymdStart,
    ymdEndExclusive,
  };
}

function formatUtcIcs(date: Date): string {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
    'T',
    String(date.getUTCHours()).padStart(2, '0'),
    String(date.getUTCMinutes()).padStart(2, '0'),
    String(date.getUTCSeconds()).padStart(2, '0'),
    'Z',
  ].join('');
}

function formatBangkokLocalForGCal(utcDate: Date): string {
  const bkkMs = utcDate.getTime() + 7 * 60 * 60 * 1000;
  const d = new Date(bkkMs);
  return [
    d.getUTCFullYear(),
    String(d.getUTCMonth() + 1).padStart(2, '0'),
    String(d.getUTCDate()).padStart(2, '0'),
    'T',
    String(d.getUTCHours()).padStart(2, '0'),
    String(d.getUTCMinutes()).padStart(2, '0'),
    String(d.getUTCSeconds()).padStart(2, '0'),
  ].join('');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildReminderDescription(ev: ScheduleEvent, isEn: boolean): string {
  const lines = [
    isEn ? `DICE Schedule · ${ev.relatedArtist}` : `นัดสำคัญกับ DICE · ${ev.relatedArtist}`,
    isEn ? `Time: ${ev.timeDisplay}` : `เวลา: ${ev.timeDisplay}`,
  ];
  if (ev.description) lines.push(ev.description);
  if (ev.officialLink) {
    lines.push(isEn ? `Official link: ${ev.officialLink}` : `ลิงก์ประกาศ: ${ev.officialLink}`);
  }
  if (ev.streamingLink) {
    lines.push(isEn ? `Watch online: ${ev.streamingLink}` : `ช่องทางรับชม: ${ev.streamingLink}`);
  }
  lines.push('PRIZEFORDICE.COM');
  return lines.join('\n');
}

export function buildGoogleCalendarUrl(ev: ScheduleEvent, isEn: boolean): string {
  const range = parseScheduleEventRange(ev);
  const datesParam = range.allDay
    ? `${range.ymdStart}/${range.ymdEndExclusive}`
    : `${formatBangkokLocalForGCal(range.startUtc)}/${formatBangkokLocalForGCal(range.endUtc)}`;

  const location =
    ev.location && ev.location !== '-'
      ? ev.location
      : isEn
        ? 'Online / Broadcast Channel'
        : 'ติดตามผ่านช่องทางออนไลน์ / ออกอากาศ';

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[DICE] ${ev.title}`,
    dates: datesParam,
    details: buildReminderDescription(ev, isEn),
    location,
    ctz: 'Asia/Bangkok',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadScheduleIcs(
  ev: ScheduleEvent,
  reminderMinutes: ReminderLeadOption,
  isEn: boolean
): void {
  const range = parseScheduleEventRange(ev);
  const location =
    ev.location && ev.location !== '-'
      ? ev.location
      : isEn
        ? 'Online / Broadcast Channel'
        : 'ติดตามผ่านช่องทางออนไลน์ / ออกอากาศ';
  const description = buildReminderDescription(ev, isEn);
  const uid = `${ev.id || 'dice-event'}-${range.ymdStart}@prizefordice.com`;
  const trigger =
    reminderMinutes >= 1440
      ? `-P${Math.round(reminderMinutes / 1440)}D`
      : `-PT${reminderMinutes}M`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PRIZE FOR DICE//DICE Schedule Reminder//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${formatUtcIcs(new Date())}`,
    range.allDay ? `DTSTART;VALUE=DATE:${range.ymdStart}` : `DTSTART:${formatUtcIcs(range.startUtc)}`,
    range.allDay
      ? `DTEND;VALUE=DATE:${range.ymdEndExclusive}`
      : `DTEND:${formatUtcIcs(range.endUtc)}`,
    `SUMMARY:${escapeIcsText(`[DICE] ${ev.title}`)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    ...(ev.officialLink || ev.streamingLink ? [`URL:${ev.officialLink || ev.streamingLink}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(
      isEn ? `Reminder: ${ev.title} (${ev.relatedArtist})` : `เตือนนัดกับ DICE: ${ev.title}`
    )}`,
    `TRIGGER:${trigger}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const icsContent = `${lines.join('\r\n')}\r\n`;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = (ev.title || 'dice-schedule')
    .toLowerCase()
    .replace(/[^\w\u0E00-\u0E7F-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);

  link.href = objectUrl;
  link.download = `${safeSlug || 'dice-schedule'}-${range.ymdStart}.ics`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}

const MY_REMINDERS_STORAGE_KEY = 'pfd_my_schedule_reminders_v1';

export function readSavedScheduleReminderIds(): Record<string, ReminderLeadOption> {
  try {
    const raw = window.localStorage.getItem(MY_REMINDERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const migrated: Record<string, ReminderLeadOption> = {};
      for (const id of parsed) {
        if (typeof id === 'string') migrated[id] = 60;
      }
      return migrated;
    }
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, ReminderLeadOption>;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

export function writeSavedScheduleReminderIds(map: Record<string, ReminderLeadOption>): void {
  try {
    window.localStorage.setItem(MY_REMINDERS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}
