import { AlertCircle, ArrowLeft, Copyright, ExternalLink, Mail, Scale, Shield } from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';
import { DicePrismStrip } from './DiceMark';
import { PageCustomBlocks } from './PageCustomBlocks';

export type LegalDocType = 'terms' | 'privacy' | 'disclaimer' | 'copyright';

interface LegalSectionItem {
  id: string;
  number: string;
  title: string;
  paragraphs?: string[];
  bullets?: Array<{ lead?: string; text: string }>;
}

interface LegalDocumentPageProps {
  docType: LegalDocType;
  onNavigate: (path: string) => void;
}

const TERMS_SECTIONS_TH: LegalSectionItem[] = [
  {
    id: 'terms-1',
    number: '01',
    title: 'ข้อกำหนดทั่วไป',
    paragraphs: [
      'การเข้าถึงและใช้งานเว็บไซต์ PRIZEFORDICE.COM ถือว่าผู้ใช้งานยอมรับข้อกำหนดและเงื่อนไขการใช้งานที่ระบุไว้ในเอกสารฉบับนี้ หากผู้ใช้งานไม่ยอมรับข้อกำหนดดังกล่าว โปรดหยุดการใช้งานเว็บไซต์',
    ],
  },
  {
    id: 'terms-2',
    number: '02',
    title: 'เกี่ยวกับเว็บไซต์',
    paragraphs: [
      'PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับที่จัดทำขึ้นโดยแฟนคลับ เพื่อรวบรวม เผยแพร่ และนำเสนอข่าวสาร ตารางงาน ภาพถ่าย วิดีโอ ข้อมูล และเนื้อหาอื่น ๆ ที่เกี่ยวข้องกับ DICE เพื่อวัตถุประสงค์ในการสนับสนุนศิลปินและเผยแพร่ข้อมูลแก่แฟนคลับ',
      'เว็บไซต์นี้เป็นเว็บไซต์อิสระ ไม่ได้เป็นเว็บไซต์ทางการ ไม่ได้อยู่ภายใต้การดูแล ไม่ได้รับการสนับสนุน และไม่มีความเกี่ยวข้องอย่างเป็นทางการกับศิลปิน DICE ผู้จัดการ ค่ายเพลง บริษัทต้นสังกัด หรือองค์กรที่เกี่ยวข้อง',
    ],
  },
  {
    id: 'terms-3',
    number: '03',
    title: 'เนื้อหาบนเว็บไซต์',
    paragraphs: [
      'เนื้อหาบนเว็บไซต์อาจประกอบด้วยข่าวสาร ตารางงาน รูปภาพ วิดีโอ บทความ กราฟิก ลิงก์ และข้อมูลอื่น ๆ ที่รวบรวมจากแหล่งข้อมูลสาธารณะ หรือจัดทำขึ้นโดยผู้ดูแลเว็บไซต์และผู้ร่วมสนับสนุน',
      'เว็บไซต์พยายามนำเสนอข้อมูลที่ถูกต้องและเป็นปัจจุบัน อย่างไรก็ตาม ไม่สามารถรับประกันได้ว่าข้อมูลทั้งหมดจะถูกต้อง ครบถ้วน หรือได้รับการปรับปรุงทันเวลา',
      'ผู้ดูแลเว็บไซต์ขอสงวนสิทธิ์ในการแก้ไข ปรับปรุง เพิ่มเติม หรือลบเนื้อหาโดยไม่จำเป็นต้องแจ้งให้ทราบล่วงหน้า',
    ],
  },
  {
    id: 'terms-4',
    number: '04',
    title: 'ลิขสิทธิ์และทรัพย์สินทางปัญญา',
    paragraphs: [
      'ชื่อศิลปิน เครื่องหมายการค้า โลโก้ ภาพถ่าย วิดีโอ และเนื้อหาที่มีลิขสิทธิ์อื่น ๆ เป็นทรัพย์สินของเจ้าของลิขสิทธิ์ ผู้สร้างสรรค์ ช่างภาพ หน่วยงาน หรือผู้ถือสิทธิ์ที่เกี่ยวข้อง เว้นแต่จะระบุไว้เป็นอย่างอื่น',
      'PRIZEFORDICE.COM ไม่ได้อ้างสิทธิ์ความเป็นเจ้าของในเนื้อหาของบุคคลที่สามที่ปรากฏบนเว็บไซต์',
      'เนื้อหาที่เว็บไซต์จัดทำขึ้นเอง เช่น งานกราฟิก การออกแบบเว็บไซต์ รูปแบบการจัดวาง และบทความต้นฉบับ ห้ามนำไปทำซ้ำ ดัดแปลง เผยแพร่ต่อ หรือใช้เพื่อวัตถุประสงค์ทางการค้าโดยไม่ได้รับอนุญาต',
      'หากเจ้าของลิขสิทธิ์หรือผู้ถือสิทธิ์มีข้อกังวลเกี่ยวกับเนื้อหาที่เผยแพร่บนเว็บไซต์ สามารถติดต่อผู้ดูแลเพื่อขอให้ตรวจสอบ แก้ไข หรือพิจารณานำเนื้อหาออกตามความเหมาะสม',
    ],
  },
  {
    id: 'terms-5',
    number: '05',
    title: 'ข้อปฏิบัติในการใช้งานเว็บไซต์',
    paragraphs: ['ผู้ใช้งานตกลงที่จะไม่ดำเนินการดังต่อไปนี้'],
    bullets: [
      { text: 'ใช้เว็บไซต์เพื่อกระทำการที่ผิดกฎหมายหรือขัดต่อข้อกำหนดที่เกี่ยวข้อง' },
      { text: 'พยายามเข้าถึงระบบ ข้อมูล หรือบัญชีของผู้อื่นโดยไม่ได้รับอนุญาต' },
      { text: 'กระทำการที่ส่งผลกระทบต่อความปลอดภัย ประสิทธิภาพ หรือการทำงานของเว็บไซต์' },
      { text: 'เผยแพร่ ส่ง หรืออัปโหลดโปรแกรมที่เป็นอันตรายหรือเนื้อหาที่ก่อให้เกิดความเสียหาย' },
      { text: 'แอบอ้างเป็นบุคคลอื่น หรือใช้ข้อมูลเพื่อทำให้ผู้อื่นเข้าใจผิด' },
      { text: 'นำเนื้อหาของเว็บไซต์ไปใช้ในเชิงพาณิชย์โดยไม่ได้รับอนุญาต' },
    ],
  },
  {
    id: 'terms-6',
    number: '06',
    title: 'ลิงก์ไปยังเว็บไซต์ภายนอก',
    paragraphs: [
      'เว็บไซต์อาจมีลิงก์ไปยังเว็บไซต์ แพลตฟอร์มโซเชียลมีเดีย หรือบริการของบุคคลที่สาม เพื่ออำนวยความสะดวกแก่ผู้ใช้งาน',
      'PRIZEFORDICE.COM ไม่มีส่วนรับผิดชอบต่อเนื้อหา นโยบาย ความปลอดภัย หรือแนวทางการดำเนินงานของเว็บไซต์ภายนอกดังกล่าว ผู้ใช้งานควรศึกษาข้อกำหนดและนโยบายของเว็บไซต์นั้นก่อนใช้งาน',
    ],
  },
  {
    id: 'terms-7',
    number: '07',
    title: 'ข้อจำกัดและการปฏิเสธความรับผิด',
    paragraphs: [
      'PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับอิสระ ข้อมูลและเนื้อหาที่เผยแพร่จัดทำขึ้นเพื่อการให้ข้อมูลและการสนับสนุนศิลปินเท่านั้น',
      'เว็บไซต์ไม่รับประกันความถูกต้อง ความสมบูรณ์ ความพร้อมใช้งาน หรือความต่อเนื่องของการให้บริการ รวมถึงเนื้อหาและข้อมูลที่เผยแพร่',
    ],
  },
  {
    id: 'terms-8',
    number: '08',
    title: 'ข้อจำกัดความรับผิด',
    paragraphs: [
      'PRIZEFORDICE.COM จะไม่รับผิดชอบต่อความเสียหายใด ๆ ที่เกิดขึ้นโดยตรงหรือโดยอ้อมจากการใช้งานเว็บไซต์ การไม่สามารถใช้งานเว็บไซต์ หรือการใช้ข้อมูลและเนื้อหาจากเว็บไซต์ภายนอก ทั้งนี้ ภายใต้ขอบเขตที่กฎหมายอนุญาต',
    ],
  },
  {
    id: 'terms-9',
    number: '09',
    title: 'การเปลี่ยนแปลงข้อกำหนด',
    paragraphs: [
      'ผู้ดูแลเว็บไซต์ขอสงวนสิทธิ์ในการปรับปรุง เปลี่ยนแปลง หรือแก้ไขข้อกำหนดการใช้งานฉบับนี้ได้ตามความเหมาะสม โดยจะเผยแพร่ข้อกำหนดฉบับปรับปรุงบนเว็บไซต์ พร้อมระบุวันที่ปรับปรุงล่าสุด',
    ],
  },
  {
    id: 'terms-10',
    number: '10',
    title: 'ติดต่อผู้ดูแลเว็บไซต์',
    paragraphs: [
      'หากมีข้อสงสัย ข้อเสนอแนะ หรือประสงค์แจ้งเกี่ยวกับเนื้อหาบนเว็บไซต์ สามารถติดต่อ PRIZEFORDICE.COM ผ่านช่องทางติดต่อหรือบัญชีโซเชียลมีเดียของเว็บไซต์',
    ],
  },
];

