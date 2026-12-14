import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  Compass,
  Dices,
  Download,
  ExternalLink,
  FileText,
  Film,
  Globe,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Info,
  Layers,
  LayoutGrid,
  Loader2,
  Mail,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Presentation,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  Star,
  Sun,
  Upload,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { cmsStore } from '../../services/cmsStore';
import { contentRepository } from '../../services/contentRepository';
import { fetchGalaxyMessages } from '../../services/galaxyApi';
import { resolveAppAssetUrl } from '../../utils/assetUrl';
import {
  CaptureEngineMode,
  pickBestRecordingMimeType,
  renderSlidesToVideoBlob,
  SCROLL_SPEED_PX_PER_SEC,
  ScrollSpeedPreset,
  triggerBlobDownload,
  VideoAspectPreset,
  VideoExportProgress,
} from '../../utils/presentationVideoRecorder';

export interface PresentationSlideItem {
  id: string;
  order: number;
  category:
    | 'หน้าหลักและระบบค้นหา'
    | 'จักรวาลศิลปิน DICE'
    | 'ตารางงาน ข่าว และผลงาน'
    | 'คลังภาพ กาแล็กซี และแฟนคลับ'
    | 'เครื่องมือสถิติและสมาชิก'
    | 'ข้อมูลเว็บ ช่วยเหลือ และกฎหมาย';
  title: string;
  subtitle: string;
  routePath: string;
  summary: string;
  highlights: string[];
  audienceNote: string;
  icon: typeof Home;
  statKey?:
    | 'home-blocks'
    | 'members'
    | 'schedules'
    | 'news'
    | 'works'
    | 'gallery'
    | 'galaxy'
    | 'faqs'
    | 'banners';
}

