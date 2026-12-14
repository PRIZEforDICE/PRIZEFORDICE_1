import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Headphones,
  Loader2,
  Mail,
  MessageSquare,
  Send,
  Youtube,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  OFFICIAL_DICE_SOCIAL_LINKS,
  OFFICIAL_DICE_STREAMING_LINKS,
  OFFICIAL_DICE_YOUTUBE_CHANNELS,
  OFFICIAL_SONRAY_EMAILS,
} from '../data/artists';
import { SiteSettings } from '../types/cms';
import { DiceMark, DicePrismStrip } from './DiceMark';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';

interface ContactPageProps {
  settings: SiteSettings;
  onNavigate?: (path: string) => void;
}

const TOPIC_OPTIONS = [
  { value: 'สอบถาม', th: 'สอบถามทั่วไป', en: 'General Inquiry' },
  { value: 'แจ้งปัญหา', th: 'แจ้งปัญหา / ข้อมูลผิดพลาด', en: 'Report an Issue' },
  { value: 'แจ้งข้อมูลแฟนเบส', th: 'แจ้งหรืออัปเดตข้อมูลแฟนเบส', en: 'Submit Fanbase Info' },
  { value: 'การใช้งานเว็บไซต์', th: 'การใช้งานเว็บไซต์', en: 'Website Usage' },
  { value: 'Feedback', th: 'ข้อเสนอแนะ (Feedback)', en: 'Feedback' },
  { value: 'อื่นๆ (โปรดระบุ)', th: 'อื่นๆ (โปรดระบุ)', en: 'Other (Please specify)' },
] as const;

