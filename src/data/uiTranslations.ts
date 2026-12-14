export type SupportedTargetLang = 'en' | 'zh' | 'ja' | 'ko' | 'id' | 'vi' | 'ms';

export interface MultiLangRow {
  th?: string;
  en: string;
  zh: string;
  ja: string;
  ko: string;
  id: string;
  vi: string;
  ms: string;
}

const UI_PHRASEBOOK: MultiLangRow[] = [
  // Navigation & Global Actions
  { th: 'หน้าแรก', en: 'Home', zh: '首页', ja: 'ホーム', ko: '홈', id: 'Beranda', vi: 'Trang chủ', ms: 'Laman Utama' },
  { th: 'หน้าหลัก', en: 'Home', zh: '首页', ja: 'ホーム', ko: '홈', id: 'Beranda', vi: 'Trang chủ', ms: 'Laman Utama' },
  { th: 'กลับหน้าหลัก', en: 'Back to Home', zh: '返回首页', ja: 'ホームに戻る', ko: '홈으로 돌아가기', id: 'Kembali ke Beranda', vi: 'Quay lại trang chủ', ms: 'Kembali ke Laman Utama' },
  { th: 'กลับหน้าแรก', en: 'Back to Home', zh: '返回首页', ja: 'ホームに戻る', ko: '홈으로 돌아가기', id: 'Kembali ke Beranda', vi: 'Quay lại trang chủ', ms: 'Kembali ke Laman Utama' },
  { th: 'ข่าวสาร', en: 'News', zh: '新闻动态', ja: 'ニュース', ko: '뉴스', id: 'Berita', vi: 'Tin tức', ms: 'Berita' },
  { th: 'ตารางงาน', en: 'Schedule', zh: '日程安排', ja: 'スケジュール', ko: '스케줄', id: 'Jadwal', vi: 'Lịch trình', ms: 'Jadual' },
  { th: 'คู่มือพี่ไพรซ์', en: "P'PRIZE Guide", zh: 'PRIZE 新手指南', ja: 'PRIZE ガイド', ko: 'PRIZE 가이드', id: 'Panduan PRIZE', vi: 'Hướng dẫn PRIZE', ms: 'Panduan PRIZE' },
  { th: 'ผลงาน', en: 'Works', zh: '音乐作品', ja: 'ディスコグラフィ', ko: '작품', id: 'Karya', vi: 'Tác phẩm', ms: 'Karya' },
  { th: 'คลังภาพ', en: 'Gallery', zh: '图库影音', ja: 'ギャラリー', ko: '갤러리', id: 'Galeri', vi: 'Thư viện ảnh', ms: 'Galeri' },
  { th: 'เมนูทั้งหมด', en: 'All Pages', zh: '全部页面', ja: '全ページ', ko: '전체 페이지', id: 'Semua Halaman', vi: 'Tất cả trang', ms: 'Semua Halaman' },
  { th: 'หน้าทั้งหมด', en: 'All Pages', zh: '全部页面', ja: '全ページ', ko: '전체 페이지', id: 'Semua Halaman', vi: 'Tất cả trang', ms: 'Semua Halaman' },
  { th: 'ค้นหา', en: 'Search', zh: '搜索', ja: '検索', ko: '검색', id: 'Cari', vi: 'Tìm kiếm', ms: 'Cari' },
  { th: 'ค้นหาข้อมูล', en: 'Search All', zh: '全站搜索', ja: 'すべて検索', ko: '전체 검색', id: 'Cari Semua', vi: 'Tìm kiếm tất cả', ms: 'Cari Semua' },
  { th: 'เข้าสู่ระบบ', en: 'Sign In', zh: '登录', ja: 'ログイン', ko: '로그인', id: 'Masuk', vi: 'Đăng nhập', ms: 'Log Masuk' },
  { th: 'สมัครสมาชิก', en: 'Sign Up', zh: '注册', ja: '新規登録', ko: '회원가입', id: 'Daftar', vi: 'Đăng ký', ms: 'Daftar' },
  { th: 'ออกจากระบบ', en: 'Sign Out', zh: '退出登录', ja: 'ログアウト', ko: '로그아웃', id: 'Keluar', vi: 'Đăng xuất', ms: 'Log Keluar' },
  { th: 'เข้าสู่ระบบ / สมัครสมาชิก พี่ไพรซ์', en: 'PRIZE Sign In / Sign Up', zh: 'PRIZE 登录 / 注册', ja: 'PRIZE ログイン / 新規登録', ko: 'PRIZE 로그인 / 회원가입', id: 'Masuk / Daftar PRIZE', vi: 'Đăng nhập / Đăng ký PRIZE', ms: 'Log Masuk / Daftar PRIZE' },
  { th: 'แดชบอร์ดของฉัน', en: 'My Dashboard', zh: '我的主页', ja: 'マイダッシュボード', ko: '내 대시보드', id: 'Dasbor Saya', vi: 'Bảng điều khiển của tôi', ms: 'Papan Pemuka Saya' },
  { th: 'แดชบอร์ด', en: 'Dashboard', zh: '个人主页', ja: 'ダッシュボード', ko: '대시보드', id: 'Dasbor', vi: 'Bảng điều khiển', ms: 'Papan Pemuka' },
  { th: 'แบ่งปันรูป / วิดีโอ', en: 'Share Media', zh: '分享照片 / 视频', ja: '写真・動画を共有', ko: '사진 / 영상 공유', id: 'Bagikan Media', vi: 'Chia sẻ ảnh / video', ms: 'Kongsi Media' },
  { th: 'แบ่งปันสื่อ', en: 'Share Media', zh: '分享媒体', ja: 'メディアを共有', ko: '미디어 공유', id: 'Bagikan Media', vi: 'Chia sẻ media', ms: 'Kongsi Media' },
  { th: 'ธีม', en: 'Theme', zh: '主题', ja: 'テーマ', ko: '테마', id: 'Tema', vi: 'Giao diện', ms: 'Tema' },
  { th: 'มืด', en: 'Dark', zh: '深色', ja: 'ダーク', ko: '다크', id: 'Gelap', vi: 'Tối', ms: 'Gelap' },
  { th: 'สว่าง', en: 'Light', zh: '浅色', ja: 'ライト', ko: '라이트', id: 'Terang', vi: 'Sáng', ms: 'Cerah' },
  { th: 'ธีมมืด', en: 'Dark Mode', zh: '深色模式', ja: 'ダークモード', ko: '다크 모드', id: 'Mode Gelap', vi: 'Chế độ tối', ms: 'Mod Gelap' },
  { th: 'ธีมสว่าง', en: 'Light Mode', zh: '浅色模式', ja: 'ライトモード', ko: '라이트 모드', id: 'Mode Terang', vi: 'Chế độ sáng', ms: 'Mod Cerah' },
  { th: 'ติดต่อ', en: 'Contact', zh: '联系我们', ja: 'お問い合わせ', ko: '문의하기', id: 'Kontak', vi: 'Liên hệ', ms: 'Hubungi' },
  { th: 'ช่วยเหลือ', en: 'Help', zh: '帮助中心', ja: 'ヘルプ', ko: '도움말', id: 'Bantuan', vi: 'Trợ giúp', ms: 'Bantuan' },
  { th: 'เลือกภาษา', en: 'Language', zh: '选择语言', ja: '言語を選択', ko: '언어 선택', id: 'Pilih Bahasa', vi: 'Chọn ngôn ngữ', ms: 'Pilih Bahasa' },
  { th: 'เกี่ยวกับ', en: 'About', zh: '关于', ja: 'このサイトについて', ko: '소개', id: 'Tentang', vi: 'Giới thiệu', ms: 'Mengenai' },
  { th: 'แนะนำสำหรับคุณ', en: 'Recommended for You', zh: '为你推荐', ja: 'おすすめ', ko: '맞춤 추천', id: 'Rekomendasi untuk Anda', vi: 'Đề xuất cho bạn', ms: 'Disyorkan untuk Anda' },
  { th: 'สมาชิก', en: 'Members', zh: '成员资料', ja: 'メンバー', ko: '멤버', id: 'Anggota', vi: 'Thành viên', ms: 'Ahli' },
  { th: 'สมาชิก DICE', en: 'DICE Members', zh: 'DICE 成员', ja: 'DICE メンバー', ko: 'DICE 멤버', id: 'Anggota DICE', vi: 'Thành viên DICE', ms: 'Ahli DICE' },
  { th: 'เกี่ยวกับ DICE', en: 'About DICE', zh: '关于 DICE', ja: 'DICEについて', ko: 'DICE 소개', id: 'Tentang DICE', vi: 'Về DICE', ms: 'Mengenai DICE' },
  { th: 'ข้อมูลวง', en: 'Information', zh: '组合信息', ja: 'グループ情報', ko: '그룹 정보', id: 'Informasi', vi: 'Thông tin nhóm', ms: 'Maklumat' },
  { th: 'ข้อมูลศิลปิน', en: 'Artist Members', zh: '艺人信息', ja: 'アーティスト情報', ko: '아티스트 정보', id: 'Profil Artis', vi: 'Thông tin nghệ sĩ', ms: 'Maklumat Artis' },
  { th: 'เพลงทั้งหมด', en: 'All Song', zh: '全部歌曲', ja: 'すべての楽曲', ko: '전체 곡', id: 'Semua Lagu', vi: 'Tất cả bài hát', ms: 'Semua Lagu' },
  { th: 'อัลบั้ม', en: 'Album', zh: '专辑', ja: 'アルバム', ko: '앨범', id: 'Album', vi: 'Album', ms: 'Album' },
  { th: 'ส่วนเสริม', en: 'Extension', zh: '扩展功能', ja: '拡張機能', ko: '확장 기능', id: 'Ekstensi', vi: 'Tiện ích mở rộng', ms: 'Sambungan' },
  { en: 'ROADMAP', zh: '路线图', ja: 'ロードマップ', ko: '로드맵', id: 'PETA JALAN', vi: 'LỘ TRÌNH', ms: 'PETA JALAN' },
  { en: 'All News', zh: '全部新闻', ja: 'すべてのニュース', ko: '전체 뉴스', id: 'Semua Berita', vi: 'Tất cả tin tức', ms: 'Semua Berita' },
  { en: 'Schedule', zh: '日程安排', ja: 'スケジュール', ko: '스케줄', id: 'Jadwal', vi: 'Lịch trình', ms: 'Jadual' },
  { en: 'News', zh: '新闻动态', ja: 'ニュース', ko: '뉴스', id: 'Berita', vi: 'Tin tức', ms: 'Berita' },
  { en: 'Works', zh: '音乐作品', ja: '作品', ko: '작품', id: 'Karya', vi: 'Tác phẩm', ms: 'Karya' },
  { en: 'Gallery', zh: '图库', ja: 'ギャラリー', ko: '갤러리', id: 'Galeri', vi: 'Thư viện', ms: 'Galeri' },
  { en: 'Members', zh: '成员', ja: 'メンバー', ko: '멤버', id: 'Anggota', vi: 'Thành viên', ms: 'Ahli' },
  { en: 'Extension', zh: '扩展功能', ja: '拡張機能', ko: '확장 기능', id: 'Ekstensi', vi: 'Tiện ích', ms: 'Sambungan' },
  { en: 'Information', zh: '组合信息', ja: 'グループ情報', ko: '그룹 정보', id: 'Informasi', vi: 'Thông tin', ms: 'Maklumat' },
  { th: 'จดหมายถึงซันเรย์', en: 'Letter to SONRAY', zh: '致 SONRAY 的信', ja: 'SONRAY への手紙', ko: 'SONRAY에게 보내는 편지', id: 'Surat untuk SONRAY', vi: 'Thư gửi SONRAY', ms: 'Surat kepada SONRAY' },
  { th: '· จดหมายถึงซันเรย์', en: '· Letter to SONRAY', zh: '· 致 SONRAY 的信', ja: '· SONRAY への手紙', ko: '· SONRAY에게 보내는 편지', id: '· Surat untuk SONRAY', vi: '· Thư gửi SONRAY', ms: '· Surat kepada SONRAY' },
  { en: 'LETTER TO SONRAY', zh: '致 SONRAY 的信', ja: 'SONRAY への手紙', ko: 'SONRAY에게 보내는 편지', id: 'SURAT UNTUK SONRAY', vi: 'THƯ GỬI SONRAY', ms: 'SURAT KEPADA SONRAY' },

  { th: 'เข้าสู่ระบบแอดมิน', en: 'Admin Sign In', zh: '管理员登录', ja: '管理者ログイン', ko: '관리자 로그인', id: 'Masuk Admin', vi: 'Đăng nhập Quản trị', ms: 'Log Masuk Admin' },
  { th: 'สำหรับผู้ดูแลระบบ PRIZE FOR DICE', en: 'PRIZE FOR DICE Administrator', zh: 'PRIZE FOR DICE 管理员', ja: 'PRIZE FOR DICE 管理者', ko: 'PRIZE FOR DICE 관리자', id: 'Administrator PRIZE FOR DICE', vi: 'Quản trị viên PRIZE FOR DICE', ms: 'Pentadbir PRIZE FOR DICE' },
  { th: 'อีเมลแอดมิน', en: 'Admin Email', zh: '管理员邮箱', ja: '管理者メール', ko: '관리자 이메일', id: 'Email Admin', vi: 'Email Quản trị', ms: 'E-mel Admin' },
  { th: 'รหัสผ่าน', en: 'Password', zh: '密码', ja: 'パスワード', ko: '비밀번호', id: 'Kata Sandi', vi: 'Mật khẩu', ms: 'Kata Laluan' },
  { th: 'กำลังบันทึก...', en: 'Saving...', zh: '保存中...', ja: '保存中...', ko: '저장 중...', id: 'Menyimpan...', vi: 'Đang lưu...', ms: 'Menyimpan...' },
  { th: 'กำลังตรวจสอบ...', en: 'Signing in...', zh: '验证中...', ja: '確認中...', ko: '확인 중...', id: 'Memverifikasi...', vi: 'Đang xác minh...', ms: 'Sedang mengesahkan...' },

  // Today Update, News, Schedule, Works, Artist Info, Prize Guide
  { th: 'กดขยายดูภาพ', en: 'Expand', zh: '查看大图', ja: '画像を拡大', ko: '이미지 확대', id: 'Perbesar', vi: 'Phóng to ảnh', ms: 'Besarkan' },
  { th: 'อัตโนมัติ', en: 'Auto', zh: '自动播放', ja: '自動再生', ko: '자동 재생', id: 'Otomatis', vi: 'Tự động', ms: 'Auto' },
  { th: 'หยุดอยู่', en: 'Paused', zh: '已暂停', ja: '一時停止中', ko: '일시정지', id: 'Dijeda', vi: 'Tạm dừng', ms: 'Dijeda' },
  { th: 'ข่าวสารและประกาศล่าสุด', en: 'Latest News & Announcements', zh: '最新新闻与公告', ja: '最新ニュース＆お知らせ', ko: '최신 뉴스 및 공지', id: 'Berita & Pengumuman Terbaru', vi: 'Tin tức & Thông báo mới nhất', ms: 'Berita & Pengumuman Terkini' },
  { th: 'ข่าวสารและประกาศ', en: 'News & Announcements', zh: '新闻与公告', ja: 'ニュースとお知らせ', ko: '뉴스 및 공지사항', id: 'Berita & Pengumuman', vi: 'Tin tức & Thông báo', ms: 'Berita & Pengumuman' },
  { th: 'อ่านข่าวทั้งหมด →', en: 'All News →', zh: '查看全部新闻 →', ja: 'ニュース一覧へ →', ko: '전체 뉴스 →', id: 'Semua Berita →', vi: 'Tất cả tin tức →', ms: 'Semua Berita →' },
  { th: 'อ่านข่าว', en: 'Read More', zh: '阅读全文', ja: '続きを読む', ko: '더 보기', id: 'Baca Selengkapnya', vi: 'Đọc thêm', ms: 'Baca Lagi' },
  { th: 'ข่าวก่อนหน้า', en: 'Previous Article', zh: '上一篇', ja: '前の記事', ko: '이전 기사', id: 'Artikel Sebelumnya', vi: 'Bài trước', ms: 'Artikel Sebelumnya' },
  { th: 'ข่าวถัดไป', en: 'Next Article', zh: '下一篇', ja: '次の記事', ko: '다음 기사', id: 'Artikel Berikutnya', vi: 'Bài tiếp theo', ms: 'Artikel Seterusnya' },
  { th: 'ถูกใจ', en: 'Like', zh: '点赞', ja: 'いいね', ko: '좋아요', id: 'Suka', vi: 'Thích', ms: 'Suka' },
  { th: 'บันทึกข่าว', en: 'Bookmark article', zh: '收藏新闻', ja: '記事を保存', ko: '기사 저장', id: 'Simpan artikel', vi: 'Lưu bài viết', ms: 'Simpan artikel' },
  { th: 'ตัวใหญ่ขึ้น', en: 'Larger Text', zh: '放大字体', ja: '文字を大きく', ko: '글자 크게', id: 'Teks Lebih Besar', vi: 'Chữ lớn hơn', ms: 'Teks Lebih Besar' },
  { th: 'ตัวปกติ', en: 'Normal Text', zh: '标准字体', ja: '標準サイズ', ko: '기본 글자', id: 'Teks Normal', vi: 'Cỡ chữ thường', ms: 'Teks Biasa' },
  { th: 'มุมมองแบบรายการอ่านง่าย', en: 'Readable list view', zh: '列表阅读视图', ja: 'リスト表示', ko: '목록 보기', id: 'Tampilan Daftar', vi: 'Xem dạng danh sách', ms: 'Paparan Senarai' },
  { th: 'อ่านง่าย', en: 'List', zh: '列表', ja: 'リスト', ko: '목록', id: 'Daftar', vi: 'Danh sách', ms: 'Senarai' },
  { th: 'การ์ด', en: 'Cards', zh: '卡片', ja: 'カード', ko: '카드', id: 'Kartu', vi: 'Thẻ', ms: 'Kad' },
  { th: 'ตารางงานและกิจกรรมของ DICE', en: 'DICE Schedule & Events', zh: 'DICE 日程与活动安排', ja: 'DICE スケジュール＆イベント', ko: 'DICE 스케줄 및 이벤트', id: 'Jadwal & Acara DICE', vi: 'Lịch trình & Sự kiện DICE', ms: 'Jadual & Acara DICE' },
  { th: 'ดูตารางงานทั้งหมด →', en: 'Full Schedule →', zh: '查看完整日程 →', ja: '全スケジュール →', ko: '전체 스케줄 →', id: 'Jadwal Lengkap →', vi: 'Xem toàn bộ lịch →', ms: 'Jadual Penuh →' },
  { th: 'ดูผลงานทั้งหมด →', en: 'Explore Works →', zh: '探索全部作品 →', ja: 'すべての作品 →', ko: '전체 작품 보기 →', id: 'Jelajahi Karya →', vi: 'Xem tất cả tác phẩm →', ms: 'Teroka Karya →' },
  { th: 'ผลงานและสื่อ', en: 'Works & Media', zh: '作品与媒体', ja: '作品・メディア', ko: '작품 및 미디어', id: 'Karya & Media', vi: 'Tác phẩm & Media', ms: 'Karya & Media' },
  { th: 'ดูสมาชิกทั้งหมด →', en: 'All Members →', zh: '查看全体成员 →', ja: 'メンバー一覧 →', ko: '전체 멤버 보기 →', id: 'Semua Anggota →', vi: 'Tất cả thành viên →', ms: 'Semua Ahli →' },
  { th: 'รู้จักสมาชิก DICE', en: 'Meet DICE Members', zh: '认识 DICE 成员', ja: 'DICE メンバー紹介', ko: 'DICE 멤버 소개', id: 'Kenali Anggota DICE', vi: 'Làm quen thành viên DICE', ms: 'Kenali Ahli DICE' },
  { th: 'ดูปฏิทินตารางงาน', en: 'View #DICESCHEDULE', zh: '查看 #DICESCHEDULE 日历', ja: '#DICESCHEDULE カレンダーを見る', ko: '#DICESCHEDULE 캘린더 보기', id: 'Lihat Kalendar #DICESCHEDULE', vi: 'Xem lịch #DICESCHEDULE', ms: 'Lihat Kalendar #DICESCHEDULE' },
  { th: 'รู้จักสมาชิก DICE ทั้ง 10 คน (ชื่อจริง · ชื่อเล่น · วันเกิด · อายุ · ช่องทางติดตาม)', en: 'DICE Members Directory (All 10)', zh: 'DICE 全体 10 位成员档案与官方账号', ja: 'DICE 全10メンバープロフィール・SNS', ko: 'DICE 멤버 10인 프로필 및 공식 계정', id: 'Direktori Anggota DICE (10 Orang)', vi: 'Hồ sơ 10 thành viên DICE', ms: 'Direktori Ahli DICE (Semua 10)' },
  { th: 'ดูหน้าโปรไฟล์สมาชิกเต็ม →', en: 'Full Member Profiles →', zh: '查看完整成员档案 →', ja: 'メンバー詳細ページへ →', ko: '전체 멤버 프로필 →', id: 'Profil Anggota Lengkap →', vi: 'Xem hồ sơ đầy đủ →', ms: 'Profil Ahli Penuh →' },
  { th: 'ช่องทางหลัก DICE, YouTube และ Streaming Platforms', en: 'Official DICE Channels, YouTube & Streaming', zh: 'DICE 官方渠道、YouTube 与音乐流媒体', ja: 'DICE 公式SNS・YouTube・配信サービス', ko: 'DICE 공식 채널 · YouTube · 스트리밍', id: 'Kanal Resmi DICE, YouTube & Streaming', vi: 'Kênh chính thức DICE, YouTube & Nhạc số', ms: 'Saluran Rasmi DICE, YouTube & Penstriman' },
  { th: 'ช่องทางโซเชียลมีเดียทางการของวง DICE', en: 'DICE Official Social Media', zh: 'DICE 官方社交媒体', ja: 'DICE 公式ソーシャルメディア', ko: 'DICE 공식 소셜 미디어', id: 'Media Sosial Resmi DICE', vi: 'Mạng xã hội chính thức của DICE', ms: 'Media Sosial Rasmi DICE' },
  { th: 'อีเมลติดต่อสังกัด SONRAY MUSIC', en: 'SONRAY MUSIC Official Emails', zh: 'SONRAY MUSIC 官方联系邮箱', ja: 'SONRAY MUSIC 公式連絡先', ko: 'SONRAY MUSIC 공식 이메일', id: 'Email Resmi SONRAY MUSIC', vi: 'Email chính thức SONRAY MUSIC', ms: 'E-mel Rasmi SONRAY MUSIC' },
  { th: 'ข้อมูล ณ วันที่ 17 มีนาคม 2024', en: 'Profile data as of March 17, 2024', zh: '资料截至 2024 年 3 月 17 日', ja: '2024年3月17日時点の情報', ko: '2024년 3월 17일 기준 정보', id: 'Data profil per 17 Maret 2024', vi: 'Thông tin cập nhật ngày 17/03/2024', ms: 'Data profil setakat 17 Mac 2024' },
  { th: 'วันเกิด:', en: 'Birthday:', zh: '生日：', ja: '誕生日：', ko: '생일:', id: 'Ulang Tahun:', vi: 'Ngày sinh:', ms: 'Tarikh Lahir:' },
  { th: 'วันเกิด', en: 'Birthday', zh: '生日', ja: '誕生日', ko: '생일', id: 'Ulang Tahun', vi: 'Ngày sinh', ms: 'Tarikh Lahir' },
  { th: 'เริ่มเทรนนิ่ง', en: 'Trainee Since', zh: '练习生时期', ja: '練習生開始', ko: '연습생 시작', id: 'Mulai Pelatihan', vi: 'Bắt đầu thực tập', ms: 'Mula Latihan' },
  { th: 'น้ำหนัก / ส่วนสูง', en: 'Weight / Height', zh: '体重 / 身高', ja: '体重 / 身長', ko: '체중 / 신장', id: 'Berat / Tinggi', vi: 'Cân nặng / Chiều cao', ms: 'Berat / Tinggi' },
  { th: 'กรุ๊ปเลือด / ราศี', en: 'Blood / Zodiac', zh: '血型 / 星座', ja: '血液型 / 星座', ko: '혈액형 / 별자리', id: 'Golongan Darah / Zodiak', vi: 'Nhóm máu / Cung', ms: 'Jenis Darah / Zodiak' },
  { th: 'แท็กทางการ:', en: 'Official Tags:', zh: '官方标签：', ja: '公式タグ：', ko: '공식 태그:', id: 'Tagar Resmi:', vi: 'Thẻ chính thức:', ms: 'Tag Rasmi:' },
  { th: 'แฮชแท็กหลักของวง:', en: 'Official Group Hashtags:', zh: '组合官方话题标签：', ja: 'グループ公式ハッシュタグ：', ko: '공식 그룹 해시태그:', id: 'Tagar Resmi Grup:', vi: 'Hashtag chính thức của nhóm:', ms: 'Tanda Pagar Rasmi Kumpulan:' },
  { th: 'ช่องทางทางการของ DICE (SONRAY MUSIC):', en: 'Official DICE Channels (SONRAY MUSIC):', zh: 'DICE 官方渠道 (SONRAY MUSIC)：', ja: 'DICE 公式チャンネル (SONRAY MUSIC)：', ko: 'DICE 공식 채널 (SONRAY MUSIC):', id: 'Kanal Resmi DICE (SONRAY MUSIC):', vi: 'Kênh chính thức DICE (SONRAY MUSIC):', ms: 'Saluran Rasmi DICE (SONRAY MUSIC):' },

  // Footer & Cookie & Legal
  { th: 'ข้อกำหนดการใช้งาน', en: 'Terms of Service', zh: '服务条款', ja: '利用規約', ko: '이용약관', id: 'Ketentuan Layanan', vi: 'Điều khoản dịch vụ', ms: 'Terma Perkhidmatan' },
  { th: 'นโยบายความเป็นส่วนตัว', en: 'Privacy Policy', zh: '隐私政策', ja: 'プライバシーポリシー', ko: '개인정보 처리방침', id: 'Kebijakan Privasi', vi: 'Chính sách bảo mật', ms: 'Dasar Privasi' },
  { th: 'จัดการคุกกี้', en: 'Cookie Settings', zh: 'Cookie 设置', ja: 'Cookie 設定', ko: '쿠키 설정', id: 'Pengaturan Cookie', vi: 'Cài đặt Cookie', ms: 'Tetapan Kuki' },
  {
    th: 'PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับอิสระที่จัดทำขึ้นเพื่อสนับสนุนและเผยแพร่ข้อมูลเกี่ยวกับ DICE โดยไม่ได้มีความเกี่ยวข้องอย่างเป็นทางการกับศิลปิน ค่ายเพลง หรือต้นสังกัดแต่อย่างใด ลิขสิทธิ์ของเนื้อหาและผลงานที่เป็นของบุคคลที่สามเป็นของเจ้าของสิทธิ์นั้น ๆ',
    en: 'PRIZEFORDICE.COM is an independent fan-made website and is not affiliated with, endorsed by, or officially associated with DICE or their management. All rights to third-party content belong to their respective owners.',
    zh: 'PRIZEFORDICE.COM 是由粉丝自发运营的独立支持网站，与 DICE 组合及其经纪公司无任何官方隶属或合作关系。所有第三方内容与作品版权均归原权利人所有。',
    ja: 'PRIZEFORDICE.COM はファンによる独立した応援サイトであり、DICE および所属事務所とは一切の公式な関係はありません。第三者に帰属するすべてのコンテンツの権利は各権利所有者に帰属します。',
    ko: 'PRIZEFORDICE.COM은 DICE를 응원하기 위해 제작된 독립 팬 웹사이트이며, 아티스트 및 소속사와 공식적인 관련이 없습니다. 모든 제3자 콘텐츠의 권리는 각 원저작권자에게 있습니다.',
    id: 'PRIZEFORDICE.COM adalah situs web independen buatan penggemar dan tidak berafiliasi dengan, didukung oleh, atau terkait secara resmi dengan DICE maupun manajemen mereka. Seluruh hak atas konten pihak ketiga dimiliki oleh masing-masing pemiliknya.',
    vi: 'PRIZEFORDICE.COM là trang web độc lập do người hâm mộ xây dựng để ủng hộ DICE và không liên kết chính thức với nghệ sĩ hay công ty quản lý. Mọi bản quyền nội dung bên thứ ba thuộc về chủ sở hữu tương ứng.',
    ms: 'PRIZEFORDICE.COM ialah laman web bebas buatan peminat dan tidak bergabung atau disahkan secara rasmi oleh DICE atau pihak pengurusan mereka. Semua hak kandungan pihak ketiga adalah milik pemilik masing-masing.',
  },
  { th: 'ยอมรับทั้งหมด', en: 'Accept All', zh: '全部接受', ja: 'すべて同意', ko: '모두 허용', id: 'Terima Semua', vi: 'Chấp nhận tất cả', ms: 'Terima Semua' },
  { th: 'อนุญาตคุกกี้ทั้งหมด', en: 'Accept All', zh: '允许全部 Cookie', ja: 'すべて許可', ko: '모두 허용', id: 'Izinkan Semua', vi: 'Chấp nhận tất cả', ms: 'Terima Semua' },
  { th: 'เฉพาะที่จำเป็น', en: 'Necessary Only', zh: '仅必要 Cookie', ja: '必須のみ', ko: '필수 항목만', id: 'Hanya yang Diperlukan', vi: 'Chỉ cần thiết', ms: 'Perlu Sahaja' },
  { th: 'เฉพาะคุกกี้ที่จำเป็น', en: 'Essential Only', zh: '仅必要 Cookie', ja: '必須のみ許可', ko: '필수 쿠키만', id: 'Hanya Cookie Penting', vi: 'Chỉ cookie thiết yếu', ms: 'Kuki Penting Sahaja' },
  { th: 'ตั้งค่าคุกกี้', en: 'Customize', zh: '自定义设置', ja: '設定をカスタマイズ', ko: '설정 변경', id: 'Sesuaikan', vi: 'Tùy chỉnh', ms: 'Sesuaikan' },
  { th: 'เว็บไซต์นี้ใช้คุกกี้เพื่อประสบการณ์ใช้งานที่ดีขึ้น', en: 'Cookie Preferences', zh: '本网站使用 Cookie 以提供更好的浏览体验', ja: '当サイトではより良い体験のため Cookie を使用しています', ko: '더 나은 이용 경험을 위해 쿠키를 사용합니다', id: 'Preferensi Cookie', vi: 'Tùy chọn Cookie', ms: 'Keutamaan Kuki' },

  // Dice Roll, Gallery, Search, Help, Contact, Extension, Legal
  { th: 'วันนี้ทอยได้เลขอะไร?', en: 'Roll the Dice for Today', zh: '今天掷出哪一面？', ja: '今日のサイコロを振ろう', ko: '오늘의 주사위를 굴려보세요', id: 'Lempar Dadu Hari Ini', vi: 'Tung xúc xắc hôm nay', ms: 'Lontar Dadu Hari Ini' },
  { th: 'ทอยลูกเต๋าคู่ 3 มิติเพื่อสุ่มเปิดไฮไลต์ของ DICE', en: 'Roll Two 3D Prism Dice', zh: '掷出两颗 3D 棱镜骰子', ja: '2つの3Dサイコロを振る', ko: '3D 주사위 2개 굴리기', id: 'Lempar Dua Dadu Prisma 3D', vi: 'Tung hai xúc xắc 3D', ms: 'Lontar Dua Dadu 3D' },
  { th: 'ทอยลูกเต๋า 2 ลูก · ROLL 2 DICE', en: 'ROLL 2 DICE', zh: '掷出两颗骰子 · ROLL 2 DICE', ja: 'サイコロを2つ振る · ROLL 2 DICE', ko: '주사위 2개 굴리기 · ROLL 2 DICE', id: 'LEMPAR 2 DADU · ROLL 2 DICE', vi: 'TUNG 2 XÚC XẮC · ROLL 2 DICE', ms: 'LONTAR 2 DADU · ROLL 2 DICE' },
  { th: 'เปิดดูรายละเอียด', en: 'Open Details', zh: '查看详情', ja: '詳細を見る', ko: '자세히 보기', id: 'Lihat Detail', vi: 'Xem chi tiết', ms: 'Lihat Butiran' },
  { th: 'คลังสื่อชุมชน PRIZE', en: 'PRIZE Community Archive', zh: 'PRIZE 粉丝共创图库', ja: 'PRIZE コミュニティギャラリー', ko: 'PRIZE 커뮤니티 아카이브', id: 'Galeri Komunitas PRIZE', vi: 'Thư viện cộng đồng PRIZE', ms: 'Galeri Komuniti PRIZE' },
  { th: 'คลังสื่อ DICE (Image & Video)', en: 'DICE Gallery — Image & Video', zh: 'DICE 图库 — 照片与视频', ja: 'DICE ギャラリー — 写真・動画', ko: 'DICE 갤러리 — 사진 및 영상', id: 'Galeri DICE — Foto & Video', vi: 'Thư viện DICE — Ảnh & Video', ms: 'Galeri DICE — Foto & Video' },
  { th: 'เปิดหน้าต่างแกลเลอรีเต็ม →', en: 'Open Full Gallery →', zh: '打开完整图库 →', ja: 'ギャラリー全体を見る →', ko: '전체 갤러리 열기 →', id: 'Buka Galeri Lengkap →', vi: 'Mở toàn bộ thư viện →', ms: 'Buka Galeri Penuh →' },
  { th: 'เพิ่มรูปภาพ / วิดีโอ', en: 'Upload Media', zh: '上传照片 / 视频', ja: '写真・動画をアップロード', ko: '사진 / 영상 업로드', id: 'Unggah Media', vi: 'Tải lên ảnh / video', ms: 'Muat Naik Media' },
  { th: 'เพิ่มรูป', en: 'Upload', zh: '上传', ja: '投稿', ko: '업로드', id: 'Unggah', vi: 'Tải lên', ms: 'Muat naik' },
  { th: 'ทั้งหมด', en: 'All', zh: '全部', ja: 'すべて', ko: '전체', id: 'Semua', vi: 'Tất cả', ms: 'Semua' },
  { th: 'รูปภาพ', en: 'Images', zh: '图片', ja: '写真', ko: '이미지', id: 'Gambar', vi: 'Hình ảnh', ms: 'Gambar' },
  { th: 'วิดีโอ', en: 'Videos', zh: '视频', ja: '動画', ko: '동영상', id: 'Video', vi: 'Video', ms: 'Video' },
  { th: 'สำหรับคุณ', en: 'For You', zh: '为你推荐', ja: 'おすすめ', ko: '추천', id: 'Untuk Anda', vi: 'Dành cho bạn', ms: 'Untuk Anda' },
  { th: 'คลังของฉัน (PRIZE Profile)', en: 'My Archive (PRIZE Profile)', zh: '我的图库档案', ja: 'マイアーカイブ', ko: '내 아카이브', id: 'Arsip Saya', vi: 'Kho của tôi', ms: 'Arkib Saya' },
  { th: 'กลับไปดูฟีดรูปภาพทั้งหมด', en: 'Back to Gallery Feed', zh: '返回图库动态', ja: 'ギャラリー一覧に戻る', ko: '갤러리 피드로 돌아가기', id: 'Kembali ke Galeri', vi: 'Quay lại thư viện', ms: 'Kembali ke Galeri' },
  { th: 'กลับหน้าแรก Gallery', en: 'Back to Home Feed', zh: '返回图库首页', ja: 'ギャラリーホームへ戻る', ko: '갤러리 홈으로', id: 'Kembali ke Beranda Galeri', vi: 'Về trang đầu thư viện', ms: 'Kembali ke Utama Galeri' },
  { th: 'จัดการบัญชี / โพสต์', en: 'Manage Account & Posts', zh: '管理账号与投稿', ja: 'アカウント・投稿管理', ko: '계정 및 게시물 관리', id: 'Kelola Akun & Unggahan', vi: 'Quản lý tài khoản & bài đăng', ms: 'Urus Akaun & Siaran' },
  { th: 'ค้นหารูปภาพและวิดีโอ DICE', en: 'Search DICE Photos & Videos', zh: '搜索 DICE 照片和视频', ja: 'DICE の写真・動画を検索', ko: 'DICE 사진 및 영상 검색', id: 'Cari Foto & Video DICE', vi: 'Tìm kiếm ảnh & video DICE', ms: 'Cari Foto & Video DICE' },
  { th: 'ค้นหาข้อมูล DICE ทั้งหมด', en: 'Search Everything DICE', zh: '全站搜索 DICE 内容', ja: 'DICE すべてを検索', ko: 'DICE 전체 검색', id: 'Cari Semua Tentang DICE', vi: 'Tìm kiếm mọi thứ về DICE', ms: 'Cari Semua Mengenai DICE' },
  { th: 'คำค้นยอดนิยม:', en: 'Popular:', zh: '热门搜索：', ja: '人気の検索：', ko: '인기 검색어:', id: 'Populer:', vi: 'Phổ biến:', ms: 'Popular:' },
  { th: 'คำค้นแนะนำ:', en: 'Suggested:', zh: '推荐搜索：', ja: 'おすすめキーワード：', ko: '추천 검색어:', id: 'Disarankan:', vi: 'Gợi ý:', ms: 'Cadangan:' },
  { th: 'เปิดหน้าค้นหาเต็มรูปแบบ →', en: 'Open Full Search Page →', zh: '打开完整搜索页 →', ja: '検索ページを開く →', ko: '전체 검색 페이지 →', id: 'Buka Halaman Pencarian →', vi: 'Mở trang tìm kiếm →', ms: 'Buka Laman Carian →' },
  { th: 'ล้าง', en: 'Clear', zh: '清空', ja: 'クリア', ko: '지우기', id: 'Hapus', vi: 'Xóa', ms: 'Kosongkan' },
  { th: 'คัดลอกแล้ว', en: 'Copied', zh: '已复制', ja: 'コピー済み', ko: '복사됨', id: 'Disalin', vi: 'Đã sao chép', ms: 'Disalin' },
  { th: 'คัดลอก', en: 'Copy', zh: '复制', ja: 'コピー', ko: '복사', id: 'Salin', vi: 'Sao chép', ms: 'Salin' },

  // Help & Contact & Legal & Extensions
  { th: 'ศูนย์ช่วยเหลือและคำแนะนำการใช้งาน', en: 'Help Center & Usage Guide', zh: '帮助中心与使用指南', ja: 'ヘルプセンター・ご利用ガイド', ko: '도움말 센터 및 이용 가이드', id: 'Pusat Bantuan & Panduan', vi: 'Trung tâm trợ giúp & Hướng dẫn', ms: 'Pusat Bantuan & Panduan' },
  { th: 'เปิดคู่มือพี่ไพรซ์', en: "Open P'PRIZE Guide", zh: '打开 PRIZE 指南', ja: 'PRIZE ガイドを開く', ko: 'PRIZE 가이드 열기', id: 'Buka Panduan PRIZE', vi: 'Mở hướng dẫn PRIZE', ms: 'Buka Panduan PRIZE' },
  { th: 'แจ้งปัญหา / ติดต่อทีมงาน', en: 'Contact Us', zh: '联系支持团队', ja: 'お問い合わせ', ko: '문의하기', id: 'Hubungi Kami', vi: 'Liên hệ chúng tôi', ms: 'Hubungi Kami' },
  { th: 'คำถามที่พบบ่อย (FAQ)', en: 'Frequently Asked Questions', zh: '常见问题 (FAQ)', ja: 'よくある質問 (FAQ)', ko: '자주 묻는 질문 (FAQ)', id: 'Pertanyaan Umum (FAQ)', vi: 'Câu hỏi thường gặp (FAQ)', ms: 'Soalan Lazim (FAQ)' },
  { th: 'ช่องทางติดต่อและติดตาม PRIZE FOR DICE', en: 'Official PRIZE FOR DICE Channels', zh: 'PRIZE FOR DICE 官方联系与关注渠道', ja: 'PRIZE FOR DICE 公式チャンネル', ko: 'PRIZE FOR DICE 공식 채널', id: 'Kanal Resmi PRIZE FOR DICE', vi: 'Kênh chính thức PRIZE FOR DICE', ms: 'Saluran Rasmi PRIZE FOR DICE' },
  { th: 'ช่องทางการติดต่อและโซเชียล', en: 'Contact & Social Channels', zh: '联系方式与社交账号', ja: '連絡先・ソーシャルメディア', ko: '연락처 및 소셜 채널', id: 'Kontak & Media Sosial', vi: 'Kênh liên hệ & Mạng xã hội', ms: 'Saluran Hubungi & Sosial' },
  { th: 'ช่องทางโซเชียลมีเดียของเว็บไซต์', en: 'Official Social Media', zh: '官方社交媒体', ja: '公式ソーシャルメディア', ko: '공식 소셜 미디어', id: 'Media Sosial Resmi', vi: 'Mạng xã hội chính thức', ms: 'Media Sosial Rasmi' },
  { th: 'ส่งข้อความติดต่อทีมงาน', en: 'Send a Message', zh: '发送留言', ja: 'メッセージを送信', ko: '메시지 보내기', id: 'Kirim Pesan', vi: 'Gửi tin nhắn', ms: 'Hantar Mesej' },
  { th: 'ส่งข้อความ', en: 'Send Message', zh: '提交发送', ja: '送信する', ko: '전송하기', id: 'Kirim Pesan', vi: 'Gửi tin nhắn', ms: 'Hantar Mesej' },
  { th: 'โปรดกรอกชื่อ', en: 'Enter your name', zh: '请输入您的名字', ja: 'お名前を入力', ko: '이름을 입력하세요', id: 'Masukkan nama Anda', vi: 'Nhập tên của bạn', ms: 'Masukkan nama anda' },
  { th: 'โปรดกรอกอีเมล', en: 'Enter your email', zh: '请输入邮箱地址', ja: 'メールアドレスを入力', ko: '이메일을 입력하세요', id: 'Masukkan email Anda', vi: 'Nhập email của bạn', ms: 'Masukkan e-mel anda' },
  { th: 'ระบุหัวข้อที่ต้องการติดต่อ...', en: 'Specify your topic...', zh: '请填写主题...', ja: '件名を入力...', ko: '주제를 입력하세요...', id: 'Tuliskan topik...', vi: 'Nhập chủ đề...', ms: 'Nyatakan topik...' },
  { th: 'แจ้งรายละเอียดที่ต้องการติดต่อหรือสอบถาม...', en: 'Enter details...', zh: '请输入详细内容...', ja: '詳細内容を入力...', ko: '세부 내용을 입력하세요...', id: 'Masukkan rincian...', vi: 'Nhập chi tiết...', ms: 'Masukkan butiran...' },
  { th: 'ติดต่อผู้ดูแลเว็บไซต์', en: 'Contact PRIZEFORDICE', zh: '联系网站管理员', ja: 'サイト運営者へ連絡', ko: '웹사이트 문의', id: 'Hubungi PRIZEFORDICE', vi: 'Liên hệ PRIZEFORDICE', ms: 'Hubungi PRIZEFORDICE' },
  { th: 'Extension เครื่องมือติดตามสำหรับ PRIZE', en: 'Fan Tracking Extensions for PRIZE', zh: 'PRIZE 粉丝应援追踪扩展', ja: 'PRIZE ファン向け追跡ツール', ko: 'PRIZE 팬 트래킹 확장 도구', id: 'Ekstensi Pelacakan Penggemar PRIZE', vi: 'Tiện ích theo dõi dành cho PRIZE', ms: 'Sambungan Penjejakan Peminat PRIZE' },
  { th: 'กลับไปหน้า Extension', en: 'Back to Extensions', zh: '返回扩展中心', ja: '拡張機能へ戻る', ko: '확장 기능으로 돌아가기', id: 'Kembali ke Ekstensi', vi: 'Quay lại Tiện ích', ms: 'Kembali ke Sambungan' },
  { th: 'กลับไปหน้า Extension ทั้งหมด', en: 'Back to All Extensions', zh: '返回全部扩展工具', ja: 'すべての拡張機能に戻る', ko: '모든 확장 기능으로', id: 'Kembali ke Semua Ekstensi', vi: 'Quay lại tất cả tiện ích', ms: 'Kembali ke Semua Sambungan' },
  {
    th: 'ขณะนี้อยู่ในระหว่างการปรับปรุงข้อมูล ขออภัยในความไม่สะดวก',
    en: 'Information is currently being updated. We apologize for any inconvenience.',
    zh: '信息正在更新维护中，给您带来不便敬请谅解。',
    ja: '現在情報を更新中です。ご不便をおかけして申し訳ございません。',
    ko: '현재 정보를 업데이트 중입니다. 불편을 드려 죄송합니다.',
    id: 'Informasi sedang dalam proses pembaruan. Mohon maaf atas ketidaknyamanannya.',
    vi: 'Thông tin hiện đang được cập nhật. Xin lỗi vì sự bất tiện này.',
    ms: 'Maklumat sedang dalam proses pengemaskinian. Harap maaf atas kesulitan ini.',
  },
  { th: 'คู่มือสำคัญที่ควรรู้', en: 'Essential Quick Guides', zh: '重要使用指南', ja: '基本ガイド', ko: '필수 이용 가이드', id: 'Panduan Penting', vi: 'Hướng dẫn cần thiết', ms: 'Panduan Penting' },
  { th: 'คำแนะนำสำคัญในการใช้งาน', en: 'Essential Usage Tips', zh: '重要使用提示', ja: 'ご利用上のヒント', ko: '주요 이용 팁', id: 'Tips Penggunaan Penting', vi: 'Lưu ý sử dụng quan trọng', ms: 'Petua Penggunaan Penting' },
];