export const PRESENTATION_SLIDES: PresentationSlideItem[] = [
  {
    id: 'home',
    order: 1,
    category: 'หน้าหลักและระบบค้นหา',
    title: 'หน้าแรกเว็บไซต์ (Homepage)',
    subtitle: 'PRIZE FOR DICE — ศูนย์รวมอัปเดตแรกของแฟนคลับวง DICE',
    routePath: '/',
    summary:
      'หน้าแรกที่รวมทุกองค์ประกอบสำคัญไว้ในหน้าเดียว ทั้งแบนเนอร์เด่น Today Update กาแล็กซี Little Galaxy ลูกเต๋าสุ่ม ตารางงาน ข่าวสาร ผลงาน และข้อมูลสมาชิก',
    highlights: [
      'Hero Banner สลับอัตโนมัติพร้อมลิงก์นำทางตรงสู่กิจกรรมสำคัญ',
      'Today Update และลูกเต๋าสุ่ม (Dice Stage) เพิ่มความมีชีวิตชีวาให้หน้าเว็บ',
      'เชื่อมต่อบล็อกตารางงาน ข่าวล่าสุด ผลงานเพลง และสมาชิกทั้ง 10 คนแบบเรียลไทม์',
    ],
    audienceNote: 'เหมาะสำหรับใช้เปิดนำเสนอภาพรวมทั้งหมดของเว็บไซต์ในสไลด์แรก',
    icon: Home,
    statKey: 'home-blocks',
  },
  {
    id: 'search',
    order: 2,
    category: 'หน้าหลักและระบบค้นหา',
    title: 'ค้นหาข้อมูลทั้งเว็บ (Global Search)',
    subtitle: 'ค้นหาข่าว ตารางงาน เพลง อัลบั้ม คลังภาพ และ FAQ ในจุดเดียว',
    routePath: '/search',
    summary:
      'ระบบค้นหาอัจฉริยะที่ดึงข้อมูลจากทุกหมวดหมู่ในเว็บไซต์พร้อมคีย์ลัด ⌘K / Ctrl+K ช่วยให้เข้าถึงข้อมูลที่ต้องการได้ทันที',
    highlights: [
      'ค้นหาข้ามหมวดหมู่พร้อมกันทั้งข่าว ตารางงาน เพลง รูปภาพ และคำถามที่พบบ่อย',
      'คลิกผลลัพธ์เพื่อเปิดหน้ารายละเอียดหรือข้ามไปยังรายการนั้นได้โดยตรง',
      'รองรับการกรองผลลัพธ์และแสดงตัวอย่างข้อมูลทันทีระหว่างพิมพ์',
    ],
    audienceNote: 'สาธิตความสะดวกในการหาตารางงานหรือเพลงย้อนหลังได้อย่างรวดเร็ว',
    icon: Search,
  },
  {
    id: 'roadmap',
    order: 3,
    category: 'หน้าหลักและระบบค้นหา',
    title: 'แผนพัฒนาเว็บไซต์ (Roadmap)',
    subtitle: 'ทิศทางการเติบโตและฟีเจอร์ในอนาคตของ PRIZE FOR DICE',
    routePath: '/roadmap',
    summary:
      'หน้าสื่อสารวิสัยทัศน์และแผนงานพัฒนาฟีเจอร์ใหม่ของแพลตฟอร์ม เพื่อให้แฟนคลับและทีมงานเห็นเป้าหมายร่วมกันอย่างโปร่งใส',
    highlights: [
      'เรียงลำดับเฟสการพัฒนาและความคืบหน้าของแต่ละฟีเจอร์อย่างชัดเจน',
      'เชื่อมโยงบริบทกับบริการจริงบนเว็บไซต์ในปัจจุบัน',
      'แก้ไขหัวข้อและบล็อกเนื้อหาผ่านหลังบ้าน DevMODE ได้ตลอดเวลา',
    ],
    audienceNote: 'ใช้สรุปทิศทางระยะยาวและการต่อยอดระบบในอนาคต',
    icon: Rocket,
  },
  {
    id: 'status',
    order: 4,
    category: 'หน้าหลักและระบบค้นหา',
    title: 'ศูนย์สถานะและประกาศระบบ (System Status)',
    subtitle: 'ติดตามความพร้อมใช้งาน API และบันทึกการอัปเดต Changelog',
    routePath: '/status',
    summary:
      'หน้าตรวจสอบสถานะการทำงานของบริการหลักบนเว็บไซต์ พร้อมประวัติการอัปเดตเวอร์ชันและประกาศสำคัญจากผู้ดูแลระบบ',
    highlights: [
      'แสดงสถานะบริการสำคัญ เช่น CMS API, คลังภาพ Gallery และ Little Galaxy',
      'รวม Changelog บันทึกการปรับปรุงและฟีเจอร์ใหม่ในแต่ละรอบ',
      'จัดการประกาศแจ้งปิดปรับปรุงหรือเหตุขัดข้องได้ทันทีจากหลังบ้าน',
    ],
    audienceNote: 'สะท้อนความน่าเชื่อถือและมาตรฐานการดูแลระบบระดับ Production',
    icon: ShieldCheck,
  },
  {
    id: 'dice-hub',
    order: 5,
    category: 'จักรวาลศิลปิน DICE',
    title: 'หน้าหลักวง DICE (DICE Overview Hub)',
    subtitle: 'ทำความรู้จักวง DICE (ไดซ์) ภายใต้สังกัด SONRAY MUSIC',
    routePath: '/dice',
    summary:
      'ศูนย์รวมข้อมูลภาพรวมของวง DICE บอยกรุ๊ป T-Pop ทั้ง 10 สมาชิก พร้อมทางลัดเชื่อมต่อไปยังหน้าสมาชิก ความหมายวง และประวัติเส้นทางเดบิวต์',
    highlights: [
      'นำเสนออัตลักษณ์ของวง DICE และช่องทาง Official ครบทุกแพลตฟอร์ม',
      'เชื่อมโยงการนำทางไปยังหน้าสมาชิก ความหมายชื่อวง และประวัติวงอย่างเป็นระบบ',
      'จัดการเนื้อหาและบล็อกแนะนำได้โดยตรงผ่านระบบ CMS',
    ],
    audienceNote: 'จุดเริ่มต้นสำหรับผู้ที่อยากรู้จักภาพรวมวง DICE ก่อนเจาะลึกรายบุคคล',
    icon: Dices,
  },
  {
    id: 'dice-members',
    order: 6,
    category: 'จักรวาลศิลปิน DICE',
    title: 'สมาชิกวง DICE ทั้ง 10 คน (Members)',
    subtitle: 'MIN · ALEX · JAY · APO · JISANG · OBO · CHEESE · MADDOC · OTTO · FRAME',
    routePath: '/dice/members',
    summary:
      'โปรไฟล์สมาชิกวง DICE ทั้ง 10 คน พร้อมข้อมูลยูนิต DICEBLUE / DICERED วันเกิด ตำแหน่ง และลิงก์ติดตาม IG / X / TikTok ครบทุกคน',
    highlights: [
      'แสดงโปรไฟล์สมาชิกครบทั้ง 10 คนพร้อมระบบกรองตามยูนิต',
      'เปิดดูการ์ดข้อมูลส่วนตัว วันเกิด Facts และช่องทางโซเชียลทางการได้ทันที',
      'อัปเดตรูปภาพและประวัติสมาชิกได้ง่ายจากหลังบ้าน',
    ],
    audienceNote: 'หนึ่งในหน้าที่มีผู้เข้าชมสูงที่สุดสำหรับแฟนคลับใหม่และผู้ติดตามวง',
    icon: Users,
    statKey: 'members',
  },
  {
    id: 'dice-about',
    order: 7,
    category: 'จักรวาลศิลปิน DICE',
    title: 'ความหมายชื่อวงและยูนิต (About DICE)',
    subtitle: 'Every Roll Moves Forward · ที่มาของ PRIZE, DICEBLUE และ DICERED',
    routePath: '/dice/about',
    summary:
      'เจาะลึกแนวคิดเบื้องหลังชื่อวง DICE สัญลักษณ์ลูกเต๋า ความหมายของแฟนคลับ PRIZE รวมถึงความแตกต่างของสองยูนิตหลัก',
    highlights: [
      'อธิบายความหมายชื่อวง DICE และสายสัมพันธ์กับแฟนคลับ PRIZE',
      'เปรียบเทียบแนวคิดและเอกลักษณ์ของยูนิต DICEBLUE และ DICERED',
      'ออกแบบการจัดวางเนื้อหาให้อ่านง่ายสบายตาทั้งบนเดสก์ท็อปและมือถือ',
    ],
    audienceNote: 'ช่วยถ่ายทอดเรื่องราวและ Storytelling ของวงอย่างชัดเจน',
    icon: Sparkles,
  },
  {
    id: 'dice-info',
    order: 8,
    category: 'จักรวาลศิลปิน DICE',
    title: 'ประวัติและเส้นทางเดบิวต์ (History & Facts)',
    subtitle: 'จาก 789 SURVIVAL สู่เวทีเดบิวต์ SONRAY MUSIC (19 มี.ค. 2567)',
    routePath: '/dice/information',
    summary:
      'ไทม์ไลน์เส้นทางการเติบโตของวง DICE ตั้งแต่ช่วงฝึกซ้อม การเดบิวต์ด้วยซิงเกิล Mona Lisa จนถึงก้าวสำคัญในปัจจุบัน',
    highlights: [
      'ลำดับเหตุการณ์สำคัญและเกร็ดข้อมูลน่ารู้ของวงอย่างครบถ้วน',
      'เชื่อมโยงกับข้อมูลเพลงเดบิวต์และอัลบั้มของวงอย่างต่อเนื่อง',
      'รองรับการแปลเป็น 8 ภาษาสำหรับแฟนคลับนานาชาติ',
    ],
    audienceNote: 'เหมาะสำหรับนำเสนอประวัติความเป็นมาและพัฒนาการของวง',
    icon: BookOpen,
  },
  {
    id: 'schedule',
    order: 9,
    category: 'ตารางงาน ข่าว และผลงาน',
    title: 'ตารางงานวง DICE (#DICESCHEDULE)',
    subtitle: 'ปฏิทินงานเปิด งานปิด คอนเสิร์ต และรายการออกอากาศทั้งหมด',
    routePath: '/schedule',
    summary:
      'ระบบจัดการและแสดงตารางงานวง DICE พร้อมมุมมองปฏิทิน เวลา สถานที่ รายชื่อสมาชิกที่เข้าร่วม โปสเตอร์งาน และการบันทึกเข้าปฏิทินส่วนตัว',
    highlights: [
      'แยกประเภทงานเปิด งานปิด ออนไลน์ และสถานะงานอย่างชัดเจน',
      'รองรับการกดดูรายละเอียดรายอีเวนต์และบันทึกไฟล์ปฏิทิน (.ics) / Google Calendar',
      'แสดงลิงก์ URL เฉพาะแต่ละงานเพื่อแชร์ต่อบนโซเชียลได้ทันที',
    ],
    audienceNote: 'หัวใจสำคัญของเว็บแฟนคลับในการติดตามอีเวนต์ประจำวัน',
    icon: Calendar,
    statKey: 'schedules',
  },
  {
    id: 'news',
    order: 10,
    category: 'ตารางงาน ข่าว และผลงาน',
    title: 'ข่าวสารและประกาศล่าสุด (News)',
    subtitle: 'คลังข่าว DICE ประกาศสำคัญ รีแคปงาน และความเคลื่อนไหว',
    routePath: '/news',
    summary:
      'หน้าข่าวสารอย่างเป็นระบบ รองรับการจัดหมวดหมู่ ข่าวปักหมุด ยอดการอ่าน และลิงก์ข่าวเฉพาะบทความพร้อม SEO Meta อัตโนมัติ',
    highlights: [
      'แบ่งหมวดหมู่ข่าว ประกาศสำคัญ รีแคป และอัปเดตผลงานอย่างเป็นระเบียบ',
      'เปิดอ่านบทความฉบับเต็มพร้อมภาพปกและระบบแชร์ลิงก์ตรง',
      'จัดเก็บยอดเข้าชมและการกดถูกใจจริงบนฐานข้อมูล',
    ],
    audienceNote: 'แสดงความสามารถในการทำหน้าที่เป็นศูนย์กลางข่าวของแฟนคลับ',
    icon: Newspaper,
    statKey: 'news',
  },
  {
    id: 'works',
    order: 11,
    category: 'ตารางงาน ข่าว และผลงาน',
    title: 'ผลงานเพลงและอัลบั้ม (Works & Discography)',
    subtitle: 'ศูนย์รวมผลงานเพลง อัลบั้ม POSSIBILITIES และยูนิตย่อย',
    routePath: '/works',
    summary:
      'หน้ารวม Discography ของวง DICE ทั้งหมด แบ่งหมวดหมู่ระหว่างซิงเกิลเพลง อัลบั้ม และโปรเจกต์พิเศษ พร้อมลิงก์ฟังเพลง Official',
    highlights: [
      'รวบรวมปกอัลบั้ม รายชื่อเพลง ปีที่เผยแพร่ และลิงก์สตรีมมิงครบทุกช่องทาง',
      'เปิดการ์ดรายละเอียดแต่ละผลงานเพื่อดูแทร็กลิสต์และรับชม MV',
      'สลับเข้าดูหน้าย่อย All Songs และ Albums ได้สะดวก',
    ],
    audienceNote: 'แสดงคลังผลงานเพลงอย่างเป็นหมวดหมู่เหมือนหน้า Discography ระดับสากล',
    icon: Video,
    statKey: 'works',
  },
  {
    id: 'works-music',
    order: 12,
    category: 'ตารางงาน ข่าว และผลงาน',
    title: 'รวมซิงเกิลและเพลงทั้งหมด (All Songs)',
    subtitle: 'Mona Lisa · Trap U · ยิ่งคบยิ่งไม่รัก (Why?) · Yes Man และทุกซิงเกิล',
    routePath: '/works/music',
    summary:
      'หน้าย่อยเฉพาะสำหรับสำรวจรายชื่อเพลงและซิงเกิลทั้งหมดของวง DICE รวมถึงเพลงยูนิต DICEBLUE และ DICERED',
    highlights: [
      'โฟกัสเฉพาะรายการซิงเกิลและเพลงเดี่ยวทั้งหมดของวง',
      'มีลิงก์เชื่อมต่อตรงไปยัง YouTube, Spotify และแพลตฟอร์มสตรีมมิง',
      'ค้นหาและเลือกเปิดรายละเอียดแต่ละเพลงได้ทันที',
    ],
    audienceNote: 'ตอบโจทย์ผู้ที่ต้องการฟังหรือไล่เรียงซิงเกิลตั้งแต่เดบิวต์',
    icon: Activity,
  },
  {
    id: 'works-albums',
    order: 13,
    category: 'ตารางงาน ข่าว และผลงาน',
    title: 'อัลบั้มและยูนิต (Albums & Units)',
    subtitle: 'สตูดิโออัลบั้ม POSSIBILITIES, Single Album 2 และโปรเจกต์ยูนิต',
    routePath: '/works/albums',
    summary:
      'หน้าจัดแสดงข้อมูลอัลบั้มเต็ม ซิงเกิลอัลบั้ม และผลงานเฉพาะของยูนิตย่อยพร้อมรายละเอียดแทร็กครบถ้วน',
    highlights: [
      'รวบรวมข้อมูลอัลบั้มและแทร็กลิสต์ทั้งหมดไว้ในหน้าเดียว',
      'แสดงภาพปกอัลบั้มความละเอียดสูงพร้อมข้อมูลยุคสมัย (Era)',
      'อัปเดตเพิ่มอัลบั้มใหม่ได้ผ่านหลังบ้าน DevMODE โดยไม่ต้องแก้โค้ด',
    ],
    audienceNote: 'นำเสนอความครบเครื่องของผลงานชุดอัลบั้ม',
    icon: Layers,
  },
  {
    id: 'gallery',
    order: 14,
    category: 'คลังภาพ กาแล็กซี และแฟนคลับ',
    title: 'คลังภาพและวิดีโอชุมชน (PRIZE Gallery)',
    subtitle: 'แกลเลอรี่รวบรวมภาพถ่ายและโมเมนต์สเตจของวง DICE',
    routePath: '/gallery',
    summary:
      'คลังสื่อภาพถ่ายและวิดีโอจากแฟนคลับและทีมงาน จัดเรียงเป็นอัลบั้มพร้อมระบบดูภาพเต็มจอ แชร์ลิงก์รายภาพ และระบุเครดิตผู้ถ่าย',
    highlights: [
      'กรองภาพตามอัลบั้ม อีเวนต์ หรือผู้ถ่ายภาพ (Contributor Profile)',
      'เปิดดูแบบ Lightbox เต็มจอพร้อมรองรับทั้งภาพนิ่งและวิดีโอ',
      'กดถูกใจและแชร์ลิงก์ตรงไปยังภาพแต่ละใบได้',
    ],
    audienceNote: 'โชว์พลังของชุมชนแฟนคลับและการจัดเก็บความทรงจำร่วมกัน',
    icon: ImageIcon,
    statKey: 'gallery',
  },
  {
    id: 'gallery-upload',
    order: 15,
    category: 'คลังภาพ กาแล็กซี และแฟนคลับ',
    title: 'อัปโหลดเข้าคลังภาพ (Gallery Upload)',
    subtitle: 'พื้นที่สำหรับแฟนคลับแบ่งปันภาพถ่ายและโมเมนต์ของวง DICE',
    routePath: '/gallery/upload',
    summary:
      'หน้าฟอร์มอัปโหลดภาพและวิดีโอเข้าสู่คลัง Gallery พร้อมระบุเครดิตผู้ถ่าย ชื่ออีเวนต์ และอัลบั้มอย่างเป็นระบบ',
    highlights: [
      'อัปโหลดไฟล์สื่อพร้อมกรอกเครดิตและรายละเอียดได้อย่างง่ายดาย',
      'เชื่อมโยงผลงานเข้าสู่หน้าโปรไฟล์ผู้แบ่งปัน (/gallery/uploader/:key)',
      'มีระบบตรวจสอบความเรียบร้อยและสิทธิ์การใช้งานจากหลังบ้าน',
    ],
    audienceNote: 'ชี้ให้เห็นการมีส่วนร่วมแบบ User-Generated Content ของชาว PRIZE',
    icon: Upload,
  },
  {
    id: 'little-galaxy',
    order: 16,
    category: 'คลังภาพ กาแล็กซี และแฟนคลับ',
    title: 'A Little Galaxy for DICE (กาแล็กซี 3 มิติ)',
    subtitle: 'กาแล็กซีฝากดวงดาวและข้อความกำลังใจถึงน้องไดซ์ทั้ง 10 คน',
    routePath: '/little-galaxy',
    summary:
      'ประสบการณ์ 3 มิติแบบ Interactive ที่ให้แฟนคลับส่งดวงดาวลูกเต๋าและข้อความความทรงจำเข้าสู่จักรวาลของวง DICE ได้แบบเรียลไทม์',
    highlights: [
      'จักรวาล 3 มิติหมุนสำรวจได้จริง พร้อมดวงดาวข้อความจากแฟนคลับทั่วโลก',
      'ระบบสร้างดวงดาวใหม่ เลือกผู้รับ สีลูกเต๋า และข้อความได้ทันที',
      'มีระบบดูแลและคัดกรองความเหมาะสมผ่านสตูดิโอจัดการในหลังบ้าน',
    ],
    audienceNote: 'ฟีเจอร์ Flagship ด้าน Interactive Design ของเว็บไซต์ PRIZE FOR DICE',
    icon: Star,
    statKey: 'galaxy',
  },
  {
    id: 'prize-guide',
    order: 17,
    category: 'คลังภาพ กาแล็กซี และแฟนคลับ',
    title: "คู่มือพี่ไพรซ์ (P'PRIZE Guide)",
    subtitle: 'คู่มือเริ่มต้นสำหรับแฟนคลับใหม่ที่เพิ่งเข้าด้อม PRIZE',
    routePath: '/prize-guide',
    summary:
      'หน้าแนะแนวแบบ Step-by-step ที่ช่วยพาแฟนคลับใหม่รู้จักวง DICE ตั้งแต่พื้นฐาน สมาชิก เพลงแนะนำ ไปจนถึงช่องทาง Official',
    highlights: [
      'เรียงลำดับขั้นตอนทำความรู้จักวงอย่างเข้าใจง่ายสำหรับมือใหม่',
      'รวมลิงก์ช่องทาง Official ของ SONRAY MUSIC และวง DICE ครบทุกแพลตฟอร์ม',
      'ออกแบบประสบการณ์อ่านที่ชวนติดตามและนำทางต่อสู่หน้าสำคัญของเว็บ',
    ],
    audienceNote: 'ช่วยต้อนรับและพาคนนอกด้อมให้กลายเป็นแฟนคลับได้อย่างราบรื่น',
    icon: Compass,
  },
  {
    id: 'fanbase',
    order: 18,
    category: 'คลังภาพ กาแล็กซี และแฟนคลับ',
    title: 'ข้อมูลบ้านแฟนเบส (PRIZE Fanbases)',
    subtitle: 'ศูนย์รวมบ้านซัพพอร์ตสมาชิก 10 คน ทีมชาร์ต และแฟนเบสต่างประเทศ',
    routePath: '/fanbase',
    summary:
      'ทำเนียบบ้านแฟนเบสของสมาชิกวง DICE ทั้ง 10 คน ทีมโหวต/สตรีมในไทย และบ้านแฟนคลับต่างประเทศ เพื่อให้แฟน ๆ ติดตามโปรเจกต์ได้ตรงจุด',
    highlights: [
      'จัดหมวดหมู่ตามเมมเบอร์ ทีมซัพพอร์ตหลัก และต่างประเทศ',
      'เชื่อมต่อลิงก์โซเชียลของแต่ละบ้านแฟนเบสโดยตรง',
      'ลดปัญหาการหาช่องทางซัพพอร์ตไม่เจอสำหรับแฟนคลับใหม่',
    ],
    audienceNote: 'แสดงบทบาทการเป็นศูนย์กลางเชื่อมโยงเครือข่ายแฟนคลับทั้งหมด',
    icon: Users,
  },
  {
    id: 'letter-to-sonray',
    order: 19,
    category: 'คลังภาพ กาแล็กซี และแฟนคลับ',
    title: 'จดหมายถึงซันเรย์ (Letter to SONRAY)',
    subtitle: 'พื้นที่ส่งต่อความรู้สึกและกำลังใจถึงวง DICE และทีมงาน SONRAY',
    routePath: '/letter-to-sonray',
    summary:
      'หน้าพิเศษที่รวบรวมจดหมายและสารจากแฟนคลับ PRIZE ส่งตรงถึงศิลปินและค่ายต้นสังกัดในโอกาสสำคัญ',
    highlights: [
      'นำเสนอข้อความในบรรยากาศอบอุ่นและน่าจดจำ',
      'ปรับแต่งหัวข้อ คำโปรย และบล็อกเนื้อหาได้จากหลังบ้านโดยตรง',
      'ออกแบบเพื่อเก็บเป็นบันทึกความทรงจำร่วมกันระหว่างวงและแฟนคลับ',
    ],
    audienceNote: 'พื้นที่ทางอารมณ์และความผูกพันที่มีเอกลักษณ์เฉพาะตัวของเว็บ',
    icon: Mail,
  },
  {
    id: 'documentary',
    order: 20,
    category: 'คลังภาพ กาแล็กซี และแฟนคลับ',
    title: 'สารคดีวง DICE (DOCUMENTARY OF DICE)',
    subtitle: 'ลิงก์เชื่อมต่อเว็บไซต์สารคดีในเมนูหลักของ PRIZE FOR DICE',
    routePath: 'https://documentary.prizefordice.com',
    summary:
      'หน้าสารคดีเชิงโต้ตอบที่เล่าเรื่องราวความฝันและเส้นทางของสมาชิกวง DICE ผ่านงานภาพและบรรยากาศแบบหอสมุดโบราณ',
    highlights: [
      'งานภาพและ Motion Storytelling เฉพาะตัวในโหมดเต็มหน้าจอ',
      'รวบรวมเรื่องราวการเติบโตและเหตุการณ์สำคัญของวง',
      'รองรับการเปิดใช้งานเป็นหน้าอิสระสำหรับการนำเสนอพิเศษ',
    ],
    audienceNote: 'แสดงขีดความสามารถด้าน Visual Storytelling ขั้นสูงของเว็บไซต์',
    icon: BookOpen,
  },
  {
    id: 'extension-hub',
    order: 21,
    category: 'เครื่องมือสถิติและสมาชิก',
    title: 'ศูนย์รวมส่วนเสริม (Extensions & Tools)',
    subtitle: 'รวมเครื่องมือเสริมสำหรับติดตามชาร์ตและสถิติยอดวิววง DICE',
    routePath: '/extension',
    summary:
      'หน้าประตูเชื่อมต่อไปยังเครื่องมือติดตามสถิติและการเติบโตของเพลงวง DICE ได้แก่ DICE CHART และ DICE LIVE COUNT',
    highlights: [
      'รวมเครื่องมือวิเคราะห์และติดตามผลงานเฉพาะทางสำหรับแฟนคลับ',
      'เข้าถึงได้ทันทีจากเมนูหลักและหน้า Extension Hub',
      'ขยายเพิ่มเครื่องมือใหม่ในอนาคตได้โดยคงโครงสร้างเดิม',
    ],
    audienceNote: 'แสดงให้เห็นว่าเว็บไม่ได้มีแค่ข้อมูลทั่วไป แต่มี Tools ใช้งานได้จริง',
    icon: Layers,
  },
  {
    id: 'dice-chart',
    order: 22,
    category: 'เครื่องมือสถิติและสมาชิก',
    title: 'DICE CHART (Music Ranking Tracker)',
    subtitle: 'DICE Music Ranking & Streaming Tracker (YouTube & Spotify TH)',
    routePath: '/extension/dice-chart',
    summary:
      'ระบบติดตามอันดับเพลงจริงของวง DICE บนชาร์ตประเทศไทย (YouTube / YouTube Music และ Spotify) พร้อมข้อมูลการซิงก์และประวัติอันดับ',
    highlights: [
      'ดึงข้อมูลชาร์ตจริงของประเทศไทยโดยไม่ใช้ข้อมูลจำลอง',
      'แสดงการเปลี่ยนแปลงอันดับ Peak Position และลิงก์ไปยังเพลงต้นฉบับ',
      'ควบคุมรอบการซิงก์และตรวจสอบ Log ได้จากคอนโซลในหลังบ้าน',
    ],
    audienceNote: 'เครื่องมือสำคัญสำหรับสายปั่นสตรีมและติดตามอันดับเพลงรายวัน',
    icon: BarChart3,
  },
  {
    id: 'dice-live-count',
    order: 23,
    category: 'เครื่องมือสถิติและสมาชิก',
    title: 'DICE LIVE COUNT (MV View Counter)',
    subtitle: 'ติดตามยอดรับชม Music Video อย่างเป็นทางการจาก YouTube Data API',
    routePath: '/extension/dice-live-count',
    summary:
      'ระบบติดตามยอดวิว Music Video ของวง DICE จาก YouTube Data API v3 พร้อมกราฟการเติบโตและความคืบหน้าสู่เป้าหมายยอดวิวแต่ละล้าน',
    highlights: [
      'แสดงยอดวิวจริงจาก Official YouTube Data API v3 พร้อมกราฟประวัติแนวโน้ม',
      'คำนวณความคืบหน้าและเป้าหมายยอดวิวของแต่ละ MV อย่างชัดเจน',
      'เพิ่มและจัดการรายการ MV เป้าหมายได้จากหน้า Admin',
    ],
    audienceNote: 'สร้างแรงจูงใจให้แฟนคลับช่วยกันปั่นวิวฉลอง Milestone สำคัญ',
    icon: Activity,
  },
  {
    id: 'member-portal',
    order: 24,
    category: 'เครื่องมือสถิติและสมาชิก',
    title: 'ระบบสมาชิกและแดชบอร์ด (Member Portal)',
    subtitle: 'หน้าเข้าสู่ระบบและพื้นที่ส่วนตัวของสมาชิก PRIZE FOR DICE',
    routePath: '/dashboard',
    summary:
      'ระบบบัญชีสมาชิกบน Supabase Auth ให้ผู้ใช้สมัครสมาชิก เข้าสู่ระบบ จัดการโปรไฟล์ และติดตามกิจกรรมของตนเองภายในแพลตฟอร์ม',
    highlights: [
      'รองรับการเข้าสู่ระบบ สมัครสมาชิก และกู้คืนรหัสผ่านครบวงจร',
      'แยกสิทธิ์ชัดเจนระหว่าง Member, Admin และ Super Admin (RBAC)',
      'เชื่อมต่อข้อมูลบัญชีกับคลังภาพและการมีส่วนร่วมบนเว็บไซต์',
    ],
    audienceNote: 'สาธิตโครงสร้างระบบสมาชิกและการจัดการสิทธิ์ผู้ใช้',
    icon: UserCheck,
  },
  {
    id: 'about',
    order: 25,
    category: 'ข้อมูลเว็บ ช่วยเหลือ และกฎหมาย',
    title: 'เกี่ยวกับเว็บไซต์ (About Website)',
    subtitle: 'เจตนารมณ์และข้อมูลความเป็นมาของเว็บไซต์แฟนคลับ PRIZE FOR DICE',
    routePath: '/about',
    summary:
      'หน้าแนะนำผู้จัดทำ จุดประสงค์ของเว็บไซต์แฟนคลับอิสระ และการดำเนินงานเพื่อสนับสนุนวง DICE โดยไม่แสวงหากำไร',
    highlights: [
      'ชี้แจงบทบาทของเว็บไซต์แฟนคลับอิสระ prizefordice.com อย่างชัดเจน',
      'อัปเดตข้อมูลพื้นฐาน โลโก้ และรายละเอียดเว็บผ่าน Site Settings ในหลังบ้าน',
      'เสริมความโปร่งใสและความไว้วางใจให้ทั้งแฟนคลับและบุคคลภายนอก',
    ],
    audienceNote: 'สร้างความชัดเจนเรื่องตัวตนและเจตนารมณ์ของแพลตฟอร์ม',
    icon: Info,
  },
  {
    id: 'contact',
    order: 26,
    category: 'ข้อมูลเว็บ ช่วยเหลือ และกฎหมาย',
    title: 'ติดต่อทีมงาน (Contact Page)',
    subtitle: 'ช่องทางแจ้งข้อมูล ส่งข้อเสนอแนะ และติดต่อผู้ดูแลเว็บไซต์',
    routePath: '/contact',
    summary:
      'หน้าแบบฟอร์มติดต่อทีมงานพร้อมรหัสอ้างอิง (Reference Code) โดยข้อความจะถูกส่งตรงเข้า Inbox ในหลังบ้าน DevMODE ทันที',
    highlights: [
      'ส่งข้อความแจ้งแก้ไขตารางงาน ข่าวสาร หรือปัญหาการใช้งานได้สะดวก',
      'เชื่อมตรงสู่กล่องข้อความ Admin Contact Inbox พร้อมระบบติดตามสถานะ',
      'รวมช่องทางติดต่อทางการของเว็บไซต์ไว้ครบถ้วน',
    ],
    audienceNote: 'แสดงระบบรับเรื่องและการสื่อสารสองทางกับผู้ใช้งาน',
    icon: Mail,
  },
  {
    id: 'help',
    order: 27,
    category: 'ข้อมูลเว็บ ช่วยเหลือ และกฎหมาย',
    title: 'ศูนย์ช่วยเหลือและคำถามที่พบบ่อย (Help & FAQ)',
    subtitle: 'รวมวิธีใช้งานเว็บไซต์ ตารางงาน คลังภาพ และคู่มือติดตั้งแอป PWA',
    routePath: '/help',
    summary:
      'หน้าคำถามที่พบบ่อยพร้อมช่องค้นหาคำตอบ วิธีบันทึกตารางงานลงปฏิทิน และภาพสอนการติดตั้งแอป (PWA) บน iOS / Android / Desktop',
    highlights: [
      'รวบรวมคำตอบสำหรับการใช้งานทุกฟีเจอร์สำคัญของเว็บไซต์',
      'มีภาพคู่มือการติดตั้งเป็นเว็บแอปที่แก้ไขได้จากหลังบ้าน',
      'ลดภาระทีมงานในการตอบคำถามซ้ำซ้อนจากผู้ใช้งานใหม่',
    ],
    audienceNote: 'ช่วยให้ผู้ใช้ทุกคนใช้งานฟีเจอร์ทั้งหมดได้อย่างเต็มประสิทธิภาพ',
    icon: HelpCircle,
    statKey: 'faqs',
  },
  {
    id: 'legal',
    order: 28,
    category: 'ข้อมูลเว็บ ช่วยเหลือ และกฎหมาย',
    title: 'ข้อกำหนด นโยบายความเป็นส่วนตัว และลิขสิทธิ์',
    subtitle: 'Terms of Service · Privacy Policy · Disclaimer · Copyright Policy',
    routePath: '/terms',
    summary:
      'ชุดเอกสารทางกฎหมายและนโยบายของเว็บไซต์ (/terms, /privacy, /disclaimer, /copyright) เพื่อความถูกต้องในการให้บริการแพลตฟอร์มแฟนคลับ',
    highlights: [
      'ครบทั้ง 4 เอกสารมาตรฐาน: ข้อกำหนดการใช้งาน ความเป็นส่วนตัว ข้อจำกัดความรับผิดชอบ และลิขสิทธิ์',
      'ชี้แจงหลักการให้เครดิตเจ้าของผลงานและการขอแจ้งลบเนื้อหาอย่างชัดเจน',
      'เข้าถึงได้จากส่วนท้าย (Footer) ของทุกหน้าในเว็บไซต์',
    ],
    audienceNote: 'ปิดท้ายการนำเสนอด้วยมาตรฐานความเรียบร้อยและความปลอดภัยของเว็บไซต์',
    icon: FileText,
  },
];