export function ContactPage({ settings, onNavigate }: ContactPageProps) {
  const { isEn } = useLanguage();
  const contact = settings.contactPage;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<string>('สอบถาม');
  const [otherTopic, setOtherTopic] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    referenceCode: string;
    emailDispatched: boolean;
  } | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedSonrayEmail, setCopiedSonrayEmail] = useState<string | null>(null);

  const pageContent = usePageContent('contact', {
    eyebrow: 'PRIZE FOR DICE · CONTACT',
    heading: isEn ? 'Chat with Nong Web-PRIZE & Team' : 'ติดต่อน้องเว็บไพรซ์และทีมงาน',
    subtitle: isEn
      ? 'Hey P’PRIZE! Have a question, spotted an error, or want to share fanbase updates? Send us a message anytime.'
      : 'สวัสดีพี่ไพรซ์ทุกคนค้าบ หากมีคำถาม แจ้งข้อมูลผิดพลาด หรืออยากส่งรายละเอียดเพิ่มเติม ทักหาน้องเว็บไพรซ์และทีมงานได้เลยนะค้าบ!',
  });
  if (pageContent.isHidden) return null;

  const heading = pageContent.heading;
  const subtitle = pageContent.subtitle;
  const contactEmail = settings.contactEmail || 'contact@prizefordice.com';

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contactEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopySonrayEmail = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSonrayEmail(value);
      window.setTimeout(() => {
        setCopiedSonrayEmail((prev) => (prev === value ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim() || !email.trim() || !message.trim()) {
      setErrorMsg(isEn ? 'Please fill in all required fields.' : 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วนนะค้าบ');
      return;
    }
    if (topic === 'อื่นๆ (โปรดระบุ)' && !otherTopic.trim()) {
      setErrorMsg(isEn ? 'Please specify your topic.' : 'กรุณาระบุหัวข้อที่ต้องการติดต่อด้วยนะค้าบ');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          topic,
          otherTopic: topic === 'อื่นๆ (โปรดระบุ)' ? otherTopic.trim() : '',
          message: message.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        referenceCode?: string;
        emailDispatched?: boolean;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(
          json.message ||
            (isEn
              ? 'Unable to send your message right now. Please try again.'
              : 'ส่งข้อความไม่สำเร็จในขณะนี้ กรุณาตรวจสอบข้อมูลแล้วลองอีกครั้งนะค้าบ')
        );
        return;
      }

      setSubmittedReceipt({
        referenceCode: json.referenceCode || 'PFD-SENT',
        emailDispatched: Boolean(json.emailDispatched),
      });
      setName('');
      setEmail('');
      setOtherTopic('');
      setMessage('');
    } catch {
      setErrorMsg(
        isEn
          ? 'Connection error. Please try again or email us directly.'
          : 'การเชื่อมต่อขัดข้อง กรุณาลองใหม่อีกครั้งหรือติดต่อผ่านอีเมลด้านข้างได้เลยค้าบ'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="pt-20 sm:pt-28 pb-12 sm:pb-16">
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-2 max-w-2xl"
        >
          <div className="flex items-center gap-3">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-sky-600 dark:text-sky-400">
              <DiceMark className="w-4 h-4" pips={2} colorful />
              <span>{pageContent.eyebrow}</span>
            </p>
            <DicePrismStrip size="xs" />
          </div>
          <h1 className="text-xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
            {heading}
          </h1>
          <p className="text-xs sm:text-base text-[#777584] dark:text-[#A19DB2] leading-relaxed">
            {subtitle}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left: Email & Official Website Social Channels */}
          <div className="lg:col-span-4 order-2 lg:order-1">
            <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-4 sm:p-6 space-y-4 shadow-xs">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#0EA5E9] to-[#6D4AFF]"
              />
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] pt-0.5">
                <Mail className="w-4 h-4 text-[#0EA5E9]" />
                <span>{isEn ? 'Contact & Social Channels' : 'ช่องทางการติดต่อและโซเชียล'}</span>
              </div>

              <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-[#F8F5FF] to-[#EFF7FF] dark:from-[#1C172E] dark:to-[#131C2E] border border-[#E6E3EF] dark:border-[#282438] space-y-2.5">
                <a
                  href={`mailto:${contactEmail}`}
                  className="flex items-center gap-3 group"
                >
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#6D4AFF] to-[#0EA5E9] text-white flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#777584] dark:text-[#A19DB2]">
                      Email
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] truncate">
                      {contactEmail}
                    </p>
                  </div>
                </a>

                <div className="flex items-center gap-2">
                  <a
                    href={`mailto:${contactEmail}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-white dark:bg-[#15131E] border border-[#E2DAF5] dark:border-[#342C54] text-[11px] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{isEn ? 'Send Email' : 'ส่งอีเมลโดยตรง'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-xl bg-white dark:bg-[#15131E] border border-[#E2DAF5] dark:border-[#342C54] text-[11px] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] transition-colors cursor-pointer"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>{isEn ? 'Copied' : 'คัดลอกแล้ว'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{isEn ? 'Copy' : 'คัดลอก'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6E3EF] dark:border-[#282438] space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777584] dark:text-[#A19DB2]">
                  {isEn ? 'Official Social Media' : 'ช่องทางโซเชียลมีเดียของเว็บไซต์'}
                </p>
                <div className="space-y-1.5">
                  {settings.socialLinks.map((social) => (
                    <a
                      key={social.label}
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-[#F8F5FF]/80 dark:bg-[#1B172B] border border-[#E6E3EF] dark:border-[#2C2645] hover:border-[#6D4AFF] text-xs transition-colors group"
                    >
                      <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF]">
                        {social.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[#4930A8] dark:text-[#D5C9FF] font-medium truncate">
                        <span className="truncate">{social.handle}</span>
                        <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className="lg:col-span-8 order-1 lg:order-2">
            <form
              onSubmit={handleSubmit}
              className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-4 sm:p-7 space-y-4 sm:space-y-5 shadow-[0_20px_50px_-20px_rgba(73,48,168,0.14)]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#6D4AFF] via-[#D946EF] to-[#F43F5E]"
              />
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] pt-0.5">
                <MessageSquare className="w-4 h-4 text-[#6D4AFF]" />
                <span>{isEn ? 'Send a Message to Our Team' : 'ส่งข้อความถึงน้องเว็บไพรซ์และทีมงาน'}</span>
              </div>

              {errorMsg && (
                <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 p-3.5 sm:p-4 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
              )}

              {submittedReceipt && (
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 p-3.5 sm:p-4 flex items-start gap-3 text-xs text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  <div className="space-y-1">
                    <p className="font-bold">
                      {isEn
                        ? `Message sent! Reference: #${submittedReceipt.referenceCode}`
                        : `ส่งข้อความถึงทีมงานเรียบร้อยแล้วค้าบ! (รหัสอ้างอิง #${submittedReceipt.referenceCode})`}
                    </p>
                    <p className="opacity-90 leading-relaxed">
                      {isEn
                        ? `Your message has been saved to our team inbox. We will follow up via your email or ${contactEmail}.`
                        : `น้องเว็บไพรซ์บันทึกข้อความของพี่ไพรซ์ส่งตรงถึงกล่องข้อความทีมงานแล้วนะค้าบ หากต้องการติดต่อเพิ่มเติมสามารถส่งมาที่ ${contactEmail} ได้เลย`}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                    {isEn ? 'Name' : 'ชื่อเล่น / ชื่อผู้ติดต่อ'} *
                  </span>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isEn ? 'Enter your name' : 'เช่น พี่ไพรซ์ / ชื่อของคุณ'}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#F7F7FA] dark:bg-[#0D0C12] border border-[#E6E3EF] dark:border-[#282438] text-xs sm:text-sm focus:outline-none focus:border-[#6D4AFF]"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                    {isEn ? 'Email (for reply)' : 'อีเมลสำหรับตอบกลับ'} *
                  </span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isEn ? 'Enter your email' : 'example@email.com'}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#F7F7FA] dark:bg-[#0D0C12] border border-[#E6E3EF] dark:border-[#282438] text-xs sm:text-sm focus:outline-none focus:border-[#6D4AFF]"
                  />
                </label>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1.5 text-xs">
                  <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                    {isEn ? 'Topic' : 'หัวข้อที่ติดต่อ'} *
                  </span>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#F7F7FA] dark:bg-[#0D0C12] border border-[#E6E3EF] dark:border-[#282438] text-xs sm:text-sm focus:outline-none focus:border-[#6D4AFF]"
                  >
                    {TOPIC_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isEn ? opt.en : opt.th}
                      </option>
                    ))}
                  </select>
                </label>

                {topic === 'อื่นๆ (โปรดระบุ)' && (
                  <label className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                      {isEn ? 'Please specify topic' : 'โปรดระบุหัวข้อ'} *
                    </span>
                    <input
                      required
                      type="text"
                      value={otherTopic}
                      onChange={(e) => setOtherTopic(e.target.value)}
                      placeholder={isEn ? 'Specify your topic...' : 'ระบุหัวข้อที่ต้องการติดต่อ...'}
                      className="w-full h-10 px-3.5 rounded-xl bg-[#F7F7FA] dark:bg-[#0D0C12] border border-[#E6E3EF] dark:border-[#282438] text-xs sm:text-sm focus:outline-none focus:border-[#6D4AFF]"
                    />
                  </label>
                )}
              </div>

              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                  {isEn ? 'Details' : 'รายละเอียดข้อความ'} *
                </span>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Enter details...'
                      : 'พิมพ์รายละเอียดที่ต้องการสอบถาม แจ้งแก้ไข หรือฝากข้อมูลถึงทีมงานได้เลยค้าบ...'
                  }
                  className="w-full p-3.5 rounded-xl bg-[#F7F7FA] dark:bg-[#0D0C12] border border-[#E6E3EF] dark:border-[#282438] text-xs sm:text-sm focus:outline-none focus:border-[#6D4AFF]"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-2.5 sm:py-3 rounded-full bg-[#6D4AFF]/90 hover:bg-[#5B3DF5] disabled:opacity-60 backdrop-blur-md border border-[#8E73FF]/50 text-white text-xs sm:text-sm font-semibold shadow-[0_12px_28px_-10px_rgba(109,74,255,0.55)] transition-colors cursor-pointer whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isEn ? 'Sending...' : 'กำลังส่งข้อความ...'}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{isEn ? 'Send Message' : 'ส่งข้อความ'}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Official DICE Channels & SONRAY MUSIC Contacts */}
        <section className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-4 sm:p-7 space-y-5 shadow-xs">
          <div className="space-y-1">
            <h2 className="text-base sm:text-xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {isEn
                ? 'Official DICE Channels & SONRAY MUSIC Contacts'
                : 'ช่องทางติดตาม DICE & ติดต่อ SONRAY MUSIC'}
            </h2>
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
              {isEn
                ? 'Official YouTube channels, streaming platforms, social media, and SONRAY MUSIC agency emails.'
                : 'รวมช่องทางติดตาม DICE อย่างเป็นทางการ ทั้ง YouTube, แพลตฟอร์มสตรีมมิ่ง และอีเมลติดต่อค่าย SONRAY MUSIC ค้าบ'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* YouTube Channels */}
            <div className="rounded-2xl bg-[#FAF8FF] dark:bg-[#1A1628] border border-[#E6E0F5] dark:border-[#2C2545] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Youtube className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    YouTube Channels
                  </h3>
                  <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Official MV & DICE video channels' : 'ช่อง YouTube ทางการของค่ายและวง DICE'}
                  </p>
                </div>
              </div>
              <div className="divide-y divide-[#EAE4F8] dark:divide-[#2A2440]">
                {OFFICIAL_DICE_YOUTUBE_CHANNELS.map((ch) => (
                  <a
                    key={ch.id}
                    href={ch.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1 group"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] transition-colors">
                        {ch.label}
                      </p>
                      <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate">
                        {ch.handle}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#777584] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] shrink-0" />
                  </a>
                ))}
              </div>
            </div>

            {/* Streaming Platforms */}
            <div className="rounded-2xl bg-[#FAF8FF] dark:bg-[#1A1628] border border-[#E6E0F5] dark:border-[#2C2545] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#EFEAFF] dark:bg-[#241C42] text-[#6D4AFF] dark:text-[#B9A7FF] flex items-center justify-center shrink-0">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    Streaming Platforms
                  </h3>
                  <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Listen to DICE on music platforms' : 'ฟังเพลงของน้องไดซ์ได้ทุกแพลตฟอร์ม'}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {OFFICIAL_DICE_STREAMING_LINKS.map((platform) => (
                  <a
                    key={platform.id}
                    href={platform.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#14111F] border border-[#E6E3EF] dark:border-[#282438] px-3 py-2.5 hover:border-[#6D4AFF] dark:hover:border-[#8B6EFF] transition-colors group"
                  >
                    <span className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] truncate">
                      {platform.label}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#777584] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Official DICE Socials strip */}
          <div className="pt-2 border-t border-[#ECE9F4] dark:border-[#252136] flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#777584] dark:text-[#A19DB2] mr-1">
              DICE Official:
            </span>
            {OFFICIAL_DICE_SOCIAL_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8FF] dark:bg-[#1A1628] border border-[#E6E0F5] dark:border-[#2C2545] text-xs font-medium text-[#22212A] dark:text-[#E8E4F8] hover:border-[#6D4AFF] hover:text-[#6D4AFF] transition-colors whitespace-nowrap shrink-0"
              >
                <span>
                  {link.label}: {link.handle}
                </span>
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
            ))}
          </div>

          {/* SONRAY MUSIC Emails */}
          <div className="pt-3 border-t border-[#ECE9F4] dark:border-[#252136] space-y-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#4930A8] dark:text-[#B9A7FF]" />
              <h3 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                SONRAY MUSIC Emails
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {OFFICIAL_SONRAY_EMAILS.map((item) => {
                const isCopied = copiedSonrayEmail === item.email;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#FAF8FF] dark:bg-[#1A1628] border border-[#E6E0F5] dark:border-[#2C2545] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-bold text-[#4930A8] dark:text-[#C5B6FF]">
                        {item.department}
                      </p>
                      <a
                        href={`mailto:${item.email}`}
                        className="block font-mono text-xs text-[#22212A] dark:text-[#F4F3F8] hover:text-[#6D4AFF] dark:hover:text-[#B9A7FF] break-all underline decoration-[#DFD6FF] dark:decoration-[#3A305E] underline-offset-4"
                      >
                        {item.email}
                      </a>
                      {item.note && (
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] leading-snug pt-0.5">
                          {item.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EAE4F8] dark:border-[#2A2440]">
                      <a
                        href={`mailto:${item.email}`}
                        className="text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline whitespace-nowrap"
                      >
                        {isEn ? 'Send Email' : 'ส่งอีเมล'}
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopySonrayEmail(item.email)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#14111F] border border-[#E2DAF5] dark:border-[#342C54] text-[11px] font-medium text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>{isEn ? 'Copied' : 'คัดลอกแล้ว'}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>{isEn ? 'Copy' : 'คัดลอก'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <PageCustomBlocks pageKey="contact" onNavigate={onNavigate} />
      </div>
    </section>
  );
}