const TERMS_SECTIONS_EN: LegalSectionItem[] = [
  {
    id: 'terms-1',
    number: '01',
    title: 'Acceptance of Terms',
    paragraphs: [
      'By accessing or using PRIZEFORDICE.COM, you agree to comply with these Terms of Service. If you do not agree with these terms, please discontinue using the website.',
    ],
  },
  {
    id: 'terms-2',
    number: '02',
    title: 'About PRIZEFORDICE.COM',
    paragraphs: [
      'PRIZEFORDICE.COM is an independent fan-made website created to share news, schedules, photographs, videos, updates, and other information related to DICE.',
      'PRIZEFORDICE.COM is not affiliated with, endorsed by, sponsored by, or officially associated with DICE, their management, record label, or any related organization.',
      'This website is created and maintained by fans for informational and fan community purposes only.',
    ],
  },
  {
    id: 'terms-3',
    number: '03',
    title: 'Website Content',
    paragraphs: [
      'The content published on PRIZEFORDICE.COM may include news, event schedules, photographs, videos, graphics, links, and other materials collected from publicly available sources or contributed by fans.',
      'We strive to provide accurate and up-to-date information, but we do not guarantee that all content is complete, accurate, or current.',
      'Information may be updated, corrected, or removed at any time without prior notice.',
    ],
  },
  {
    id: 'terms-4',
    number: '04',
    title: 'Intellectual Property',
    paragraphs: [
      'All trademarks, names, logos, photographs, videos, and other copyrighted materials belong to their respective owners, creators, photographers, agencies, or rights holders unless otherwise stated.',
      'PRIZEFORDICE.COM does not claim ownership of third-party content displayed or linked on this website.',
      'Content created specifically for PRIZEFORDICE.COM, including original graphics, website design, layouts, and written materials, may not be reproduced, redistributed, or used for commercial purposes without permission.',
      'If you are a rights holder and have concerns regarding content displayed on this website, please contact us for review and removal where appropriate.',
    ],
  },
  {
    id: 'terms-5',
    number: '05',
    title: 'Acceptable Use',
    paragraphs: ['Users agree not to:'],
    bullets: [
      { text: 'Use the website for unlawful purposes.' },
      { text: 'Attempt to compromise the security or functionality of the website.' },
      { text: 'Upload, submit, or distribute malicious software or harmful content.' },
      { text: 'Misrepresent themselves or impersonate others.' },
      { text: 'Reproduce or commercially exploit website materials without authorization.' },
    ],
  },
  {
    id: 'terms-6',
    number: '06',
    title: 'External Links',
    paragraphs: [
      'PRIZEFORDICE.COM may contain links to third-party websites, social media platforms, or external services.',
      'We are not responsible for the content, policies, security, or practices of these external websites.',
      'Users access third-party websites at their own discretion.',
    ],
  },
  {
    id: 'terms-7',
    number: '07',
    title: 'Disclaimer',
    paragraphs: [
      'PRIZEFORDICE.COM is an unofficial fan website. All information is provided for general informational and entertainment purposes.',
      'We make no warranties regarding the availability, reliability, or accuracy of the website or its content.',
    ],
  },
  {
    id: 'terms-8',
    number: '08',
    title: 'Limitation of Liability',
    paragraphs: [
      'PRIZEFORDICE.COM shall not be held responsible for any direct or indirect damages resulting from the use of, or inability to use, this website or any third-party content linked to it, to the extent permitted by applicable law.',
    ],
  },
  {
    id: 'terms-9',
    number: '09',
    title: 'Changes to These Terms',
    paragraphs: [
      'We reserve the right to modify or update these Terms of Service at any time.',
      'Any changes will be posted on this page with an updated revision date.',
    ],
  },
  {
    id: 'terms-10',
    number: '10',
    title: 'Contact',
    paragraphs: [
      'For inquiries, suggestions, or content-related concerns, please contact PRIZEFORDICE.COM through our official website contact channels or social media.',
    ],
  },
];