const LOOKUP_MAPS: Record<SupportedTargetLang, Map<string, string>> = {
  en: new Map(),
  zh: new Map(),
  ja: new Map(),
  ko: new Map(),
  id: new Map(),
  vi: new Map(),
  ms: new Map(),
};

for (const row of UI_PHRASEBOOK) {
  const langs: SupportedTargetLang[] = ['en', 'zh', 'ja', 'ko', 'id', 'vi', 'ms'];
  for (const target of langs) {
    const translated = row[target];
    if (!translated) continue;
    if (row.th) {
      LOOKUP_MAPS[target].set(row.th.trim(), translated);
    }
    if (row.en) {
      LOOKUP_MAPS[target].set(row.en.trim(), translated);
    }
  }
}

export function lookupUiTranslation(text: string, targetLang: string): string | null {
  if (!text || targetLang === 'th') return null;
  const normalizedLang = targetLang.trim().toLowerCase() as SupportedTargetLang;
  const map = LOOKUP_MAPS[normalizedLang];
  if (!map) return null;
  const trimmed = text.trim();
  const exact = map.get(trimmed);
  if (exact) return exact;

  // Handle "Last updated: ..." / "อัปเดตเว็บไซต์ล่าสุด: ..."
  if (trimmed.startsWith('Last updated:') || trimmed.startsWith('อัปเดตเว็บไซต์ล่าสุด:')) {
    const datePart = trimmed.replace(/^(?:Last updated:|อัปเดตเว็บไซต์ล่าสุด:)/, '').trim();
    const prefixMap: Record<SupportedTargetLang, string> = {
      en: 'Last updated:',
      zh: '最后更新：',
      ja: '最終更新：',
      ko: '최종 업데이트:',
      id: 'Terakhir diperbarui:',
      vi: 'Cập nhật lần cuối:',
      ms: 'Kemaskini terakhir:',
    };
    return `${prefixMap[normalizedLang]} ${datePart}`;
  }

  // Handle "· จดหมายถึงซันเรย์" / "· จดหมายถึงSONRAY" footer links
  if (
    trimmed === '· จดหมายถึงซันเรย์' ||
    trimmed === 'จดหมายถึงซันเรย์' ||
    trimmed === '· จดหมายถึงSONRAY' ||
    trimmed === 'จดหมายถึงSONRAY'
  ) {
    const letterPrefix = trimmed.startsWith('· ') ? '· ' : '';
    const mapLetter: Record<SupportedTargetLang, string> = {
      en: 'Letter to SONRAY',
      zh: '致 SONRAY 的信',
      ja: 'SONRAY への手紙',
      ko: 'SONRAY에게 보내는 편지',
      id: 'Surat untuk SONRAY',
      vi: 'Thư gửi SONRAY',
      ms: 'Surat kepada SONRAY',
    };
    return `${letterPrefix}${mapLetter[normalizedLang]}`;
  }

  // Handle "Like (N)" / "ถูกใจ (N)"
  const likeMatch = trimmed.match(/^(?:Like|ถูกใจ)\s*\((\d+)\)$/);
  if (likeMatch) {
    const likeWord: Record<SupportedTargetLang, string> = {
      en: 'Like',
      zh: '点赞',
      ja: 'いいね',
      ko: '좋아요',
      id: 'Suka',
      vi: 'Thích',
      ms: 'Suka',
    };
    return `${likeWord[normalizedLang]} (${likeMatch[1]})`;
  }

  // Handle "N reads" / "N ครั้งที่อ่าน"
  const readsMatch = trimmed.match(/^(\d+)\s*(?:reads|ครั้งที่อ่าน)$/);
  if (readsMatch) {
    const readWord: Record<SupportedTargetLang, string> = {
      en: 'reads',
      zh: '次阅读',
      ja: '回閲覧',
      ko: '회 읽음',
      id: 'kali dibaca',
      vi: 'lượt đọc',
      ms: 'kali dibaca',
    };
    return `${readsMatch[1]} ${readWord[normalizedLang]}`;
  }

  // Handle "All N DICE Members" / "สมาชิกทั้ง N คนของ DICE"
  const membersCountMatch = trimmed.match(/^(?:All\s+(\d+)\s+DICE Members|สมาชิกทั้ง\s+(\d+)\s+คนของ DICE)$/);
  if (membersCountMatch) {
    const num = membersCountMatch[1] || membersCountMatch[2];
    const tpl: Record<SupportedTargetLang, string> = {
      en: `All ${num} DICE Members`,
      zh: `DICE 全部 ${num} 位成员`,
      ja: `DICE 全 ${num} 名のメンバー`,
      ko: `DICE 멤버 전체 ${num}명`,
      id: `Semua ${num} Anggota DICE`,
      vi: `Tất cả ${num} thành viên DICE`,
      ms: `Semua ${num} Ahli DICE`,
    };
    return tpl[normalizedLang];
  }

  return null;
}
