export interface SubtitleCue {
  id: number;
  startSec: number;
  endSec: number;
  text: string;
}

const TAG_RE = /<[^>]*>/g;

export function sanitizeSubtitleRawText(raw: unknown, maxBytes = 240_000): string {
  if (typeof raw !== 'string') return '';
  const normalized = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/<\s*script[\s\S]*?<\/\s*script\s*>/gi, '')
    .replace(/<\s*style[\s\S]*?<\/\s*style\s*>/gi, '')
    .trim();
  if (!normalized) return '';
  return normalized.slice(0, maxBytes);
}

export function parseTimestampToSeconds(raw: string): number | null {
  const cleaned = (raw || '').trim().split(/\s+/)[0] || '';
  if (!cleaned) return null;
  const parts = cleaned.replace(',', '.').split(':');
  if (parts.length === 2) {
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if (!Number.isFinite(mins) || !Number.isFinite(secs) || mins < 0 || secs < 0) return null;
    return mins * 60 + secs;
  }
  if (parts.length === 3) {
    const hrs = Number(parts[0]);
    const mins = Number(parts[1]);
    const secs = Number(parts[2]);
    if (
      !Number.isFinite(hrs) ||
      !Number.isFinite(mins) ||
      !Number.isFinite(secs) ||
      hrs < 0 ||
      mins < 0 ||
      secs < 0
    ) {
      return null;
    }
    return hrs * 3600 + mins * 60 + secs;
  }
  return null;
}

export function formatSecondsToVtt(totalSeconds: number): string {
  const safe = Math.max(0, Number.isFinite(totalSeconds) ? totalSeconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const adjustedMs = ms >= 1000 ? 999 : ms;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(adjustedMs).padStart(3, '0')}`;
}

export function parseSubtitles(rawInput: string): SubtitleCue[] {
  const normalized = sanitizeSubtitleRawText(rawInput);
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const cues: SubtitleCue[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    if (
      !line ||
      line.startsWith('WEBVTT') ||
      line.startsWith('NOTE') ||
      line.startsWith('STYLE') ||
      line.startsWith('REGION')
    ) {
      if (line.startsWith('NOTE') || line.startsWith('STYLE') || line.startsWith('REGION')) {
        i += 1;
        while (i < lines.length && lines[i].trim() !== '') {
          i += 1;
        }
      }
      i += 1;
      continue;
    }

    let timeLine = line;
    if (!timeLine.includes('-->') && i + 1 < lines.length && lines[i + 1].includes('-->')) {
      i += 1;
      timeLine = lines[i].trim();
    }

    const arrowIdx = timeLine.indexOf('-->');
    if (arrowIdx === -1) {
      i += 1;
      continue;
    }

    const startRaw = timeLine.slice(0, arrowIdx).trim();
    const endRaw = timeLine.slice(arrowIdx + 3).trim();
    const startSec = parseTimestampToSeconds(startRaw);
    const endSec = parseTimestampToSeconds(endRaw);

    i += 1;
    const textLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== '') {
      const stripped = lines[i].replace(TAG_RE, '').trim();
      if (stripped) {
        textLines.push(stripped);
      }
      i += 1;
    }

    if (
      startSec !== null &&
      endSec !== null &&
      endSec > startSec &&
      textLines.length > 0
    ) {
      cues.push({
        id: cues.length + 1,
        startSec,
        endSec,
        text: textLines.join('\n'),
      });
    }
  }

  return cues.sort((a, b) => a.startSec - b.startSec);
}

export function toWebVtt(rawInput: string): string {
  const cues = parseSubtitles(rawInput);
  if (cues.length === 0) return '';
  const body = cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSecondsToVtt(cue.startSec)} --> ${formatSecondsToVtt(cue.endSec)}\n${cue.text}`
    )
    .join('\n\n');
  return `WEBVTT\n\n${body}\n`;
}

export function findActiveSubtitleCues(cues: SubtitleCue[], currentTimeSec: number): SubtitleCue[] {
  if (!Array.isArray(cues) || cues.length === 0 || !Number.isFinite(currentTimeSec)) return [];
  return cues.filter((c) => currentTimeSec >= c.startSec && currentTimeSec <= c.endSec);
}

export function buildSampleSrtTemplate(lang: 'TH' | 'EN'): string {
  if (lang === 'EN') {
    return `1
00:00:01,000 --> 00:00:04,500
Welcome to PRIZE FOR DICE FANSUB.

2
00:00:05,000 --> 00:00:09,000
Enjoy DICE contents with English subtitles!

3
00:00:10,000 --> 00:00:14,500
Edit timestamps (00:00:00,000) and text freely in SRT or WebVTT format.`;
  }
  return `1
00:00:01,000 --> 00:00:04,500
ยินดีต้อนรับสู่คลังซับไทย PRIZE FOR DICE FANSUB

2
00:00:05,000 --> 00:00:09,000
รับชมคอนเทนต์ของน้องไดซ์พร้อมคำบรรยายภาษาไทยได้ที่นี่

3
00:00:10,000 --> 00:00:14,500
สามารถแก้ไขเวลาและข้อความซับแบบไฟล์ .SRT หรือ .VTT ได้ทันที`;
}