const PRIVACY_SECTIONS_TH: LegalSectionItem[] = [
  {
    id: 'privacy-1',
    number: '01',
    title: 'บทนำ',
    paragraphs: [
      'PRIZEFORDICE.COM ให้ความสำคัญกับความเป็นส่วนตัวและการคุ้มครองข้อมูลส่วนบุคคลของผู้ใช้งานเว็บไซต์ นโยบายความเป็นส่วนตัวฉบับนี้จัดทำขึ้นเพื่ออธิบายถึงข้อมูลที่อาจมีการเก็บรวบรวม วัตถุประสงค์ในการใช้ข้อมูล การจัดเก็บ การคุ้มครอง และสิทธิของผู้ใช้งานเกี่ยวกับข้อมูลส่วนบุคคล',
    ],
  },
  {
    id: 'privacy-2',
    number: '02',
    title: 'ข้อมูลที่เราอาจเก็บรวบรวม',
    paragraphs: ['ข้อมูลที่เว็บไซต์อาจเก็บรวบรวมขึ้นอยู่กับลักษณะการใช้งานเว็บไซต์ โดยอาจประกอบด้วย'],
    bullets: [
      {
        lead: 'ข้อมูลบัญชีผู้ใช้งาน:',
        text: 'หากผู้ใช้งานสมัครสมาชิก เว็บไซต์อาจเก็บรวบรวมอีเมล ชื่อผู้ใช้งาน และข้อมูลที่เกี่ยวข้องกับการยืนยันตัวตน ซึ่งอาจได้รับการจัดการผ่านผู้ให้บริการระบบยืนยันตัวตน',
      },
      {
        lead: 'ข้อมูลที่ผู้ใช้งานให้ไว้:',
        text: 'ข้อมูลที่ผู้ใช้งานส่งผ่านแบบฟอร์มติดต่อ แบบฟอร์มแสดงความคิดเห็น การแจ้งปัญหา หรือฟังก์ชันอื่น ๆ ของเว็บไซต์',
      },
      {
        lead: 'ข้อมูลทางเทคนิค:',
        text: 'ข้อมูลเกี่ยวกับอุปกรณ์ เบราว์เซอร์ หมายเลข IP และข้อมูลการใช้งานเว็บไซต์ ซึ่งอาจถูกเก็บรวบรวมโดยเว็บไซต์หรือผู้ให้บริการระบบที่เกี่ยวข้อง',
      },
      {
        lead: 'คุกกี้และข้อมูลเซสชัน:',
        text: 'อาจมีการใช้คุกกี้หรือเทคโนโลยีที่คล้ายกัน เพื่อรักษาสถานะการเข้าสู่ระบบ จดจำการตั้งค่า และรองรับการทำงานของเว็บไซต์',
      },
    ],
  },
  {
    id: 'privacy-3',
    number: '03',
    title: 'วัตถุประสงค์ในการใช้ข้อมูล',
    paragraphs: ['ข้อมูลที่เก็บรวบรวมอาจถูกนำไปใช้เพื่อวัตถุประสงค์ดังต่อไปนี้'],
    bullets: [
      { text: 'เพื่อให้เว็บไซต์สามารถทำงานได้อย่างสมบูรณ์และต่อเนื่อง' },
      { text: 'เพื่อรองรับการสมัครสมาชิก การเข้าสู่ระบบ และการจัดการบัญชีผู้ใช้งาน' },
      { text: 'เพื่อใช้ในการตอบกลับข้อสอบถาม ข้อเสนอแนะ หรือคำร้องจากผู้ใช้งาน' },
      { text: 'เพื่อปรับปรุงประสิทธิภาพ การทำงาน และประสบการณ์การใช้งานเว็บไซต์' },
      { text: 'เพื่อป้องกันสแปม การเข้าถึงโดยไม่ได้รับอนุญาต และภัยคุกคามด้านความปลอดภัย' },
      { text: 'เพื่อปฏิบัติตามกฎหมายหรือข้อกำหนดที่เกี่ยวข้อง' },
    ],
  },
  {
    id: 'privacy-4',
    number: '04',
    title: 'คุกกี้ (Cookies)',
    paragraphs: [
      'เว็บไซต์ PRIZEFORDICE.COM อาจใช้คุกกี้หรือเทคโนโลยีที่คล้ายกัน เพื่อรองรับการทำงานของเว็บไซต์ รักษาสถานะการเข้าสู่ระบบ จดจำการตั้งค่าของผู้ใช้งาน และอำนวยความสะดวกในการใช้งาน',
      'ผู้ใช้งานสามารถจัดการหรือปิดการใช้งานคุกกี้ผ่านการตั้งค่าของเบราว์เซอร์ได้ อย่างไรก็ตาม การปิดใช้งานคุกกี้บางประเภทอาจส่งผลให้ฟังก์ชันบางส่วนของเว็บไซต์ไม่สามารถทำงานได้ตามปกติ',
    ],
  },
  {
    id: 'privacy-5',
    number: '05',
    title: 'การใช้บริการจากบุคคลที่สาม',
    paragraphs: [
      'เว็บไซต์อาจใช้บริการจากบุคคลที่สามเพื่อสนับสนุนการดำเนินงาน เช่น ผู้ให้บริการโฮสติ้ง ผู้ให้บริการฐานข้อมูล ผู้ให้บริการระบบยืนยันตัวตน บริการฝังเนื้อหา และลิงก์ไปยังเว็บไซต์ภายนอก',
      'ผู้ให้บริการเหล่านี้อาจมีการเก็บรวบรวมหรือประมวลผลข้อมูลบางประเภทตามนโยบายความเป็นส่วนตัวและข้อกำหนดของผู้ให้บริการแต่ละราย',
      'PRIZEFORDICE.COM ไม่สามารถควบคุมแนวทางการจัดการข้อมูลส่วนบุคคลของผู้ให้บริการภายนอกได้ทั้งหมด',
    ],
  },
  {
    id: 'privacy-6',
    number: '06',
    title: 'การรักษาความปลอดภัยของข้อมูล',
    paragraphs: [
      'เว็บไซต์ดำเนินการตามมาตรการที่เหมาะสมเพื่อป้องกันข้อมูลส่วนบุคคลจากการเข้าถึง การเปิดเผย การเปลี่ยนแปลง การสูญหาย หรือการทำลายโดยไม่ได้รับอนุญาต',
      'อย่างไรก็ตาม การส่งข้อมูลผ่านอินเทอร์เน็ตหรือการจัดเก็บข้อมูลทางอิเล็กทรอนิกส์ไม่สามารถรับประกันความปลอดภัยได้อย่างสมบูรณ์',
    ],
  },
  {
    id: 'privacy-7',
    number: '07',
    title: 'ระยะเวลาในการเก็บรักษาข้อมูล',
    paragraphs: [
      'เว็บไซต์จะเก็บรักษาข้อมูลส่วนบุคคลเท่าที่จำเป็นตามวัตถุประสงค์ในการให้บริการ การรักษาความปลอดภัย การดำเนินงานของเว็บไซต์ หรือการปฏิบัติตามกฎหมายที่เกี่ยวข้อง',
      'ในกรณีที่เหมาะสม ผู้ใช้งานสามารถร้องขอให้ลบบัญชีหรือข้อมูลส่วนบุคคลได้ โดยคำร้องดังกล่าวอาจอยู่ภายใต้ข้อกำหนดทางกฎหมายและข้อจำกัดในการดำเนินงานที่เกี่ยวข้อง',
    ],
  },
  {
    id: 'privacy-8',
    number: '08',
    title: 'สิทธิของผู้ใช้งานเกี่ยวกับข้อมูลส่วนบุคคล',
    paragraphs: ['ภายใต้กฎหมายที่เกี่ยวข้อง ผู้ใช้งานอาจมีสิทธิในการดำเนินการดังต่อไปนี้'],
    bullets: [
      { text: 'ขอเข้าถึงข้อมูลส่วนบุคคลของตนเอง' },
      { text: 'ขอแก้ไขข้อมูลส่วนบุคคลให้ถูกต้องและเป็นปัจจุบัน' },
      { text: 'ขอให้ลบหรือทำลายข้อมูลส่วนบุคคลตามเงื่อนไขที่กฎหมายกำหนด' },
      { text: 'ถอนความยินยอมในกรณีที่การประมวลผลข้อมูลอาศัยความยินยอม' },
      { text: 'ขอจำกัดการประมวลผลข้อมูลส่วนบุคคลในกรณีที่กฎหมายกำหนด' },
      { text: 'ยื่นข้อร้องเรียนต่อหน่วยงานที่มีอำนาจตามกฎหมาย' },
    ],
  },
  {
    id: 'privacy-9',
    number: '09',
    title: 'ความเป็นส่วนตัวของเด็ก',
    paragraphs: [
      'PRIZEFORDICE.COM จะไม่เก็บรวบรวมข้อมูลส่วนบุคคลของเด็กโดยฝ่าฝืนกฎหมายคุ้มครองข้อมูลส่วนบุคคลที่เกี่ยวข้อง',
      'หากผู้ใช้งานพบหรือเชื่อว่ามีการให้ข้อมูลส่วนบุคคลของเด็กโดยไม่เหมาะสม สามารถติดต่อผู้ดูแลเว็บไซต์เพื่อให้ตรวจสอบและดำเนินการตามความเหมาะสม',
    ],
  },
  {
    id: 'privacy-10',
    number: '10',
    title: 'การเปลี่ยนแปลงนโยบายความเป็นส่วนตัว',
    paragraphs: [
      'เว็บไซต์ขอสงวนสิทธิ์ในการปรับปรุงหรือเปลี่ยนแปลงนโยบายความเป็นส่วนตัวฉบับนี้ตามความเหมาะสม โดยการเปลี่ยนแปลงจะเผยแพร่บนเว็บไซต์ พร้อมระบุวันที่ปรับปรุงล่าสุด',
    ],
  },
  {
    id: 'privacy-11',
    number: '11',
    title: 'ติดต่อเรา',
    paragraphs: [
      'หากมีข้อสงสัย ข้อกังวล หรือประสงค์ใช้สิทธิที่เกี่ยวข้องกับข้อมูลส่วนบุคคล สามารถติดต่อ PRIZEFORDICE.COM ผ่านช่องทางติดต่อหรือบัญชีโซเชียลมีเดียของเว็บไซต์',
    ],
  },
];

