export type Intensity = 0 | 1 | 2; // 0 = Giảm cường độ, 1 = Giữ nguyên, 2 = Tăng cường độ

export interface Session {
  a: number; // chỉ số trong bảng hoạt động
  min: number; // thời lượng phút
  lv: Intensity;
  /** Tạ của buổi (bản ≤ 4.2). Bản 4.5 bỏ ô nhập tạ; giữ trường để đọc dữ liệu cũ. */
  weightKg?: number;
}

export type Oil = 'none' | 'low' | 'high';
export type Result = 'ok' | 'fail' | null;

export interface Day {
  work: boolean; // đã tập xong các buổi
  eat: number; // kcal đã ăn, 0 = chưa nhập
  sugar: number; // g
  oil: Oil;
  prot: number; // g
  res: Result; // null = chưa báo cáo
  reason: string; // lý do nghỉ
  /** Số bước chân trong ngày (nhiệm vụ hệ thống). Dữ liệu cũ không có -> không chấm mục này. */
  steps?: number;
  ss: Session[]; // ss[0] là buổi chính, còn lại là buổi thêm
}

export type Gender = 'male' | 'female';

export interface Settings {
  base: number;
  def: number;
  goal: number;
  sug: number;
  protMin: number;
  /** Mục tiêu bước chân mỗi ngày, mặc định DEFAULTS.stepGoal. */
  stepGoal?: number;
  heightCm?: number;
  age?: number;
  gender?: Gender; // mặc định nam nếu chưa chọn
  /** Mức vận động ngoài buổi tập, dùng để tính TDEE. */
  activity?: ActivityLevel;
  alarm: string; // "HH:mm"
  /** Bật thông báo nhắc tập lúc `alarm` nếu chưa xác nhận buổi tập (chỉ app Android). */
  remind?: boolean;
  /** Nhắc ôn TOEIC nhiều lần mỗi ngày, kể cả khi không mở app (chỉ app Android). Mặc định bật. */
  studyRemind?: boolean;
  /** Tự tính mục tiêu đường/protein/bước chân theo chỉ số cơ thể (mặc định bật). Tắt thì dùng số tự nhập. */
  autoTargets?: boolean;
  /** Tự ghi file sao lưu JSON mỗi tuần vào Documents/FitPlan (chỉ app Android). */
  autoBackup?: boolean;
  /** Ngày ghi bản sao lưu gần nhất, 'YYYY-MM-DD'. */
  lastBackup?: string;
  /** Địa chỉ API tương thích OpenAI cho chat Nhãn Thần, ví dụ 'https://api.openai.com/v1'. */
  aiBaseUrl?: string;
  /** Tên model gửi kèm khi gọi API. */
  aiModel?: string;
  /** Âm thanh của app (mặc định bật). */
  sound?: boolean;
  /** Kỹ năng Dịch câu (Nhãn Thần Lv6) tự hiện lên màn hình (mặc định bật). */
  autoTranslate?: boolean;
}

/** Một lần mua trong shop. */
export interface Purchase {
  id: string;
  price: number;
  /** Ngày mua 'YYYY-MM-DD'. */
  date: string;
  ts: number;
}

/** Shop tinh thạch: đã mua gì, đang dùng gì, còn bao nhiêu vé. */
export interface ShopState {
  purchases: Purchase[];
  /** Món dùng lâu dài đã sở hữu (âm thanh, hiệu ứng, skin). */
  owned: string[];
  equipped: { voice?: string; skin?: string; effects: string[] };
  /** Vé cập nhật Tình trạng cơ thể chưa dùng. */
  tickets: number;
  /** Vé cứu chuỗi chưa dùng (giữ tối đa 1). */
  streakTickets: number;
  /** Các ngày đã dùng vé cứu chuỗi: không cộng chuỗi nhưng cũng không làm đứt. */
  streakSaves: string[];
  /** Thưởng chuỗi đã nhận theo ngày: 'YYYY-MM-DD' -> số tinh thạch. */
  streakClaims: Record<string, number>;
  /**
   * Tinh thạch kiếm theo luật cũ (trước bản 4.0), chốt cứng lúc nâng cấp để
   * số dư không đổi. Các ngày từ `until` trở đi tính theo luật mới.
   */
  legacy: { until: string; crystals: number };
}

export type ToeicSkill = 'listening' | 'reading';

export interface VocabWord {
  id: string;
  en: string;
  vi: string;
  /** Phiên âm IPA, ví dụ '/ˈskedʒuːl/'. */
  ipa?: string;
  /** Từ loại: n, v, adj, adv, phrase… */
  pos?: string;
  /** Kỹ năng TOEIC: nghe hay đọc. */
  skill?: ToeicSkill;
  addedAt: string; // khóa ngày 'YYYY-MM-DD'
  ts: number; // timestamp tạo (ms)
}

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive';

/**
 * Tình trạng cơ thể, nhập theo mẫu giấy InBody.
 * Mọi chỉ số đều tuỳ chọn: 0 nghĩa là "không đo / bỏ trống".
 */
/** Phần cơ thể được đánh giá riêng (theo phiếu InBody). */
export type BodyPartKey = 'armR' | 'armL' | 'trunk' | 'legR' | 'legL';

/**
 * Đánh giá từng phần theo phiếu InBody, tính bằng % so với chuẩn (100 = chuẩn).
 * `fat`: mỡ của phần đó (càng cao càng cần giảm); `lean`: cơ nạc (càng thấp càng cần tập).
 */
export type SegmentRatings = Partial<Record<BodyPartKey, { fat?: number; lean?: number }>>;

