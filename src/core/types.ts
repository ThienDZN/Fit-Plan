export type Intensity = 0 | 1 | 2; // 0 = Giảm tạ, 1 = Giữ nguyên tạ, 2 = Tăng tạ

export interface Session {
  a: number; // chỉ số trong bảng hoạt động
  min: number; // thời lượng phút
  lv: Intensity;
  weightKg?: number; // tạ của buổi này (tuỳ chọn, dữ liệu cũ không có)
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
  ss: Session[]; // ss[0] là buổi chính, còn lại là buổi thêm
}

export type Gender = 'male' | 'female';

export interface Settings {
  base: number;
  def: number;
  goal: number;
  sug: number;
  protMin: number;
  heightCm?: number;
  age?: number;
  gender?: Gender; // mặc định nam nếu chưa chọn
  /** Mức vận động ngoài buổi tập, dùng để tính TDEE. */
  activity?: ActivityLevel;
  alarm: string; // "HH:mm"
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
export interface BodyCheck {
  kg: number; // Weight (kg) — bắt buộc
  smm: number; // SMM: khối cơ xương (kg)
  fatPct: number; // PBF: tỉ lệ mỡ (%)
  bmi: number; // BMI (kg/m²)
  bmr: number; // Basal Metabolic Rate (kcal) — lấy từ giấy
  activity: ActivityLevel; // mức vận động, để tính calo khuyến nghị
  note: string; // Cảm nhận
  ts: number; // Thời điểm lưu (ms)
}

export interface Store {
  schemaVersion: number;
  days: Record<string, Day>; // khóa 'YYYY-MM-DD' theo giờ máy
  weights: Record<string, number>; // khóa = ngày thứ Hai của tuần
  settings: Settings;
  toeicWords: VocabWord[];
  bodyChecks: Record<string, BodyCheck>; // khóa 'YYYY-MM'
}