const PRIVACY_SECTIONS_EN: LegalSectionItem[] = [
  {
    id: 'privacy-1',
    number: '01',
    title: 'Introduction',
    paragraphs: [
      'PRIZEFORDICE.COM respects your privacy and is committed to protecting the personal information you may provide when using our website.',
      'This Privacy Policy explains what information we may collect, how it may be used, and how it is protected.',
    ],
  },
  {
    id: 'privacy-2',
    number: '02',
    title: 'Information We Collect',
    paragraphs: ['Depending on how you use the website, we may collect the following information:'],
    bullets: [
      {
        lead: 'Account Information:',
        text: 'If you register for an account, we may collect your email address, username, and securely stored authentication information managed through our authentication provider.',
      },
      {
        lead: 'Information You Provide:',
        text: 'Information you voluntarily submit through contact forms, feedback forms, or other website features.',
      },
      {
        lead: 'Technical Information:',
        text: 'Basic technical information such as browser type, device information, IP address, and website usage data may be collected by our hosting provider or other integrated services.',
      },
      {
        lead: 'Cookies and Session Data:',
        text: 'Cookies or similar technologies may be used to maintain login sessions, remember preferences, and support website functionality.',
      },
    ],
  },
  {
    id: 'privacy-3',
    number: '03',
    title: 'How We Use Your Information',
    paragraphs: ['Information collected may be used to:'],
    bullets: [
      { text: 'Operate and maintain the website.' },
      { text: 'Provide account registration and authentication features.' },
      { text: 'Respond to inquiries, feedback, or requests.' },
      { text: 'Improve website functionality, performance, and user experience.' },
      { text: 'Protect the website against spam, unauthorized access, and security threats.' },
      { text: 'Comply with applicable legal obligations.' },
    ],
  },
  {
    id: 'privacy-4',
    number: '04',
    title: 'Cookies',
    paragraphs: [
      'PRIZEFORDICE.COM may use cookies or similar technologies to maintain user sessions, support essential website functionality, and remember user preferences.',
      'You may manage or disable cookies through your browser settings. However, certain website features may not function properly if cookies are disabled.',
    ],
  },
  {
    id: 'privacy-5',
    number: '05',
    title: 'Third-Party Services',
    paragraphs: [
      'Our website may use third-party services to support its operation, including hosting providers, database services, authentication providers, and embedded content or external links.',
      'These services may process certain information according to their own privacy policies and terms of service.',
      'PRIZEFORDICE.COM does not control the privacy practices of third-party services.',
    ],
  },
  {
    id: 'privacy-6',
    number: '06',
    title: 'Data Security',
    paragraphs: [
      'We take reasonable measures to protect information from unauthorized access, disclosure, alteration, or destruction.',
      'However, no internet-based service or electronic storage system can be guaranteed to be completely secure.',
    ],
  },
  {
    id: 'privacy-7',
    number: '07',
    title: 'Data Retention',
    paragraphs: [
      'We retain personal information only for as long as reasonably necessary to provide website services, fulfill legitimate purposes, maintain security, or comply with applicable legal obligations.',
      'Where appropriate, users may request the deletion of their accounts or personal information, subject to applicable legal and operational requirements.',
    ],
  },
  {
    id: 'privacy-8',
    number: '08',
    title: 'Your Rights',
    paragraphs: ['Depending on applicable laws, you may have the right to:'],
    bullets: [
      { text: 'Request access to your personal information.' },
      { text: 'Request correction of inaccurate information.' },
      { text: 'Request deletion of your personal information.' },
      { text: 'Withdraw consent where processing is based on consent.' },
      { text: 'Request restrictions on certain processing activities.' },
      { text: 'Submit a complaint to the relevant data protection authority.' },
    ],
  },
  {
    id: 'privacy-9',
    number: '09',
    title: "Children's Privacy",
    paragraphs: [
      'PRIZEFORDICE.COM does not knowingly collect personal information from children in violation of applicable privacy laws.',
      'If you believe that a child has provided personal information inappropriately, please contact us so that we can review and take appropriate action.',
    ],
  },
  {
    id: 'privacy-10',
    number: '10',
    title: 'Changes to This Privacy Policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time.',
      'Any changes will be published on this page with an updated revision date.',
    ],
  },
  {
    id: 'privacy-11',
    number: '11',
    title: 'Contact Us',
    paragraphs: [
      'If you have questions, concerns, or requests regarding this Privacy Policy or your personal information, please contact PRIZEFORDICE.COM through our website contact channels or social media.',
    ],
  },
];

