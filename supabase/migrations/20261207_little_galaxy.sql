-- ============================================================================
-- A Little Galaxy for DICE — Database Schema (PRIZE FOR DICE)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.galaxy_messages (
  id TEXT PRIMARY KEY,
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL,
  dice_face SMALLINT NOT NULL DEFAULT 6 CHECK (dice_face BETWEEN 1 AND 6),
  orbit_radius NUMERIC(8, 2) NOT NULL DEFAULT 260,
  orbit_angle NUMERIC(8, 4) NOT NULL DEFAULT 0,
  orbit_speed NUMERIC(8, 5) NOT NULL DEFAULT 0.00018,
  star_size NUMERIC(6, 2) NOT NULL DEFAULT 1.0,
  color_tone TEXT NOT NULL DEFAULT 'lavender' CHECK (color_tone IN ('lavender', 'violet', 'starlight', 'amethyst')),
  member_id TEXT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT false,
  is_hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_galaxy_messages_visible_created
  ON public.galaxy_messages (is_hidden, created_at DESC);

CREATE TABLE IF NOT EXISTS public.galaxy_reports (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES public.galaxy_messages(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  reporter_hash TEXT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolved_by TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_galaxy_reports_status_created
  ON public.galaxy_reports (status, created_at DESC);

ALTER TABLE public.galaxy_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.galaxy_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read visible galaxy_messages" ON public.galaxy_messages;
CREATE POLICY "Public read visible galaxy_messages"
  ON public.galaxy_messages FOR SELECT
  USING (is_hidden = false);

-- Starter warm sample stars in the galaxy (can be moderated/hidden by Admin)
INSERT INTO public.galaxy_messages (
  id, sender_name, message, dice_face, orbit_radius, orbit_angle, orbit_speed, star_size, color_tone, is_sample, is_hidden
)
VALUES
  (
    'gal-sample-1',
    'พี่ไพรซ์คนหนึ่งที่เฝ้าดูอยู่เสมอ',
    'ถึงน้องไดซ์...\n\nขอบคุณที่ทำให้ทุกวันของพี่มีเรื่องให้ยิ้มได้เสมอ\nดีใจมาก ๆ ที่ได้รู้จักพวกหนูนะ',
    6, 210, 0.42, 0.00022, 1.25, 'starlight', true, false
  ),
  (
    'gal-sample-2',
    'PRIZE ตั้งแต่ 789',
    'ในวันที่เหนื่อยล้า แค่เปิดเพลงของ DICE ฟังก็เหมือนมีเพื่อนเดินข้าง ๆ อยู่ตลอดเลย\nโตไปด้วยกันอย่างมีความสุขนะทั้ง 10 คน',
    5, 295, 1.85, -0.00016, 1.15, 'lavender', true, false
  ),
  (
    'gal-sample-3',
    'ดาวลูกเต๋าหมายเลขสิบ',
    'ถึงมิน อเล็กซ์ เจย์ อาโป จีซัง โอโบ ชีส แมดด็อค อ๊อตโต้ และเฟรม\nดูแลสุขภาพกันดี ๆ นะคะ พวกหนูเก่งมาก ๆ แล้วจริง ๆ',
    4, 385, 3.12, 0.00014, 1.3, 'violet', true, false
  ),
  (
    'gal-sample-4',
    'คนที่ตกหลุมรัก Mona Lisa',
    'ไม่รู้ว่าโลกหมุนพาให้เรามาเจอกันได้ยังไง แต่ดีใจที่สุดเลยที่ได้มาเป็น PRIZE ของ DICE ในชีวิตนี้',
    3, 465, 4.55, -0.00012, 1.05, 'amethyst', true, false
  ),
  (
    'gal-sample-5',
    'แสงไฟเล็ก ๆ หน้าเวที',
    'ขอให้ทุกก้าวของลูกเต๋ากลิ้งไปเจอกับความฝันที่สวยงามเสมอนะคะ พวกเราจะคอยส่งเสียงเชียร์อยู่ตรงนี้ไม่ไปไหน',
    2, 545, 5.70, 0.00011, 1.2, 'lavender', true, false
  ),
  (
    'gal-sample-6',
    'PRIZE ยามเที่ยงคืน',
    'คิดถึงรอยยิ้มและเสียงหัวเราะของน้องไดซ์ทั้ง 10 คนจังเลย ขอให้คืนนี้เป็นคืนที่อบอุ่นและหลับฝันดีนะทุกคน',
    1, 630, 2.55, -0.00009, 1.1, 'starlight', true, false
  )
ON CONFLICT (id) DO NOTHING;