const CATEGORIES: Array<PresentationSlideItem['category']> = [
  'หน้าหลักและระบบค้นหา',
  'จักรวาลศิลปิน DICE',
  'ตารางงาน ข่าว และผลงาน',
  'คลังภาพ กาแล็กซี และแฟนคลับ',
  'เครื่องมือสถิติและสมาชิก',
  'ข้อมูลเว็บ ช่วยเหลือ และกฎหมาย',
];

const PRESENTER_NOTES_STORAGE_KEY = 'pfd-admin-presentation-notes-v1';

interface AdminPresentationPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onBackToAdmin: () => void;
}

export function AdminPresentationPage({
  isDark,
  onToggleTheme,
  onBackToAdmin,
}: AdminPresentationPageProps) {
  const { adminUser } = useAdminAuth();

  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const requested = new URLSearchParams(window.location.search).get('slide');
      if (requested) {
        const idx = PRESENTATION_SLIDES.findIndex((s) => s.id === requested);
        if (idx >= 0) return idx;
      }
    }
    return 0;
  });

  const [viewMode, setViewMode] = useState<'desktop' | 'mobile' | 'card'>('desktop');
  const [notesPanelOpen, setNotesPanelOpen] = useState(true);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [directoryCategory, setDirectoryCategory] = useState<string>('all');
  const [iframeRefreshKey, setIframeRefreshKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [legalPreviewPath, setLegalPreviewPath] = useState<
    '/terms' | '/privacy' | '/disclaimer' | '/copyright'
  >('/terms');
  const [galaxyCount, setGalaxyCount] = useState<number | null>(null);
  const [presenterNotes, setPresenterNotes] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(PRESENTER_NOTES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as Record<string, string>;
      }
    } catch {
      // Ignore storage error
    }
    return {};
  });

  // Auto-scroll live preview state
  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState<ScrollSpeedPreset>('normal');
  const [autoAdvanceOnEnd, setAutoAdvanceOnEnd] = useState(false);
  const [scrollProgressPct, setScrollProgressPct] = useState(0);

  // Video export modal & recording state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'current' | 'all'>('current');
  const [exportEngine, setExportEngine] = useState<CaptureEngineMode>('canvas-auto');
  const [exportAspect, setExportAspect] = useState<VideoAspectPreset>('desktop-16-9');
  const [exportSpeed, setExportSpeed] = useState<ScrollSpeedPreset>('normal');
  const [exportStatus, setExportStatus] = useState<'idle' | 'recording' | 'done' | 'error'>('idle');
  const [exportProgress, setExportProgress] = useState<VideoExportProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedClip, setExportedClip] = useState<{
    url: string;
    blob: Blob;
    filename: string;
    durationMs: number;
    extension: 'mp4' | 'webm';
  } | null>(null);

  const exportPreviewCanvasRef = useRef<HTMLCanvasElement>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const exportStopEarlyRef = useRef(false);
  const screenRecorderRef = useRef<MediaRecorder | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let active = true;
    void fetchGalaxyMessages({ limit: 1, offset: 0 })
      .then((res) => {
        if (active) setGalaxyCount(res.totalCount);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const currentSlide = PRESENTATION_SLIDES[currentIndex] || PRESENTATION_SLIDES[0];
  const activeRoutePath =
    currentSlide.id === 'legal' ? legalPreviewPath : currentSlide.routePath;

  const liveCounts = useMemo(() => {
    const sections = cmsStore.getHomepageSections();
    const visibleSections = sections.filter((s) => s.visible).length;
    const banners = cmsStore.getHeroBanners().length;
    const schedules = contentRepository.getSchedules().length;
    const news = contentRepository.getPublishedNews().length;
    const works = contentRepository.getWorks().length;
    const gallery = contentRepository.getGallery().items.length;
    const members = contentRepository.getArtistInformation().members.length;
    const faqs = cmsStore.getFaqs().length;
    return {
      'home-blocks': `${visibleSections}/${sections.length} บล็อกแสดงผล`,
      banners: `${banners} แบนเนอร์`,
      members: `${members} เมมเบอร์`,
      schedules: `${schedules} อีเวนต์ในตารางงาน`,
      news: `${news} ข่าวเผยแพร่แล้ว`,
      works: `${works} ผลงาน`,
      gallery: `${gallery} รายการในคลังภาพ`,
      galaxy: galaxyCount !== null ? `${galaxyCount.toLocaleString()} ดวงดาว` : '3D Galaxy Live',
      faqs: `${faqs} คำถามที่พบบ่อย`,
    };
  }, [galaxyCount]);

  const goToIndex = useCallback((nextIdx: number) => {
    const bounded = Math.max(0, Math.min(PRESENTATION_SLIDES.length - 1, nextIdx));
    setCurrentIndex(bounded);
    const slide = PRESENTATION_SLIDES[bounded];
    if (slide && typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('slide', slide.id);
        window.history.replaceState({}, '', `${url.pathname}${url.search}`);
      } catch {
        // Ignore history error
      }
    }
  }, []);

  const goNext = useCallback(() => {
    if (currentIndex < PRESENTATION_SLIDES.length - 1) {
      goToIndex(currentIndex + 1);
    }
  }, [currentIndex, goToIndex]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) {
      goToIndex(currentIndex - 1);
    }
  }, [currentIndex, goToIndex]);

  const toggleBrowserFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) {
        if (e.key === 'Escape') target?.blur();
        return;
      }

      if (exportModalOpen) {
        if (e.key === 'Escape' && exportStatus !== 'recording') {
          e.preventDefault();
          setExportModalOpen(false);
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setDirectoryOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleBrowserFullscreen();
      } else if (e.key === 'Escape' && directoryOpen) {
        e.preventDefault();
        setDirectoryOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    goNext,
    goPrev,
    toggleBrowserFullscreen,
    directoryOpen,
    exportModalOpen,
    exportStatus,
  ]);

  const updateSlideNote = (slideId: string, val: string) => {
    setPresenterNotes((prev) => {
      const next = { ...prev, [slideId]: val };
      try {
        window.localStorage.setItem(PRESENTER_NOTES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const progressPercent = Math.round(
    ((currentIndex + 1) / PRESENTATION_SLIDES.length) * 100
  );
  const SlideIcon = currentSlide.icon;
  const currentStatLabel = currentSlide.statKey ? liveCounts[currentSlide.statKey] : null;

  // Abort any in-flight video capture cleanly on unmount
  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort();
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Revoke previous exported blob URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (exportedClip?.url) {
        URL.revokeObjectURL(exportedClip.url);
      }
    };
  }, [exportedClip]);

  // Smooth live iframe auto-scroll loop
  useEffect(() => {
    if (!isAutoScrolling || viewMode === 'card') return;

    let rafId = 0;
    let holdTimer = 0;
    let lastTs = performance.now();
    let virtualY: number | null = null;
    let finishedHold = false;

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const iframe = previewIframeRef.current;
      const win = iframe?.contentWindow;
      const doc = iframe?.contentDocument;
      if (!win || !doc) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const scrollEl = doc.scrollingElement || doc.documentElement || doc.body;
      const maxScroll = Math.max(
        0,
        (scrollEl?.scrollHeight || 0) - (win.innerHeight || 0)
      );

      if (maxScroll <= 16) {
        setScrollProgressPct(100);
        if (!finishedHold) {
          finishedHold = true;
          holdTimer = window.setTimeout(() => {
            if (autoAdvanceOnEnd && currentIndex < PRESENTATION_SLIDES.length - 1) {
              setScrollProgressPct(0);
              goNext();
            } else {
              setIsAutoScrolling(false);
              if (screenRecorderRef.current && screenRecorderRef.current.state === 'recording') {
                screenRecorderRef.current.stop();
              }
            }
          }, 2600);
        }
        return;
      }

      if (virtualY === null) {
        virtualY = win.scrollY || scrollEl?.scrollTop || 0;
      }

      const nextY = Math.min(
        maxScroll,
        virtualY + SCROLL_SPEED_PX_PER_SEC[scrollSpeed] * dt
      );
      virtualY = nextY;
      win.scrollTo({ top: nextY, behavior: 'instant' as ScrollBehavior });
      setScrollProgressPct(Math.round((nextY / maxScroll) * 100));

      if (nextY >= maxScroll - 1) {
        if (!finishedHold) {
          finishedHold = true;
          holdTimer = window.setTimeout(() => {
            if (autoAdvanceOnEnd && currentIndex < PRESENTATION_SLIDES.length - 1) {
              setScrollProgressPct(0);
              goNext();
            } else {
              setIsAutoScrolling(false);
              if (screenRecorderRef.current && screenRecorderRef.current.state === 'recording') {
                screenRecorderRef.current.stop();
              }
            }
          }, 1200);
        }
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (holdTimer) window.clearTimeout(holdTimer);
    };
  }, [isAutoScrolling, viewMode, scrollSpeed, autoAdvanceOnEnd, currentIndex, goNext]);

  const handleResetScrollTop = () => {
    const win = previewIframeRef.current?.contentWindow;
    if (win) {
      win.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setScrollProgressPct(0);
  };

  const handleIframeScrollSync = useCallback(() => {
    const iframe = previewIframeRef.current;
    const win = iframe?.contentWindow;
    const doc = iframe?.contentDocument;
    if (!win || !doc) return;
    const scrollEl = doc.scrollingElement || doc.documentElement || doc.body;
    const maxScroll = Math.max(0, (scrollEl?.scrollHeight || 0) - (win.innerHeight || 0));
    if (maxScroll <= 0) {
      setScrollProgressPct(0);
    } else {
      setScrollProgressPct(Math.min(100, Math.round((win.scrollY / maxScroll) * 100)));
    }
  }, []);

  const clearPreviousClip = () => {
    if (exportedClip?.url) {
      URL.revokeObjectURL(exportedClip.url);
    }
    setExportedClip(null);
  };

  const handleStartVideoExport = async () => {
    clearPreviousClip();
    setExportError(null);
    exportStopEarlyRef.current = false;

    const targetSlides =
      exportScope === 'all'
        ? PRESENTATION_SLIDES
        : [
            {
              ...currentSlide,
              routePath: activeRoutePath,
            },
          ];

    if (exportEngine === 'screen-capture') {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
        setExportError(
          'เบราว์เซอร์นี้ไม่รองรับการอัดหน้าจอแท็บโดยตรง กรุณาใช้โหมด “เรนเดอร์คลิปอัตโนมัติ” แทนครับ'
        );
        setExportStatus('error');
        return;
      }

      try {
        const displayOpts = {
          video: { frameRate: 30 },
          audio: false,
          preferCurrentTab: true,
        } as DisplayMediaStreamOptions;
        const stream = await navigator.mediaDevices.getDisplayMedia(displayOpts);
        screenStreamRef.current = stream;

        const mimeChoice = pickBestRecordingMimeType();
        const recorderOpts: MediaRecorderOptions = { videoBitsPerSecond: 4_800_000 };
        if (mimeChoice.mimeType) recorderOpts.mimeType = mimeChoice.mimeType;

        const recorder = new MediaRecorder(stream, recorderOpts);
        screenRecorderRef.current = recorder;
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        const startedAt = performance.now();
        setExportStatus('recording');
        setExportModalOpen(false);
        if (viewMode === 'card') setViewMode('desktop');

        const finishPromise = new Promise<Blob>((resolve) => {
          recorder.onstop = () => {
            resolve(new Blob(chunks, { type: mimeChoice.mimeType || 'video/webm' }));
          };
        });

        stream.getVideoTracks()[0]?.addEventListener('ended', () => {
          if (recorder.state !== 'inactive') recorder.stop();
        });

        recorder.start(250);
        // Reset current iframe to top and trigger automatic scrolling
        previewIframeRef.current?.contentWindow?.scrollTo({
          top: 0,
          behavior: 'instant' as ScrollBehavior,
        });
        setScrollSpeed(exportSpeed);
        setAutoAdvanceOnEnd(exportScope === 'all');
        setIsAutoScrolling(true);

        const waitForStop = async () => {
          const blob = await finishPromise;
          stream.getTracks().forEach((t) => t.stop());
          screenStreamRef.current = null;
          screenRecorderRef.current = null;
          setIsAutoScrolling(false);

          const filename = `prizefordice-${
            exportScope === 'all' ? 'all-pages' : currentSlide.id
          }.${mimeChoice.extension}`;
          const url = URL.createObjectURL(blob);
          setExportedClip({
            url,
            blob,
            filename,
            durationMs: performance.now() - startedAt,
            extension: mimeChoice.extension,
          });
          setExportStatus('done');
          setExportModalOpen(true);
          triggerBlobDownload(blob, filename);
        };
        void waitForStop();
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        setExportError(
          msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')
            ? 'เบราว์เซอร์หรือหน้าต่างพรีวิวไม่อนุญาตให้แชร์หน้าจอ — กรุณาเลือกโหมด “เรนเดอร์คลิปอัตโนมัติ” ซึ่งใช้งานได้ทันทีไม่ต้องขอสิทธิ์แชร์หน้าจอ'
            : 'ยกเลิกการแชร์หน้าจอ หรือไม่สามารถเริ่มอัดหน้าจอได้ กรุณาลองใช้โหมด “เรนเดอร์คลิปอัตโนมัติ” แทนครับ'
        );
        setExportStatus('error');
        setExportModalOpen(true);
      }
      return;
    }

    // Mode 1: Direct Canvas Auto-Scroll Video Renderer (works reliably inside iframes too)
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setExportStatus('recording');
    setExportProgress({
      phase: 'loading-page',
      slideIndex: 0,
      totalSlides: targetSlides.length,
      slideTitle: targetSlides[0]?.title || '',
      percent: 0,
      elapsedMs: 0,
    });

    try {
      const result = await renderSlidesToVideoBlob({
        slides: targetSlides,
        aspect: exportAspect,
        speed: exportSpeed,
        isDark,
        previewCanvasRef: exportPreviewCanvasRef.current,
        signal: controller.signal,
        shouldStopEarly: () => exportStopEarlyRef.current,
        onProgress: (prog) => setExportProgress(prog),
      });

      const filename = `prizefordice-${
        exportScope === 'all' ? 'all-pages' : currentSlide.id
      }-${exportAspect === 'mobile-9-16' ? 'mobile' : 'desktop'}.${result.extension}`;
      const url = URL.createObjectURL(result.blob);
      setExportedClip({
        url,
        blob: result.blob,
        filename,
        durationMs: result.durationMs,
        extension: result.extension,
      });
      setExportStatus('done');
      triggerBlobDownload(result.blob, filename);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setExportStatus('idle');
        setExportProgress(null);
      } else {
        setExportError(
          err instanceof Error && err.message
            ? err.message
            : 'เกิดข้อผิดพลาดระหว่างสร้างไฟล์คลิปวิดีโอ กรุณาลองใหม่อีกครั้ง'
        );
        setExportStatus('error');
      }
    } finally {
      exportAbortRef.current = null;
    }
  };

  const handleStopAndSaveRecording = () => {
    exportStopEarlyRef.current = true;
    if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') {
      screenRecorderRef.current.stop();
    }
  };

  const handleCancelRecording = () => {
    exportAbortRef.current?.abort();
    if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') {
      screenRecorderRef.current.onstop = null;
      screenRecorderRef.current.stop();
    }
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setIsAutoScrolling(false);
    setExportStatus('idle');
    setExportProgress(null);
  };

  const filteredDirectorySlides = useMemo(() => {
    if (directoryCategory === 'all') return PRESENTATION_SLIDES;
    return PRESENTATION_SLIDES.filter((s) => s.category === directoryCategory);
  }, [directoryCategory]);

  return (
    <div className="min-h-screen bg-[#F5F4FA] dark:bg-[#0B0A10] text-[#22212A] dark:text-[#F4F3F8] flex flex-col">
      {/* Top 3-Zone Presentation Bar */}
      <header className="h-15 px-4 sm:px-6 border-b border-[#E6E3EF] dark:border-[#242033] bg-white dark:bg-[#14121C] flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
        {/* Zone 1: Brand + Back */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToAdmin}
            className="h-9 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#4C485C] dark:text-[#CEC9DE] hover:border-[#6D4AFF] hover:text-[#6D4AFF] dark:hover:text-[#C5B6FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับ DevMODE</span>
          </button>
          <div className="hidden sm:flex items-center gap-2.5 min-w-0">
            <img
              src={resolveAppAssetUrl('/assets/aistudio/DevPurple_42de2637.png')}
              alt="PRIZE FOR DICE"
              className="w-7 h-7 rounded-lg object-cover shrink-0"
            />
            <span className="text-sm font-semibold tracking-tight whitespace-nowrap shrink-0">
              PRIZE FOR DICE Showcase
            </span>
          </div>
        </div>

        {/* Zone 2: Progress & Unlimited Pace Readout */}
        <div className="hidden md:flex items-center gap-3 text-xs text-[#6F6B7E] dark:text-[#A19DB2] whitespace-nowrap">
          <span className="font-mono font-semibold text-[#22212A] dark:text-[#F4F3F8] tabular-nums">
            {String(currentIndex + 1).padStart(2, '0')} / {PRESENTATION_SLIDES.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>ไม่จำกัดเวลา</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[220px]">เฉพาะแอดมิน ({adminUser?.role})</span>
        </div>

        {/* Zone 3: Presenter Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setNotesPanelOpen((v) => !v)}
            aria-label={notesPanelOpen ? 'ซ่อนแผงข้อมูลและโน้ต' : 'แสดงแผงข้อมูลและโน้ต'}
            title="สลับแผงข้อมูลสไลด์"
            className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              notesPanelOpen
                ? 'border-[#6D4AFF]/50 bg-[#F4F0FF] dark:bg-[#231B3B] text-[#4930A8] dark:text-[#DFD5FF]'
                : 'border-[#E6E3EF] dark:border-[#282438] text-[#5C586C] dark:text-[#AEA8C2] hover:border-[#6D4AFF]'
            }`}
          >
            {notesPanelOpen ? (
              <PanelLeftClose className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">ข้อมูลสไลด์</span>
          </button>

          <button
            type="button"
            onClick={() => setDirectoryOpen(true)}
            className="h-9 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#4C485C] dark:text-[#CEC9DE] hover:border-[#6D4AFF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
            <span>ทุกหน้า ({PRESENTATION_SLIDES.length})</span>
          </button>

          <button
            type="button"
            onClick={toggleBrowserFullscreen}
            aria-label={isFullscreen ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ'}
            title="เต็มจอ (F)"
            className="w-9 h-9 rounded-lg border border-[#E6E3EF] dark:border-[#282438] inline-flex items-center justify-center text-[#6F6B7E] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
            className="w-9 h-9 rounded-lg border border-[#E6E3EF] dark:border-[#282438] inline-flex items-center justify-center text-[#6F6B7E] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Presentation Stage */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Slide Narrative & Presenter Notes Panel */}
        {notesPanelOpen && (
          <aside className="w-full lg:w-[370px] xl:w-[400px] border-b lg:border-b-0 lg:border-r border-[#E6E3EF] dark:border-[#242033] bg-white dark:bg-[#14121C] flex flex-col shrink-0 lg:overflow-y-auto">
            <div className="p-5 sm:p-6 space-y-5 flex-1">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#6D4AFF] dark:text-[#B9A7FF]">
                  <span>
                    {String(currentSlide.order).padStart(2, '0')}. {currentSlide.category}
                  </span>
                  {currentStatLabel && (
                    <span className="text-[#777584] dark:text-[#A19DB2] tabular-nums">
                      {currentStatLabel}
                    </span>
                  )}
                </div>

                <h1 className="text-xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8] [text-wrap:balance]">
                  {currentSlide.title}
                </h1>
                <p className="text-xs text-[#6F6B7E] dark:text-[#A19DB2] leading-relaxed">
                  {currentSlide.subtitle}
                </p>

                <div className="pt-1 flex items-center gap-2 text-xs font-mono text-[#4930A8] dark:text-[#C8B9FF]">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{activeRoutePath}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] space-y-2">
                <h2 className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                  คำอธิบายหน้านี้
                </h2>
                <p className="text-xs text-[#5B566E] dark:text-[#B4AFC8] leading-relaxed">
                  {currentSlide.summary}
                </p>
              </div>

              <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] space-y-2.5">
                <h2 className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                  จุดเด่นสำหรับนำเสนอ
                </h2>
                <ul className="space-y-2">
                  {currentSlide.highlights.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-xs text-[#4C485C] dark:text-[#CEC9DE] leading-relaxed"
                    >
                      <span className="font-mono text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0 tabular-nums mt-0.5">
                        0{idx + 1}.
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="presenter-note-input"
                    className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]"
                  >
                    โน้ตผู้บรรยาย (บันทึกในเครื่อง)
                  </label>
                  <span className="text-[11px] text-[#8E88A6]">Auto-saved</span>
                </div>
                <textarea
                  id="presenter-note-input"
                  rows={3}
                  value={presenterNotes[currentSlide.id] ?? ''}
                  onChange={(e) => updateSlideNote(currentSlide.id, e.target.value)}
                  placeholder={currentSlide.audienceNote}
                  className="w-full p-3 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#282438] text-xs text-[#22212A] dark:text-[#F4F3F8] placeholder:text-[#9A95AC] focus:outline-none focus:border-[#6D4AFF] resize-y"
                />
              </div>
            </div>
          </aside>
        )}

        {/* Right Presentation Viewport Canvas */}
        <main className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 gap-4">
          {/* Viewport Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438]">
              <button
                type="button"
                onClick={() => setViewMode('desktop')}
                className={`h-8 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'desktop'
                    ? 'bg-[#6D4AFF] text-white'
                    : 'text-[#645F78] dark:text-[#A49EB8] hover:text-[#22212A] dark:hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>หน้าเว็บจริง (Desktop)</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('mobile')}
                className={`h-8 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'mobile'
                    ? 'bg-[#6D4AFF] text-white'
                    : 'text-[#645F78] dark:text-[#A49EB8] hover:text-[#22212A] dark:hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>มุมมองมือถือ</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('card')}
                className={`h-8 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'card'
                    ? 'bg-[#6D4AFF] text-white'
                    : 'text-[#645F78] dark:text-[#A49EB8] hover:text-[#22212A] dark:hover:text-white'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                <span>การ์ดพรีเซนต์</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {currentSlide.id === 'legal' && (
                <div className="flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438]">
                  {(
                    [
                      { path: '/terms', label: 'Terms' },
                      { path: '/privacy', label: 'Privacy' },
                      { path: '/disclaimer', label: 'Disclaimer' },
                      { path: '/copyright', label: 'Copyright' },
                    ] as const
                  ).map((doc) => (
                    <button
                      key={doc.path}
                      type="button"
                      onClick={() => setLegalPreviewPath(doc.path)}
                      className={`h-7 px-2.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        legalPreviewPath === doc.path
                          ? 'bg-[#F1ECFF] dark:bg-[#241D3D] text-[#4930A8] dark:text-[#DFD5FF]'
                          : 'text-[#777584] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-white'
                      }`}
                    >
                      {doc.label}
                    </button>
                  ))}
                </div>
              )}

              {viewMode !== 'card' && (
                <button
                  type="button"
                  onClick={() => setIframeRefreshKey((k) => k + 1)}
                  className="h-9 px-3 rounded-lg bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#5C586C] dark:text-[#CEC9DE] hover:border-[#6D4AFF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>โหลดเฟรมใหม่</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setExportStatus(exportedClip ? 'done' : 'idle');
                  setExportError(null);
                  setExportModalOpen(true);
                }}
                className="h-9 px-3.5 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                <span>ดาวน์โหลดเป็นคลิป</span>
              </button>

              <a
                href={activeRoutePath}
                target="_blank"
                rel="noreferrer"
                className="h-9 px-3.5 rounded-lg bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <span>เปิดหน้าจริงแท็บใหม่</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Auto-Scroll Playback Bar (when live iframe preview is visible) */}
          {viewMode !== 'card' && (
            <div className="rounded-xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAutoScrolling((v) => !v)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isAutoScrolling
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : 'bg-[#F1ECFF] dark:bg-[#231C3A] text-[#4930A8] dark:text-[#DFD5FF] hover:bg-[#E4DAFF] dark:hover:bg-[#2D234A]'
                  }`}
                >
                  {isAutoScrolling ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>หยุดเลื่อนอัตโนมัติ</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>เลื่อนหน้าลงอัตโนมัติ</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleResetScrollTop}
                  title="เลื่อนกลับด้านบนสุดของหน้า"
                  className="h-8 px-2.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs text-[#5C586C] dark:text-[#AEA8C2] hover:border-[#6D4AFF] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">บนสุด</span>
                </button>

                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#F6F5FA] dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#242033]">
                  {(
                    [
                      { id: 'slow', label: 'ช้า' },
                      { id: 'normal', label: 'ปกติ' },
                      { id: 'fast', label: 'เร็ว' },
                    ] as const
                  ).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setScrollSpeed(sp.id)}
                      className={`h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        scrollSpeed === sp.id
                          ? 'bg-white dark:bg-[#231C3A] text-[#4930A8] dark:text-[#DFD5FF] shadow-xs'
                          : 'text-[#777584] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-white'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 text-[#5C586C] dark:text-[#AEA8C2] cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={autoAdvanceOnEnd}
                    onChange={(e) => setAutoAdvanceOnEnd(e.target.checked)}
                    className="rounded border-[#C8C3D9] accent-[#6D4AFF]"
                  />
                  <span>สุดหน้าแล้วไปหน้าถัดไป</span>
                </label>

                <span className="font-mono text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums whitespace-nowrap">
                  {scrollProgressPct}%
                </span>
              </div>
            </div>
          )}

          {/* Screen-capture active floating bar */}
          {exportStatus === 'recording' && exportEngine === 'screen-capture' && (
            <div className="rounded-xl border border-[#6D4AFF] bg-[#F4F0FF] dark:bg-[#1E1736] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#4930A8] dark:text-[#DFD5FF]">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>กำลังบันทึกหน้าจอแท็บพร้อมเลื่อนอัตโนมัติ...</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleStopAndSaveRecording}
                  className="h-8 px-3 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                  <span>หยุดและดาวน์โหลดคลิป</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelRecording}
                  className="h-8 px-3 rounded-lg border border-[#D8CEF5] dark:border-[#392F60] text-xs text-[#5C586C] dark:text-[#AEA8C2] cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
          )}

          {/* Stage Display Area */}
          <div className="flex-1 min-h-[460px] rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] overflow-hidden flex flex-col">
            {viewMode === 'desktop' && (
              <>
                <div className="h-10 px-4 border-b border-[#ECE9F4] dark:border-[#262236] bg-[#FAF9FD] dark:bg-[#181523] flex items-center justify-between gap-4 shrink-0">
                  <div className="flex items-center gap-2 min-w-0 text-xs text-[#6F6B7E] dark:text-[#A19DB2]">
                    <SlideIcon className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0" />
                    <span className="font-mono truncate">prizefordice.com{activeRoutePath}</span>
                  </div>
                  <span className="text-[11px] text-[#8E88A6] whitespace-nowrap shrink-0">
                    Live Interactive Preview · โต้ตอบและเลื่อนหน้าเว็บได้จริง
                  </span>
                </div>
                <div className="flex-1 relative bg-[#F8F7FC] dark:bg-[#0D0C12] min-h-[440px]">
                  <iframe
                    ref={previewIframeRef}
                    key={`${activeRoutePath}-${iframeRefreshKey}`}
                    src={activeRoutePath}
                    onLoad={() => {
                      setScrollProgressPct(0);
                      const win = previewIframeRef.current?.contentWindow;
                      if (win) {
                        win.addEventListener('scroll', handleIframeScrollSync, { passive: true });
                      }
                    }}
                    title={`พรีวิวหน้า ${currentSlide.title}`}
                    className="w-full h-full min-h-[460px] border-0 bg-white dark:bg-[#0D0C12]"
                  />
                </div>
              </>
            )}

            {viewMode === 'mobile' && (
              <div className="flex-1 bg-[#F2F0F8] dark:bg-[#0F0D16] p-4 sm:p-6 flex items-center justify-center overflow-auto">
                <div className="w-[390px] max-w-full h-[720px] max-h-[75vh] rounded-[28px] border-[6px] border-[#22212A] dark:border-[#342F49] bg-white dark:bg-[#0D0C12] overflow-hidden shadow-xl flex flex-col">
                  <div className="h-8 px-4 bg-[#FAF9FD] dark:bg-[#14121C] border-b border-[#ECE9F4] dark:border-[#262236] flex items-center justify-between text-[11px] font-mono text-[#777584] dark:text-[#A19DB2] shrink-0">
                    <span className="truncate">{activeRoutePath}</span>
                    <span>390px</span>
                  </div>
                  <iframe
                    ref={previewIframeRef}
                    key={`mobile-${activeRoutePath}-${iframeRefreshKey}`}
                    src={activeRoutePath}
                    onLoad={() => {
                      setScrollProgressPct(0);
                      const win = previewIframeRef.current?.contentWindow;
                      if (win) {
                        win.addEventListener('scroll', handleIframeScrollSync, { passive: true });
                      }
                    }}
                    title={`พรีวิวมือถือ ${currentSlide.title}`}
                    className="w-full flex-1 border-0 bg-white dark:bg-[#0D0C12]"
                  />
                </div>
              </div>
            )}

            {viewMode === 'card' && (
              <div className="flex-1 p-6 sm:p-10 lg:p-14 flex flex-col justify-between gap-8 overflow-y-auto">
                <div className="max-w-3xl space-y-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6D4AFF] dark:text-[#B9A7FF] font-medium">
                    <span>
                      สไลด์ที่ {String(currentSlide.order).padStart(2, '0')} จาก{' '}
                      {PRESENTATION_SLIDES.length}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{currentSlide.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{activeRoutePath}</span>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] dark:bg-[#241D3D] text-[#6D4AFF] dark:text-[#C5B6FF] flex items-center justify-center shrink-0">
                      <SlideIcon className="w-6 h-6" />
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8] [text-wrap:balance]">
                        {currentSlide.title}
                      </h2>
                      <p className="text-sm sm:text-base text-[#6F6B7E] dark:text-[#A19DB2]">
                        {currentSlide.subtitle}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm sm:text-base text-[#3D394C] dark:text-[#D9D4EA] leading-relaxed max-w-2xl">
                    {currentSlide.summary}
                  </p>

                  <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] grid grid-cols-1 gap-3">
                    {currentSlide.highlights.map((hl, idx) => (
                      <div key={idx} className="flex items-start gap-3 text-sm text-[#22212A] dark:text-[#F4F3F8]">
                        <span className="font-mono font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{hl}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 border-t border-[#ECE9F4] dark:border-[#262236] flex flex-wrap items-center justify-between gap-4 text-xs text-[#777584] dark:text-[#A19DB2]">
                  <div>
                    <span className="font-medium text-[#22212A] dark:text-[#F4F3F8]">
                      จุดประสงค์การนำเสนอ:{' '}
                    </span>
                    <span>{currentSlide.audienceNote}</span>
                  </div>
                  {currentStatLabel && (
                    <span className="font-mono font-semibold text-[#6D4AFF] dark:text-[#C5B6FF] tabular-nums">
                      ข้อมูลจริงในระบบ: {currentStatLabel}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Presenter Navigation Dock */}
          <div className="rounded-xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] px-4 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                disabled={currentIndex === 0}
                className="h-9 px-3.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#22212A] dark:text-[#F4F3F8] hover:border-[#6D4AFF] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>หน้าก่อนหน้า</span>
              </button>

              <button
                type="button"
                onClick={goNext}
                disabled={currentIndex >= PRESENTATION_SLIDES.length - 1}
                className="h-9 px-4 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>หน้าถัดไป</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Interactive Slide Progress Bar */}
            <div className="flex-1 min-w-[180px] flex items-center gap-3">
              <div className="flex-1 h-2 rounded-full bg-[#ECE9F4] dark:bg-[#242033] overflow-hidden">
                <div
                  className="h-full bg-[#6D4AFF] dark:bg-[#8B6EFF] transition-[width] duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-xs font-mono font-semibold text-[#5B566E] dark:text-[#B4AFC8] tabular-nums whitespace-nowrap shrink-0">
                {currentIndex + 1} / {PRESENTATION_SLIDES.length}
              </span>
            </div>

            <div className="hidden xl:flex items-center gap-2 text-[11px] text-[#8E88A6] whitespace-nowrap shrink-0">
              <span>คีย์ลัด: ← / → เปลี่ยนหน้า</span>
              <span aria-hidden="true">·</span>
              <span>G ดูทุกหน้า</span>
              <span aria-hidden="true">·</span>
              <span>F เต็มจอ</span>
              <span aria-hidden="true">·</span>
              <span>ไม่จำกัดเวลา</span>
            </div>
          </div>
        </main>
      </div>

      {/* All Pages Slide Directory Overlay */}
      {directoryOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setDirectoryOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="สารบัญหน้าเว็บไซต์ทั้งหมดสำหรับพรีเซนต์"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[88vh] rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#ECE9F4] dark:border-[#262236] flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2 className="text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
                  สารบัญหน้าเว็บไซต์ทั้งหมด ({PRESENTATION_SLIDES.length} หน้า)
                </h2>
                <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                  เลือกหน้าที่ต้องการนำเสนอได้ทันที · ดูได้เฉพาะแอดมินและไม่จำกัดเวลา
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDirectoryOpen(false)}
                aria-label="ปิดสารบัญ"
                className="w-9 h-9 rounded-lg border border-[#E6E3EF] dark:border-[#282438] inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-2.5 border-b border-[#ECE9F4] dark:border-[#262236] bg-[#FAF9FD] dark:bg-[#110F18] flex items-center gap-1.5 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setDirectoryCategory('all')}
                className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  directoryCategory === 'all'
                    ? 'bg-[#6D4AFF] text-white'
                    : 'text-[#645F78] dark:text-[#A49EB8] hover:bg-[#EFEBF8] dark:hover:bg-[#1E1A2D]'
                }`}
              >
                ทุกหมวด ({PRESENTATION_SLIDES.length})
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDirectoryCategory(cat)}
                  className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    directoryCategory === cat
                      ? 'bg-[#6D4AFF] text-white'
                      : 'text-[#645F78] dark:text-[#A49EB8] hover:bg-[#EFEBF8] dark:hover:bg-[#1E1A2D]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredDirectorySlides.map((slide) => {
                const idx = PRESENTATION_SLIDES.findIndex((s) => s.id === slide.id);
                const isSelected = idx === currentIndex;
                const Icon = slide.icon;

                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => {
                      goToIndex(idx);
                      setDirectoryOpen(false);
                    }}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                      isSelected
                        ? 'bg-[#F4F0FF] dark:bg-[#231C3A] border-[#6D4AFF]'
                        : 'bg-white dark:bg-[#181523] border-[#E6E3EF] dark:border-[#282438] hover:border-[#6D4AFF]/60 hover:bg-[#FAF9FD] dark:hover:bg-[#1D192B]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isSelected
                          ? 'text-[#6D4AFF] dark:text-[#B9A7FF]'
                          : 'text-[#777584] dark:text-[#A19DB2]'
                      }`}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                          {String(slide.order).padStart(2, '0')} · {slide.routePath}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] truncate">
                        {slide.title}
                      </p>
                      <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] line-clamp-2 leading-relaxed">
                        {slide.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* Video Clip Export Studio Modal */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => {
            if (exportStatus !== 'recording') setExportModalOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="ดาวน์โหลดคลิปวิดีโอพรีเซนต์เว็บไซต์"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-5 py-4 border-b border-[#ECE9F4] dark:border-[#262236] flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F1ECFF] dark:bg-[#231C3A] text-[#6D4AFF] dark:text-[#C5B6FF] flex items-center justify-center shrink-0">
                  <Film className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    สร้างและดาวน์โหลดคลิปเลื่อนดูหน้าเว็บอัตโนมัติ
                  </h2>
                  <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                    บันทึกหน้าเว็บพร้อมเลื่อนลงอัตโนมัติจากบนลงล่างเป็นไฟล์วิดีโอ (.webm / .mp4)
                  </p>
                </div>
              </div>
              {exportStatus !== 'recording' && (
                <button
                  type="button"
                  onClick={() => setExportModalOpen(false)}
                  aria-label="ปิดหน้าต่างสร้างคลิป"
                  className="w-8 h-8 rounded-lg border border-[#E6E3EF] dark:border-[#282438] inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {exportStatus === 'recording' ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#0D0C12] overflow-hidden flex items-center justify-center">
                    <canvas
                      ref={exportPreviewCanvasRef}
                      className="max-w-full max-h-[320px] w-auto h-auto object-contain"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                        {exportProgress?.phase === 'loading-page'
                          ? `กำลังโหลดหน้า: ${exportProgress.slideTitle}`
                          : exportProgress?.phase === 'capturing'
                            ? `กำลังจัดเตรียมภาพหน้าเว็บ: ${exportProgress.slideTitle}`
                            : exportProgress?.phase === 'finalizing'
                              ? 'กำลังเข้ารหัสไฟล์วิดีโอ...'
                              : `กำลังเลื่อนบันทึกคลิป: ${exportProgress?.slideTitle || ''}`}
                      </span>
                      <span className="font-mono font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                        {exportProgress ? `${exportProgress.percent}%` : '0%'}
                      </span>
                    </div>

                    <div className="h-2.5 rounded-full bg-[#ECE9F4] dark:bg-[#242033] overflow-hidden">
                      <div
                        className="h-full bg-[#6D4AFF] dark:bg-[#8B6EFF] transition-[width] duration-200"
                        style={{ width: `${exportProgress?.percent ?? 0}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#777584] dark:text-[#A19DB2] tabular-nums">
                      <span>
                        สไลด์ {(exportProgress?.slideIndex ?? 0) + 1} /{' '}
                        {exportProgress?.totalSlides ?? 1}
                      </span>
                      <span>
                        เวลาที่ผ่านไป {Math.round((exportProgress?.elapsedMs ?? 0) / 1000)} วินาที
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleCancelRecording}
                      className="h-9 px-3.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#6A6778] dark:text-[#A5A0B8] hover:text-red-500 cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      onClick={handleStopAndSaveRecording}
                      className="h-9 px-4 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>หยุดและบันทึกคลิปเลย</span>
                    </button>
                  </div>
                </div>
              ) : exportStatus === 'done' && exportedClip ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#0D0C12] overflow-hidden flex items-center justify-center">
                    <video
                      src={exportedClip.url}
                      controls
                      autoPlay
                      muted
                      playsInline
                      className="w-full max-h-[340px] object-contain"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6F6B7E] dark:text-[#A19DB2]">
                    <span className="font-mono truncate">{exportedClip.filename}</span>
                    <span className="tabular-nums">
                      ขนาด {(exportedClip.blob.size / (1024 * 1024)).toFixed(2)} MB ·{' '}
                      {Math.max(1, Math.round(exportedClip.durationMs / 1000))} วินาที
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECE9F4] dark:border-[#262236]">
                    <button
                      type="button"
                      onClick={() => {
                        clearPreviousClip();
                        setExportStatus('idle');
                      }}
                      className="h-9 px-3.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#4C485C] dark:text-[#CEC9DE] hover:border-[#6D4AFF] cursor-pointer"
                    >
                      ตั้งค่าและบันทึกคลิปใหม่
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerBlobDownload(exportedClip.blob, exportedClip.filename)}
                      className="h-9 px-4 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ดาวน์โหลดคลิป (.{exportedClip.extension})</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {exportStatus === 'error' && exportError && (
                    <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                      {exportError}
                    </div>
                  )}

                  {/* Scope */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                      1. เลือกขอบเขตหน้าที่ต้องการบันทึก
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setExportScope('current')}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          exportScope === 'current'
                            ? 'bg-[#F4F0FF] dark:bg-[#231C3A] border-[#6D4AFF]'
                            : 'border-[#E6E3EF] dark:border-[#282438] hover:border-[#6D4AFF]/50'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                          เฉพาะหน้าปัจจุบัน
                        </p>
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate mt-0.5">
                          {currentSlide.title} ({activeRoutePath})
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExportScope('all')}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          exportScope === 'all'
                            ? 'bg-[#F4F0FF] dark:bg-[#231C3A] border-[#6D4AFF]'
                            : 'border-[#E6E3EF] dark:border-[#282438] hover:border-[#6D4AFF]/50'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                          ทุกหน้าต่อเนื่อง ({PRESENTATION_SLIDES.length} หน้า)
                        </p>
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] mt-0.5">
                          ไล่เปิดและเลื่อนลงดูครบทุกหน้าในคลิปเดียว
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Capture Engine */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                      2. วิธีการบันทึกคลิป
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setExportEngine('canvas-auto')}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          exportEngine === 'canvas-auto'
                            ? 'bg-[#F4F0FF] dark:bg-[#231C3A] border-[#6D4AFF]'
                            : 'border-[#E6E3EF] dark:border-[#282438] hover:border-[#6D4AFF]/50'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                          เรนเดอร์คลิปอัตโนมัติ (แนะนำ)
                        </p>
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] mt-0.5">
                          สร้างไฟล์คลิปพร้อมเลื่อนหน้าเว็บให้ทันทีโดยไม่ต้องกดแชร์หน้าจอ
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExportEngine('screen-capture')}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          exportEngine === 'screen-capture'
                            ? 'bg-[#F4F0FF] dark:bg-[#231C3A] border-[#6D4AFF]'
                            : 'border-[#E6E3EF] dark:border-[#282438] hover:border-[#6D4AFF]/50'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                          บันทึกหน้าจอแท็บจริง (Screen Capture)
                        </p>
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] mt-0.5">
                          อัดหน้าจอเบราว์เซอร์จริงพร้อมแอนิเมชัน 3D (ต้องเปิดสิทธิ์แชร์แท็บ)
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Aspect & Speed */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {exportEngine === 'canvas-auto' && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                          3. สัดส่วนคลิปวิดีโอ
                        </p>
                        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F6F5FA] dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#242033]">
                          <button
                            type="button"
                            onClick={() => setExportAspect('desktop-16-9')}
                            className={`flex-1 h-8 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              exportAspect === 'desktop-16-9'
                                ? 'bg-white dark:bg-[#231C3A] text-[#4930A8] dark:text-[#DFD5FF] shadow-xs'
                                : 'text-[#777584] dark:text-[#A19DB2]'
                            }`}
                          >
                            16:9 แนวนอน
                          </button>
                          <button
                            type="button"
                            onClick={() => setExportAspect('mobile-9-16')}
                            className={`flex-1 h-8 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              exportAspect === 'mobile-9-16'
                                ? 'bg-white dark:bg-[#231C3A] text-[#4930A8] dark:text-[#DFD5FF] shadow-xs'
                                : 'text-[#777584] dark:text-[#A19DB2]'
                            }`}
                          >
                            9:16 มือถือ
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                        {exportEngine === 'canvas-auto' ? '4. ความเร็วการเลื่อน' : '3. ความเร็วการเลื่อน'}
                      </p>
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F6F5FA] dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#242033]">
                        {(
                          [
                            { id: 'slow', label: 'ช้า' },
                            { id: 'normal', label: 'ปกติ' },
                            { id: 'fast', label: 'เร็ว' },
                          ] as const
                        ).map((sp) => (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => setExportSpeed(sp.id)}
                            className={`flex-1 h-8 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              exportSpeed === sp.id
                                ? 'bg-white dark:bg-[#231C3A] text-[#4930A8] dark:text-[#DFD5FF] shadow-xs'
                                : 'text-[#777584] dark:text-[#A19DB2]'
                            }`}
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#ECE9F4] dark:border-[#262236]">
                    <button
                      type="button"
                      onClick={() => setExportModalOpen(false)}
                      className="h-9 px-3.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#6A6778] dark:text-[#A5A0B8] cursor-pointer"
                    >
                      ปิด
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartVideoExport()}
                      className="h-9 px-4 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>เริ่มบันทึกและดาวน์โหลดคลิป</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