const DISCLAIMER_SECTIONS_TH: LegalSectionItem[] = [
  {
    id: 'disclaimer-1',
    number: '01',
    title: 'สถานะของเว็บไซต์',
    paragraphs: [
      'PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับที่จัดทำขึ้นโดยแฟนคลับ เพื่อรวบรวม เผยแพร่ และสนับสนุนข้อมูลข่าวสาร ตารางงาน ผลงาน และกิจกรรมต่าง ๆ ที่เกี่ยวข้องกับศิลปินวง DICE',
      'เว็บไซต์นี้ดำเนินงานอย่างเป็นอิสระ ไม่มีความเกี่ยวข้อง ไม่ได้เป็นตัวแทน ไม่ได้รับการรับรอง และไม่ได้อยู่ภายใต้การบริหารจัดการของบริษัท SONRAY MUSIC หรือศิลปินวง DICE อย่างเป็นทางการ',
      'PRIZEFORDICE.COM ไม่ใช่เว็บไซต์ทางการ (Official Website) ของศิลปินหรือบริษัทต้นสังกัดแต่อย่างใด',
    ],
  },
  {
    id: 'disclaimer-2',
    number: '02',
    title: 'ลิขสิทธิ์และทรัพย์สินทางปัญญา',
    paragraphs: [
      'ชื่อศิลปิน เครื่องหมายการค้า โลโก้ ภาพถ่าย วิดีโอ เพลง และสื่ออื่น ๆ ที่เกี่ยวข้องกับศิลปินซึ่งปรากฏหรือเชื่อมโยงบนเว็บไซต์ อาจเป็นทรัพย์สินทางปัญญาของเจ้าของลิขสิทธิ์ ผู้สร้างสรรค์ ช่างภาพ หรือหน่วยงานแต่ละราย',
      'เว็บไซต์ไม่ได้อ้างสิทธิ์ความเป็นเจ้าของในผลงานหรือสื่อของบุคคลที่สาม และเคารพสิทธิในทรัพย์สินทางปัญญาของเจ้าของสิทธิ์ทุกฝ่ายเสมอ',
      'การนำเสนอข้อมูลและสื่อต่าง ๆ บนเว็บไซต์มีวัตถุประสงค์เพื่อประชาสัมพันธ์ เผยแพร่ข่าวสาร และสนับสนุนศิลปินในบริบทของแฟนคลับเท่านั้น',
      'หากเจ้าของลิขสิทธิ์ ผู้ถือสิทธิ์ หรือผู้เกี่ยวข้องพบเนื้อหาที่ไม่เหมาะสมหรือไม่ประสงค์ให้เผยแพร่ สามารถติดต่อผู้ดูแลเว็บไซต์เพื่อแจ้งให้ตรวจสอบ แก้ไข หรือดำเนินการนำออกได้ตามความเหมาะสม',
    ],
  },
  {
    id: 'disclaimer-3',
    number: '03',
    title: 'ความถูกต้องของข้อมูล',
    paragraphs: [
      'เว็บไซต์พยายามตรวจสอบ กลั่นกรอง และอัปเดตข้อมูลข่าวสาร ตารางงาน และรายละเอียดต่าง ๆ จากแหล่งข้อมูลสาธารณะที่เชื่อถือได้อย่างสม่ำเสมอ',
      'อย่างไรก็ตาม ข้อมูลกิจกรรม กำหนดการ หรือรายละเอียดอื่น ๆ อาจมีการเปลี่ยนแปลงในภายหลัง หรืออาจเกิดความคลาดเคลื่อน ข้อผิดพลาด หรือความล่าช้าในการปรับปรุงได้โดยไม่คาดหมาย',
      'ผู้เข้าชมควรตรวจสอบข้อมูลสำคัญ เช่น วัน เวลา สถานที่ เงื่อนไขการเข้าร่วมงาน หรือประกาศอย่างเป็นทางการ จากช่องทางอย่างเป็นทางการของศิลปินวง DICE และบริษัทต้นสังกัด SONRAY MUSIC อีกครั้งก่อนตัดสินใจดำเนินการใด ๆ',
    ],
  },
  {
    id: 'disclaimer-4',
    number: '04',
    title: 'รายได้และผลประโยชน์',
    paragraphs: [
      'เว็บไซต์ PRIZEFORDICE.COM จัดทำขึ้นโดยไม่มีวัตถุประสงค์เพื่อแสวงหากำไรในเชิงพาณิชย์หรือผลประโยชน์ส่วนบุคคล',
      'ไม่มีการหารายได้เข้าตัวผู้จัดทำในทุกกรณี รวมถึงไม่มีการเปิดรับเงินบริจาค เงินระดมทุน หรือเงินสนับสนุนเพื่อประโยชน์ส่วนบุคคลผ่านเว็บไซต์แห่งนี้',
      'การดำเนินงานและการพัฒนาเนื้อหาทั้งหมดมีจุดประสงค์เพื่อสนับสนุนศิลปินวง DICE และให้บริการข้อมูลแก่แฟนคลับร่วมกันด้วยเจตนาสุจริต',
    ],
  },
  {
    id: 'disclaimer-5',
    number: '05',
    title: 'เว็บไซต์และบริการภายนอก',
    paragraphs: [
      'เว็บไซต์อาจมีการเชื่อมโยง (Links) หรือฝังสื่อจากเว็บไซต์ แพลตฟอร์มโซเชียลมีเดีย แพลตฟอร์มสตรีมมิ่ง หรือบริการของบุคคลที่สาม เพื่ออำนวยความสะดวกในการติดตามผลงานของศิลปิน',
      'PRIZEFORDICE.COM ไม่สามารถควบคุม ตรวจสอบ หรือรับรองเนื้อหา ความปลอดภัย นโยบายความเป็นส่วนตัว หรือการดำเนินงานของเว็บไซต์และบริการภายนอกเหล่านั้นได้ ผู้เข้าชมควรศึกษาข้อกำหนดและนโยบายของบริการปลายทางด้วยตนเองก่อนเข้าใช้งาน',
    ],
  },
  {
    id: 'disclaimer-6',
    number: '06',
    title: 'การจำกัดความรับผิดชอบ',
    paragraphs: [
      'เว็บไซต์มุ่งมั่นดูแลระบบให้มีความเสถียรและพร้อมใช้งาน อย่างไรก็ตาม เว็บไซต์ไม่รับประกันว่าการให้บริการจะปราศจากข้อผิดพลาด ความล่าช้า หรือการหยุดชะงักทางเทคนิคตลอดเวลา',
      'เว็บไซต์ขอสงวนสิทธิ์ในการปรับปรุง แก้ไข เปลี่ยนแปลง ระงับ หรือยุติการให้บริการบางส่วนหรือทั้งหมดตามความเหมาะสมเพื่อการบำรุงรักษาระบบหรือความปลอดภัย',
      'ทั้งนี้ ข้อจำกัดความรับผิดชอบในเอกสารฉบับนี้ให้มีผลบังคับใช้เฉพาะภายใต้ขอบเขตเท่าที่กฎหมายที่ใช้บังคับอนุญาตเท่านั้น และไม่มีผลเป็นการยกเว้นความรับผิดชอบใด ๆ ที่ไม่สามารถยกเว้นได้ตามกฎหมาย',
    ],
  },
  {
    id: 'disclaimer-7',
    number: '07',
    title: 'การติดต่อและแจ้งปัญหา',
    paragraphs: [
      'หากเจ้าของลิขสิทธิ์ ผู้เกี่ยวข้อง หรือผู้เข้าชมเว็บไซต์พบข้อผิดพลาดของข้อมูล ลิงก์ที่ไม่ถูกต้อง เนื้อหาที่ไม่เหมาะสม หรือมีข้อกังวลด้านทรัพย์สินทางปัญญา สามารถติดต่อทีมผู้ดูแลเว็บไซต์เพื่อแจ้งให้ตรวจสอบ แก้ไข หรือดำเนินการได้โดยตรง',
    ],
  },
];