export interface BodyCheck {
  kg: number; // Weight (kg) — bắt buộc
  smm: number; // SMM: khối cơ xương (kg)
  fatPct: number; // PBF: tỉ lệ mỡ (%)
  bmi: number; // BMI (kg/m²)
  bmr: number; // Basal Metabolic Rate (kcal) — lấy từ giấy
  activity: ActivityLevel; // mức vận động, để tính calo khuyến nghị
  note: string; // Cảm nhận
  ts: number; // Thời điểm đo (ms): giờ ghi trên phiếu nếu có, không thì lúc lưu
  /** Ngày đo 'YYYY-MM-DD' (ngày trên phiếu hoặc ngày nhập). Bản cũ không có: dùng khoá 'YYYY-MM'. */
  date?: string;
  /** Giờ đo 'HH:mm' nếu phiếu có. */
  time?: string;
  /** Đánh giá từng phần (từ phiếu) để tô màu dáng người. */
  seg?: SegmentRatings;
}

/**
 * Một lần đo cơ thể. Khác `BodyCheck` cũ ở chỗ: có nguồn dữ liệu, có
 * vòng đo (cm), và là mảng theo thời gian nên xem được tiến trình.
 */
export interface Measurement {
  /** Khoá 'YYYY-MM-DD' giờ máy. */
  date: string;
  source: 'scale' | 'manual' | 'estimate';
  weight: number; // kg — bắt buộc
  bodyFatPct?: number;
  muscleKg?: number;
  musclePct?: number;
  waterPct?: number;
  visceralFat?: number;
  boneKg?: number;
  bmr?: number;
  // Vòng đo, cm
  waist?: number;
  chest?: number;
  hip?: number;
  neck?: number;
  armFlexed?: number;
  thigh?: number;
  calf?: number;
  note?: string;
  /** Khoá ảnh tiến độ trong IndexedDB (không lưu ảnh trong localStorage). */
  photoId?: string;
}

/** Mục tiêu hình thể. Trường nào bỏ trống thì không ràng buộc. */
export interface BodyGoal {
  weight?: number;
  bodyFatPct?: number;
  waist?: number;
}

export interface Store {
  schemaVersion: number;
  days: Record<string, Day>; // khóa 'YYYY-MM-DD' theo giờ máy
  weights: Record<string, number>; // khóa = ngày thứ Hai của tuần
  settings: Settings;
  toeicWords: VocabWord[];
  bodyChecks: Record<string, BodyCheck>; // khóa 'YYYY-MM' (bản cũ, giữ để đọc)
  /** Số đo theo thời gian, thay dần cho bodyChecks. */
  measurements: Measurement[];
  /** Mục tiêu hình thể. */
  goal: BodyGoal;
  /** Kết quả bài đọc The Hacker News, khoá = id bài. */
  reading: Record<string, ReadingProgress>;
  /** Từ đã test đúng (chữ thường) -> thời điểm (ms). Là nguyên liệu tiến hóa Nhãn Thần. */
  mastered: Record<string, number>;
  /** Dạng tiến hóa hiện tại của Nhãn Thần (chỉ số trong MASCOT_STAGES). */
  mascotStage: number;
  /** Shop tinh thạch không gian. */
  shop: ShopState;
  /** Hiện kim không gian: tiền nâng cấp Nhãn Thần (bản 4.5). */
  hienKim: HienKimState;
}

/**
 * Hiện kim không gian (bản 4.5): khối vuông vàng trong suốt, dùng để nâng
 * cấp Nhãn Thần. Kiếm từ quà mỗi ngày, Khiêu chiến, Thách đấu và kỹ năng
 * Dịch câu; level The Hacker News trong tuần nhân thêm hệ số.
 */
export interface HienKimState {
  /** Số dư hiện tại (không bao giờ âm). */
  balance: number;
  /** Ngày đã nhận quà miễn phí gần nhất 'YYYY-MM-DD'. */
  freeDay: string;
  /** Số lượt Khiêu chiến đã chơi theo ngày. */
  plays: Record<string, number>;
  /** Số lượt Thách đấu theo ngày. */
  duels: Record<string, number>;
  /** Tổng hiện kim kiếm được theo ngày (cho thống kê, dự báo). */
  earned: Record<string, number>;
  /** Hiện kim từ kỹ năng Dịch câu theo ngày (có trần mỗi ngày). */
  skill: Record<string, number>;
  /** Số bài đọc làm xong theo ngày (mỗi bài xong được thưởng cố định, có trần mỗi ngày). */
  reads?: Record<string, number>;
  /** Level The Hacker News đã qua theo tuần: thứ Hai -> id bài. Sang tuần mới tự reset. */
  weekly: Record<string, string[]>;
}

/** Một từ cần học trong bài đọc. `form` là dạng xuất hiện trong bài nếu khác từ gốc. */
export interface ReadingVocab {
  en: string;
  form?: string;
  pos: string;
  ipa: string;
  vi: string;
}

export interface ReadingQuestion {
  q: string;
  options: string[];
  answer: number;
  explain?: string;
}

/** Một level: một bài trên The Hacker News kèm từ vựng và câu hỏi. */
export interface ReadingTopic {
  id: string;
  level: number;
  title: string;
  topic: string;
  date: string;
  source: string;
  articleWords: number;
  vocab: ReadingVocab[];
  questions: ReadingQuestion[];
}

export interface ReadingProgress {
  passed: boolean;
  best: number;
  last: number;
  total: number;
  attempts: number;
  ts: number;
}