const DISCLAIMER_SECTIONS_EN: LegalSectionItem[] = [
  {
    id: 'disclaimer-1',
    number: '01',
    title: 'Website Status',
    paragraphs: [
      'PRIZEFORDICE.COM is an independent fan-made website created and maintained by fans to share news, event schedules, music releases, and community resources related to the artist group DICE.',
      'This website operates independently and is not affiliated with, acting on behalf of, endorsed by, sponsored by, or officially managed by SONRAY MUSIC or DICE.',
      'PRIZEFORDICE.COM is not an official website of the artist or their management company.',
    ],
  },
  {
    id: 'disclaimer-2',
    number: '02',
    title: 'Copyright and Intellectual Property',
    paragraphs: [
      'Artist names, trademarks, logos, photographs, videos, music recordings, and related media featured or linked on this website may be the intellectual property of their respective copyright holders, creators, photographers, or agencies.',
      'PRIZEFORDICE.COM does not claim ownership over any third-party creative works or materials.',
      'All informational updates and media references are presented strictly to support and promote the artist within a fan community context.',
      'If any copyright owner or authorized representative identifies inappropriate or unauthorized material, please contact us so we can promptly review, correct, or remove the content as appropriate.',
    ],
  },
  {
    id: 'disclaimer-3',
    number: '03',
    title: 'Accuracy of Information',
    paragraphs: [
      'We make reasonable efforts to verify news, schedules, and artist details from publicly available and reliable sources.',
      'However, details may change after publication, or unintentional errors, omissions, or update delays may occur.',
      'Visitors are strongly encouraged to double-check critical information—such as event dates, times, venues, ticketing rules, and official announcements—directly through the official channels of DICE and SONRAY MUSIC.',
    ],
  },
  {
    id: 'disclaimer-4',
    number: '04',
    title: 'Non-Profit and No Personal Gain',
    paragraphs: [
      'PRIZEFORDICE.COM is operated strictly on a non-commercial, non-profit basis without any intent for personal financial gain.',
      'No personal revenue is generated through this website under any circumstances, and the site does not solicit or accept donations or financial contributions for personal benefit.',
      'All operations exist solely to support DICE and provide helpful information for the fan community.',
    ],
  },
  {
    id: 'disclaimer-5',
    number: '05',
    title: 'External Websites and Services',
    paragraphs: [
      'This website may contain links to or embedded content from third-party websites, social media platforms, streaming services, or external tools for visitor convenience.',
      'PRIZEFORDICE.COM has no control over, and assumes no responsibility for, the content, security, privacy policies, or operating practices of those third-party websites and services.',
    ],
  },
  {
    id: 'disclaimer-6',
    number: '06',
    title: 'Limitation of Responsibility',
    paragraphs: [
      'While we strive to keep the platform reliable, we do not guarantee that access to the website will always be uninterrupted, timely, or free from technical errors.',
      'We reserve the right to update, modify, suspend, or discontinue any part of the website as reasonably necessary for maintenance, security, or operational reasons.',
      'Nothing in this Disclaimer excludes or limits any liability that cannot legally be excluded or limited under applicable law; any limitation applies only to the extent permitted by applicable law.',
    ],
  },
  {
    id: 'disclaimer-7',
    number: '07',
    title: 'Contact and Content Reporting',
    paragraphs: [
      'Rights holders, representatives, and visitors who notice factual errors, broken references, or content concerns may contact the site administrators at any time for review, correction, or appropriate action.',
    ],
  },
];

const COPYRIGHT_SECTIONS_TH: LegalSectionItem[] = [
  {
    id: 'copyright-1',
    number: '01',
    title: 'สถานะเว็บไซต์และนโยบายไม่แสวงหากำไร',
    paragraphs: [
      'PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับอิสระที่จัดทำและดูแลโดยแฟนคลับเพื่อรวบรวมข้อมูลข่าวสาร ตารางงาน ผลงาน และกิจกรรมที่เกี่ยวข้องกับศิลปินวง DICE เพื่อการสนับสนุนศิลปินร่วมกันในชุมชนแฟนคลับ',
      'เว็บไซต์แห่งนี้ดำเนินงานแบบไม่แสวงหากำไรโดยสมบูรณ์ ไม่มีการหารายได้เชิงพาณิชย์ ไม่มีการจำหน่ายสินค้า และไม่มีการเปิดรับเงินบริจาค เงินระดมทุน หรือผลประโยชน์ทางการเงินใด ๆ',
      'PRIZEFORDICE.COM ไม่ใช่เว็บไซต์ทางการ และไม่มีความเกี่ยวข้องหรือได้รับการบริหารจัดการจากศิลปินวง DICE บริษัท SONRAY MUSIC หรือ TADA Entertainment',
    ],
  },
  {
    id: 'copyright-2',
    number: '02',
    title: 'ลิขสิทธิ์ของศิลปิน ต้นสังกัด และเจ้าของสิทธิ์ภายนอก',
    paragraphs: [
      'ชื่อวง DICE ชื่อและภาพลักษณ์ของสมาชิก โลโก้ เครื่องหมายการค้า ภาพถ่ายทางการ มิวสิกวิดีโอ งานเพลง บทสัมภาษณ์ และสื่อประชาสัมพันธ์ทั้งหมดเป็นลิขสิทธิ์และทรัพย์สินทางปัญญาของศิลปิน บริษัท SONRAY MUSIC, TADA Entertainment ค่ายเพลง พันธมิตรสื่อ และผู้สร้างสรรค์แต่ละราย',
      'ภาพถ่ายและสื่อจากแฟนคลับ ช่างภาพ หรือบ้านแฟนเบสที่ปรากฏหรือเชื่อมโยงบนเว็บไซต์ยังคงเป็นลิขสิทธิ์ของเจ้าของผลงานเดิมทุกประการ เว็บไซต์ไม่เคยอ้างสิทธิ์ความเป็นเจ้าของในผลงานของบุคคลที่สาม',
    ],
  },
  {
    id: 'copyright-3',
    number: '03',
    title: 'การให้เครดิตและหลักการใช้สื่ออย่างเหมาะสม',
    paragraphs: ['เพื่อเคารพสิทธิ์ของผู้สร้างสรรค์และเจ้าของผลงาน เว็บไซต์ยึดถือแนวทางปฏิบัติดังต่อไปนี้'],
    bullets: [
      {
        lead: 'การอ้างอิงแหล่งที่มา:',
        text: 'สื่อ ภาพถ่าย วิดีโอ และข้อมูลข่าวสารที่เผยแพร่จะพยายามระบุชื่อเจ้าของผลงาน แฮชแท็ก หรือแหล่งที่มาต้นทางอย่างชัดเจนเสมอ',
      },
      {
        lead: 'การอัปโหลดภาพในคลังชุมชน:',
        text: 'ผู้ใช้งานที่ร่วมแบ่งปันภาพใน Gallery ต้องระบุเครดิตผู้ถ่ายหรือแหล่งที่มาให้ครบถ้วน และห้ามลบลายน้ำหรือดัดแปลงเครดิตของผู้อื่นโดยไม่ได้รับอนุญาต',
      },
      {
        lead: 'การเผยแพร่ต่อ:',
        text: 'หากผู้ใช้งานนำข้อมูลหรือลิงก์จากเว็บไซต์ไปแชร์ต่อ โปรดคงเครดิตของเจ้าของผลงานต้นฉบับไว้เสมอ',
      },
    ],
  },
  {
    id: 'copyright-4',
    number: '04',
    title: 'สิทธิ์ในงานออกแบบและซอร์สโค้ดของ PRIZEFORDICE.COM',
    paragraphs: [
      'โครงสร้างเว็บไซต์ การออกแบบ UI/UX งานกราฟิกต้นฉบับของเว็บไซต์ บทความเรียบเรียงพิเศษ รวมถึงองค์ประกอบของระบบ A Little Galaxy for DICE และซอร์สโค้ดจัดทำขึ้นโดยทีมพัฒนา PRIZEFORDICE.COM เพื่อใช้งานบนเว็บไซต์นี้เท่านั้น',
      'ห้ามคัดลอก ดัดแปลง ทำซ้ำ เผยแพร่ต่อ หรือนำไปใช้เพื่อวัตถุประสงค์ทางการค้าโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษรจากผู้จัดทำเว็บไซต์',
    ],
  },
  {
    id: 'copyright-5',
    number: '05',
    title: 'การแจ้งขอลบหรือแก้ไขเนื้อหาที่มีลิขสิทธิ์ (Notice & Takedown)',
    paragraphs: [
      'หากคุณเป็นเจ้าของลิขสิทธิ์ ศิลปิน ผู้จัดการ ตัวแทนต้นสังกัด ช่างภาพ หรือผู้ถือสิทธิ์ที่พบว่ามีภาพถ่าย วิดีโอ ข้อความ หรือข้อมูลใดบน PRIZEFORDICE.COM ที่ไม่ประสงค์ให้เผยแพร่หรือมีข้อมูลเครดิตไม่ถูกต้อง',
      'คุณสามารถติดต่อทีมผู้ดูแลเว็บไซต์ได้โดยตรงผ่านอีเมล contact@prizefordice.com หรือหน้าติดต่อเว็บไซต์ พร้อมระบุลิงก์และรายละเอียดที่เกี่ยวข้อง ทีมงานจะดำเนินการตรวจสอบ แก้ไขเครดิต หรือระงับการเผยแพร่และลบเนื้อหาดังกล่าวออกอย่างเร่งด่วน',
    ],
  },
];

const COPYRIGHT_SECTIONS_EN: LegalSectionItem[] = [
  {
    id: 'copyright-1',
    number: '01',
    title: 'Independent & Non-Profit Status',
    paragraphs: [
      'PRIZEFORDICE.COM is an independent, fan-operated informational website created to archive news, schedules, releases, and community highlights supporting the T-POP group DICE.',
      'This platform operates strictly on a non-profit basis. PRIZEFORDICE.COM generates no commercial revenue, sells no merchandise, and does not accept donations or financial contributions of any kind.',
      'PRIZEFORDICE.COM is not an official website and is not affiliated with, endorsed by, or managed by DICE, SONRAY MUSIC, or TADA Entertainment.',
    ],
  },
  {
    id: 'copyright-2',
    number: '02',
    title: 'Third-Party & Official Intellectual Property',
    paragraphs: [
      'The DICE name, member names and likenesses, official logos, trademarks, promotional photographs, music videos, audio recordings, and press materials remain the exclusive intellectual property of DICE, SONRAY MUSIC, TADA Entertainment, media partners, and respective rights holders.',
      'Fan-taken photographs, edits, and community media linked or showcased on the website remain the copyright of their original photographers and creators. PRIZEFORDICE.COM claims no ownership over third-party works.',
    ],
  },
  {
    id: 'copyright-3',
    number: '03',
    title: 'Attribution & Community Media Guidelines',
    paragraphs: ['To respect creators and original publishers, PRIZEFORDICE.COM enforces these standards:'],
    bullets: [
      {
        lead: 'Source Attribution:',
        text: 'Published news, media references, and official links include clear attribution to their original channels or creators whenever available.',
      },
      {
        lead: 'Community Gallery Submissions:',
        text: 'Contributors uploading photos to the Fan Gallery must provide accurate credit and must not remove watermarks or claim ownership of another creator’s work.',
      },
      {
        lead: 'Preserving Credits:',
        text: 'Visitors sharing references from this website should always keep original creator and official source credits intact.',
      },
    ],
  },
  {
    id: 'copyright-4',
    number: '04',
    title: 'PRIZEFORDICE.COM Original Website Assets',
    paragraphs: [
      'Original interface layouts, editorial compilations, bespoke PRIZEFORDICE.COM graphics, interactive experiences such as A Little Galaxy for DICE, and website source code are created by the PRIZEFORDICE.COM team for fan community use.',
      'These original website materials may not be copied, scraped, redistributed, or used for commercial purposes without prior written permission.',
    ],
  },
  {
    id: 'copyright-5',
    number: '05',
    title: 'Copyright Inquiry & Takedown Requests',
    paragraphs: [
      'If you are a copyright owner, authorized agency representative, photographer, or creator and believe any material on PRIZEFORDICE.COM requires credit correction or removal, please notify us immediately.',
      'Write to contact@prizefordice.com or submit a notice via our Contact page with the page URL and supporting details. We prioritize prompt review and removal upon valid request.',
    ],
  },
];

export function LegalDocumentPage({ docType, onNavigate }: LegalDocumentPageProps) {
  const { isEn } = useLanguage();

  const isTerms = docType === 'terms';
  const isPrivacy = docType === 'privacy';
  const isDisclaimer = docType === 'disclaimer';
  const isCopyright = docType === 'copyright';

  const sections = isTerms
    ? isEn
      ? TERMS_SECTIONS_EN
      : TERMS_SECTIONS_TH
    : isPrivacy
      ? isEn
        ? PRIVACY_SECTIONS_EN
        : PRIVACY_SECTIONS_TH
      : isCopyright
        ? isEn
          ? COPYRIGHT_SECTIONS_EN
          : COPYRIGHT_SECTIONS_TH
        : isEn
          ? DISCLAIMER_SECTIONS_EN
          : DISCLAIMER_SECTIONS_TH;

  const title = isTerms
    ? isEn
      ? 'Terms of Service'
      : 'ข้อกำหนดการใช้งาน (Terms of Service)'
    : isPrivacy
      ? isEn
        ? 'Privacy Policy'
        : 'นโยบายความเป็นส่วนตัว (Privacy Policy)'
      : isCopyright
        ? isEn
          ? 'Copyright Policy'
          : 'นโยบายลิขสิทธิ์ (Copyright Policy)'
        : isEn
          ? 'Disclaimer'
          : 'ข้อจำกัดความรับผิดชอบ (Disclaimer)';

  const updatedLabel =
    isDisclaimer || isCopyright
      ? isEn
        ? 'Last updated: December 10, 2026'
        : 'อัปเดตล่าสุด: 10 ธันวาคม 2026'
      : isEn
        ? 'Last updated: November 30, 2026'
        : 'ปรับปรุงล่าสุด: 30 พฤศจิกายน 2026';

  const footerRightsText = isEn
    ? '© PRIZEFORDICE.COM. All rights reserved.'
    : '© PRIZEFORDICE.COM สงวนสิทธิ์ตามที่กฎหมายกำหนด';

  const disclaimerText = isEn
    ? 'PRIZEFORDICE.COM is an independent fan-made website and is not affiliated with, endorsed by, or officially associated with DICE or their management. All rights to third-party content belong to their respective owners.'
    : 'PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับอิสระที่จัดทำขึ้นเพื่อสนับสนุนและเผยแพร่ข้อมูลเกี่ยวกับ DICE โดยไม่ได้มีความเกี่ยวข้องอย่างเป็นทางการกับศิลปิน ค่ายเพลง หรือต้นสังกัดแต่อย่างใด ลิขสิทธิ์ของเนื้อหาและผลงานที่เป็นของบุคคลที่สามเป็นของเจ้าของสิทธิ์นั้น ๆ';

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="pt-20 sm:pt-28 pb-14 sm:pb-20">
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        {/* Top Navigation & Policy Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-[#E6E3EF] dark:border-[#282438]">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 backdrop-blur-md border border-[#DFD6FF]/85 dark:border-[#392E63] text-[11px] sm:text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF]/90 dark:hover:bg-[#2E2450]/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{isEn ? 'Back to Home' : 'กลับหน้าหลัก'}</span>
          </button>

          <div
            role="tablist"
            aria-label={isEn ? 'Legal Documents' : 'เอกสารข้อกำหนดและนโยบาย'}
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-[#EFEAFF]/75 dark:bg-[#251D40]/75 backdrop-blur-md border border-[#DFD6FF]/85 dark:border-[#392E63]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isDisclaimer}
              onClick={() => onNavigate('/disclaimer')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isDisclaimer
                  ? 'bg-[#6D4AFF]/90 text-white shadow-xs'
                  : 'text-[#4930A8]/80 dark:text-[#D5C9FF]/80 hover:text-[#4930A8] dark:hover:text-[#EFEAFF]'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{isEn ? 'Disclaimer' : 'ข้อจำกัดความรับผิดชอบ'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isTerms}
              onClick={() => onNavigate('/terms')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isTerms
                  ? 'bg-[#6D4AFF]/90 text-white shadow-xs'
                  : 'text-[#4930A8]/80 dark:text-[#D5C9FF]/80 hover:text-[#4930A8] dark:hover:text-[#EFEAFF]'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>{isEn ? 'Terms of Service' : 'ข้อกำหนดการใช้งาน'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isPrivacy}
              onClick={() => onNavigate('/privacy')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isPrivacy
                  ? 'bg-[#6D4AFF]/90 text-white shadow-xs'
                  : 'text-[#4930A8]/80 dark:text-[#D5C9FF]/80 hover:text-[#4930A8] dark:hover:text-[#EFEAFF]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isCopyright}
              onClick={() => onNavigate('/copyright')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isCopyright
                  ? 'bg-[#6D4AFF]/90 text-white shadow-xs'
                  : 'text-[#4930A8]/80 dark:text-[#D5C9FF]/80 hover:text-[#4930A8] dark:hover:text-[#EFEAFF]'
              }`}
            >
              <Copyright className="w-3.5 h-3.5" />
              <span>{isEn ? 'Copyright Policy' : 'นโยบายลิขสิทธิ์'}</span>
            </button>
          </div>
        </div>

        {/* Two-Column Editorial Reading Layout */}
        <motion.div
          key={`${docType}-${isEn ? 'en' : 'th'}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-start"
        >
          {/* Sticky Editorial Index Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28 space-y-4 sm:space-y-5">
            <div className="space-y-2 sm:space-y-3">
              <div className="flex items-center gap-2.5">
                <DicePrismStrip size="xs" />
                <span className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
                  PRIZEFORDICE.COM
                </span>
              </div>
              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8] leading-snug">
                {title}
              </h1>
              <p className="text-xs text-[#777584] dark:text-[#A19DB2] tabular-nums">
                {updatedLabel}
              </p>
            </div>

            <nav
              aria-label={isEn ? 'Table of contents' : 'สารบัญหัวข้อ'}
              className="hidden lg:block pt-4 border-t border-[#E6E3EF] dark:border-[#282438] space-y-1.5"
            >
              {sections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  className="w-full text-left flex items-baseline gap-2.5 py-1 text-xs text-[#6B677B] dark:text-[#A19DB2] hover:text-[#6D4AFF] dark:hover:text-[#B9A7FF] transition-colors cursor-pointer"
                >
                  <span className="font-mono text-[11px] text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums shrink-0">
                    {section.number}.
                  </span>
                  <span className="truncate">{section.title}</span>
                </button>
              ))}
            </nav>

            <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] space-y-3">
              <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                {disclaimerText}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 backdrop-blur-md text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF]/90 dark:hover:bg-[#2E2450]/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                <span>{isEn ? 'Contact PRIZEFORDICE' : 'ติดต่อผู้ดูแลเว็บไซต์'}</span>
              </button>
            </div>
          </aside>

          {/* Main Reading Column (65-75ch Optimal Measure) */}
          <article className="lg:col-span-8 max-w-2xl space-y-8">
            {sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-28 pb-7 border-b border-[#ECE9F4] dark:border-[#242034] last:border-b-0 space-y-3"
              >
                <h2 className="text-lg sm:text-xl font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-baseline gap-2.5">
                  <span className="font-mono text-sm font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums shrink-0">
                    {section.number}.
                  </span>
                  <span>{section.title}</span>
                </h2>

                {section.paragraphs?.map((para, idx) => (
                  <p
                    key={idx}
                    className="text-sm sm:text-[15px] leading-relaxed text-[#464354] dark:text-[#CEC9DE]"
                  >
                    {para}
                  </p>
                ))}

                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2 pt-1 pl-5 list-disc marker:text-[#6D4AFF] dark:marker:text-[#B9A7FF]">
                    {section.bullets.map((bullet, idx) => (
                      <li
                        key={idx}
                        className="text-sm sm:text-[15px] leading-relaxed text-[#464354] dark:text-[#CEC9DE]"
                      >
                        {bullet.lead && (
                          <strong className="font-semibold text-[#22212A] dark:text-[#F4F3F8] mr-1.5">
                            {bullet.lead}
                          </strong>
                        )}
                        <span>{bullet.text}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {section.id === 'privacy-8' && !isEn && (
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#464354] dark:text-[#CEC9DE] pt-1">
                    ผู้ใช้งานสามารถติดต่อผู้ดูแลเว็บไซต์ผ่านช่องทางติดต่อของ PRIZEFORDICE.COM เพื่อใช้สิทธิดังกล่าว
                  </p>
                )}
                {section.id === 'privacy-8' && isEn && (
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#464354] dark:text-[#CEC9DE] pt-1">
                    To exercise these rights, please contact us through our website contact channels or social media.
                  </p>
                )}

                {(section.id === 'disclaimer-7' || section.id === 'copyright-5') && (
                  <div className="pt-2 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onNavigate('/contact')}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Report an Issue / Contact Us' : 'แจ้งปัญหา / ติดต่อผู้ดูแลเว็บไซต์'}</span>
                    </button>
                    <a
                      href="mailto:contact@prizefordice.com"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DFD6FF] dark:border-[#392E63] bg-[#FAF8FF] dark:bg-[#1E1832] text-xs font-semibold text-[#4930A8] dark:text-[#E7DEFF] hover:border-[#6D4AFF] transition-colors whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                      <span>contact@prizefordice.com</span>
                    </a>
                  </div>
                )}
              </section>
            ))}

            {/* Related Policy Cross-Links & Document Footer Note */}
            <div className="pt-5 border-t border-[#E6E3EF] dark:border-[#282438] space-y-4 text-xs text-[#777584] dark:text-[#A19DB2]">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-medium text-[#22212A] dark:text-[#F4F3F8]">
                  {isEn ? 'Related Documents:' : 'เอกสารนโยบายที่เกี่ยวข้อง:'}
                </span>
                {!isDisclaimer && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/disclaimer')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#DFD6FF] dark:border-[#392E63] bg-[#F7F4FF] dark:bg-[#1E1832] text-xs font-semibold text-[#4930A8] dark:text-[#E7DEFF] hover:border-[#6D4AFF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                    <span>{isEn ? 'Disclaimer' : 'ข้อจำกัดความรับผิดชอบ (Disclaimer)'}</span>
                  </button>
                )}
                {!isPrivacy && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/privacy')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#DFD6FF] dark:border-[#392E63] bg-[#F7F4FF] dark:bg-[#1E1832] text-xs font-semibold text-[#4930A8] dark:text-[#E7DEFF] hover:border-[#6D4AFF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Shield className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                    <span>{isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว (Privacy Policy)'}</span>
                  </button>
                )}
                {!isTerms && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/terms')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#DFD6FF] dark:border-[#392E63] bg-[#F7F4FF] dark:bg-[#1E1832] text-xs font-semibold text-[#4930A8] dark:text-[#E7DEFF] hover:border-[#6D4AFF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Scale className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                    <span>{isEn ? 'Terms of Service' : 'ข้อกำหนดการใช้งาน (Terms of Service)'}</span>
                  </button>
                )}
                {!isCopyright && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/copyright')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#DFD6FF] dark:border-[#392E63] bg-[#F7F4FF] dark:bg-[#1E1832] text-xs font-semibold text-[#4930A8] dark:text-[#E7DEFF] hover:border-[#6D4AFF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Copyright className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                    <span>{isEn ? 'Copyright Policy' : 'นโยบายลิขสิทธิ์ (Copyright Policy)'}</span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">{footerRightsText}</p>
                <p className="leading-relaxed">{disclaimerText}</p>
              </div>
            </div>

            {isDisclaimer && (
              <div className="pt-2">
                <PageCustomBlocks pageKey="disclaimer" onNavigate={onNavigate} />
              </div>
            )}
            {isCopyright && (
              <div className="pt-2">
                <PageCustomBlocks pageKey="copyright" onNavigate={onNavigate} />
              </div>
            )}
          </article>
        </motion.div>
      </div>
    </section>
  );
}
