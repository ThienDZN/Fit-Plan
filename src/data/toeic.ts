import type { ToeicSkill, VocabWord } from '../core/types';

/**
 * 100 từ TOEIC thông dụng, chia 2 nhóm kỹ năng:
 *  - 'listening': từ hay gặp trong phần Nghe (hội thoại, thông báo, chỉ dẫn)
 *  - 'reading': từ hay gặp trong phần Đọc (email, hợp đồng, quảng cáo, báo cáo)
 *
 * `ipa` là phiên âm chuẩn Anh–Mỹ (General American).
 * `pos` là từ loại, hiện nhỏ cạnh phiên âm.
 */

export interface ToeicEntry {
  en: string;
  vi: string;
  ipa: string;
  pos: string;
  skill: ToeicSkill;
}

export const TOEIC_LIBRARY: ToeicEntry[] = [
  // ---------------- LISTENING (50) ----------------
  { en: 'schedule', vi: 'lịch trình, sắp xếp lịch', ipa: '/ˈskedʒuːl/', pos: 'n/v', skill: 'listening' },
  { en: 'appointment', vi: 'cuộc hẹn', ipa: '/əˈpɔɪntmənt/', pos: 'n', skill: 'listening' },
  { en: 'reservation', vi: 'sự đặt chỗ', ipa: '/ˌrezərˈveɪʃn/', pos: 'n', skill: 'listening' },
  { en: 'boarding', vi: 'sự lên máy bay/tàu', ipa: '/ˈbɔːrdɪŋ/', pos: 'n', skill: 'listening' },
  { en: 'departure', vi: 'sự khởi hành', ipa: '/dɪˈpɑːrtʃər/', pos: 'n', skill: 'listening' },
  { en: 'arrival', vi: 'sự đến nơi', ipa: '/əˈraɪvl/', pos: 'n', skill: 'listening' },
  { en: 'luggage', vi: 'hành lý', ipa: '/ˈlʌɡɪdʒ/', pos: 'n', skill: 'listening' },
  { en: 'passenger', vi: 'hành khách', ipa: '/ˈpæsɪndʒər/', pos: 'n', skill: 'listening' },
  { en: 'platform', vi: 'sân ga, bục', ipa: '/ˈplætfɔːrm/', pos: 'n', skill: 'listening' },
  { en: 'transfer', vi: 'chuyển, đổi tuyến', ipa: '/trænsˈfɜːr/', pos: 'v/n', skill: 'listening' },
  { en: 'delay', vi: 'hoãn, sự chậm trễ', ipa: '/dɪˈleɪ/', pos: 'v/n', skill: 'listening' },
  { en: 'announcement', vi: 'thông báo', ipa: '/əˈnaʊnsmənt/', pos: 'n', skill: 'listening' },
  { en: 'broadcast', vi: 'phát sóng', ipa: '/ˈbrɔːdkæst/', pos: 'v/n', skill: 'listening' },
  { en: 'emergency', vi: 'tình huống khẩn cấp', ipa: '/ɪˈmɜːrdʒənsi/', pos: 'n', skill: 'listening' },
  { en: 'evacuate', vi: 'sơ tán', ipa: '/ɪˈvækjueɪt/', pos: 'v', skill: 'listening' },
  { en: 'maintenance', vi: 'bảo trì', ipa: '/ˈmeɪntənəns/', pos: 'n', skill: 'listening' },
  { en: 'renovate', vi: 'cải tạo, sửa sang', ipa: '/ˈrenəveɪt/', pos: 'v', skill: 'listening' },
  { en: 'equipment', vi: 'thiết bị', ipa: '/ɪˈkwɪpmənt/', pos: 'n', skill: 'listening' },
  { en: 'facility', vi: 'cơ sở vật chất', ipa: '/fəˈsɪləti/', pos: 'n', skill: 'listening' },
  { en: 'department', vi: 'phòng ban', ipa: '/dɪˈpɑːrtmənt/', pos: 'n', skill: 'listening' },
  { en: 'supervisor', vi: 'người giám sát', ipa: '/ˈsuːpərvaɪzər/', pos: 'n', skill: 'listening' },
  { en: 'colleague', vi: 'đồng nghiệp', ipa: '/ˈkɑːliːɡ/', pos: 'n', skill: 'listening' },
  { en: 'conference', vi: 'hội nghị', ipa: '/ˈkɑːnfərəns/', pos: 'n', skill: 'listening' },
  { en: 'seminar', vi: 'hội thảo', ipa: '/ˈsemɪnɑːr/', pos: 'n', skill: 'listening' },
  { en: 'presentation', vi: 'bài thuyết trình', ipa: '/ˌpriːzenˈteɪʃn/', pos: 'n', skill: 'listening' },
  { en: 'handout', vi: 'tài liệu phát tay', ipa: '/ˈhændaʊt/', pos: 'n', skill: 'listening' },
  { en: 'audience', vi: 'khán giả, thính giả', ipa: '/ˈɔːdiəns/', pos: 'n', skill: 'listening' },
  { en: 'microphone', vi: 'micro', ipa: '/ˈmaɪkrəfoʊn/', pos: 'n', skill: 'listening' },
  { en: 'volume', vi: 'âm lượng', ipa: '/ˈvɑːljuːm/', pos: 'n', skill: 'listening' },
  { en: 'headset', vi: 'tai nghe kèm micro', ipa: '/ˈhedset/', pos: 'n', skill: 'listening' },
  { en: 'reception', vi: 'quầy lễ tân, sự tiếp nhận', ipa: '/rɪˈsepʃn/', pos: 'n', skill: 'listening' },
  { en: 'lobby', vi: 'sảnh chờ', ipa: '/ˈlɑːbi/', pos: 'n', skill: 'listening' },
  { en: 'elevator', vi: 'thang máy', ipa: '/ˈelɪveɪtər/', pos: 'n', skill: 'listening' },
  { en: 'staircase', vi: 'cầu thang', ipa: '/ˈsterkeɪs/', pos: 'n', skill: 'listening' },
  { en: 'corridor', vi: 'hành lang', ipa: '/ˈkɔːrɪdɔːr/', pos: 'n', skill: 'listening' },
  { en: 'warehouse', vi: 'nhà kho', ipa: '/ˈwerhaʊs/', pos: 'n', skill: 'listening' },
  { en: 'delivery', vi: 'sự giao hàng', ipa: '/dɪˈlɪvəri/', pos: 'n', skill: 'listening' },
  { en: 'package', vi: 'gói hàng', ipa: '/ˈpækɪdʒ/', pos: 'n', skill: 'listening' },
  { en: 'shipment', vi: 'lô hàng', ipa: '/ˈʃɪpmənt/', pos: 'n', skill: 'listening' },
  { en: 'invoice', vi: 'hoá đơn', ipa: '/ˈɪnvɔɪs/', pos: 'n', skill: 'listening' },
  { en: 'receipt', vi: 'biên lai', ipa: '/rɪˈsiːt/', pos: 'n', skill: 'listening' },
  { en: 'refund', vi: 'hoàn tiền', ipa: '/ˈriːfʌnd/', pos: 'n/v', skill: 'listening' },
  { en: 'warranty', vi: 'bảo hành', ipa: '/ˈwɔːrənti/', pos: 'n', skill: 'listening' },
  { en: 'repair', vi: 'sửa chữa', ipa: '/rɪˈper/', pos: 'v/n', skill: 'listening' },
  { en: 'install', vi: 'lắp đặt', ipa: '/ɪnˈstɔːl/', pos: 'v', skill: 'listening' },
  { en: 'inspect', vi: 'kiểm tra kỹ', ipa: '/ɪnˈspekt/', pos: 'v', skill: 'listening' },
  { en: 'adjust', vi: 'điều chỉnh', ipa: '/əˈdʒʌst/', pos: 'v', skill: 'listening' },
  { en: 'postpone', vi: 'hoãn lại', ipa: '/poʊˈspoʊn/', pos: 'v', skill: 'listening' },
  { en: 'confirm', vi: 'xác nhận', ipa: '/kənˈfɜːrm/', pos: 'v', skill: 'listening' },
  { en: 'available', vi: 'có sẵn, rảnh', ipa: '/əˈveɪləbl/', pos: 'adj', skill: 'listening' },

  // ---------------- READING (50) ----------------
  { en: 'contract', vi: 'hợp đồng', ipa: '/ˈkɑːntrækt/', pos: 'n', skill: 'reading' },
  { en: 'agreement', vi: 'thoả thuận', ipa: '/əˈɡriːmənt/', pos: 'n', skill: 'reading' },
  { en: 'negotiate', vi: 'đàm phán', ipa: '/nɪˈɡoʊʃieɪt/', pos: 'v', skill: 'reading' },
  { en: 'proposal', vi: 'bản đề xuất', ipa: '/prəˈpoʊzl/', pos: 'n', skill: 'reading' },
  { en: 'budget', vi: 'ngân sách', ipa: '/ˈbʌdʒɪt/', pos: 'n', skill: 'reading' },
  { en: 'revenue', vi: 'doanh thu', ipa: '/ˈrevənuː/', pos: 'n', skill: 'reading' },
  { en: 'expense', vi: 'chi phí', ipa: '/ɪkˈspens/', pos: 'n', skill: 'reading' },
  { en: 'profit', vi: 'lợi nhuận', ipa: '/ˈprɑːfɪt/', pos: 'n', skill: 'reading' },
  { en: 'invest', vi: 'đầu tư', ipa: '/ɪnˈvest/', pos: 'v', skill: 'reading' },
  { en: 'shareholder', vi: 'cổ đông', ipa: '/ˈʃerhoʊldər/', pos: 'n', skill: 'reading' },
  { en: 'merger', vi: 'sự sáp nhập', ipa: '/ˈmɜːrdʒər/', pos: 'n', skill: 'reading' },
  { en: 'acquisition', vi: 'sự mua lại', ipa: '/ˌækwɪˈzɪʃn/', pos: 'n', skill: 'reading' },
  { en: 'subsidiary', vi: 'công ty con', ipa: '/səbˈsɪdieri/', pos: 'n', skill: 'reading' },
  { en: 'headquarters', vi: 'trụ sở chính', ipa: '/ˈhedkwɔːrtərz/', pos: 'n', skill: 'reading' },
  { en: 'branch', vi: 'chi nhánh', ipa: '/bræntʃ/', pos: 'n', skill: 'reading' },
  { en: 'recruit', vi: 'tuyển dụng', ipa: '/rɪˈkruːt/', pos: 'v', skill: 'reading' },
  { en: 'candidate', vi: 'ứng viên', ipa: '/ˈkændɪdət/', pos: 'n', skill: 'reading' },
  { en: 'qualification', vi: 'bằng cấp, trình độ', ipa: '/ˌkwɑːlɪfɪˈkeɪʃn/', pos: 'n', skill: 'reading' },
  { en: 'experience', vi: 'kinh nghiệm', ipa: '/ɪkˈspɪriəns/', pos: 'n', skill: 'reading' },
  { en: 'resume', vi: 'sơ yếu lý lịch', ipa: '/ˈrezəmeɪ/', pos: 'n', skill: 'reading' },
  { en: 'interview', vi: 'phỏng vấn', ipa: '/ˈɪntərvjuː/', pos: 'n/v', skill: 'reading' },
  { en: 'promotion', vi: 'sự thăng chức, khuyến mãi', ipa: '/prəˈmoʊʃn/', pos: 'n', skill: 'reading' },
  { en: 'resign', vi: 'từ chức', ipa: '/rɪˈzaɪn/', pos: 'v', skill: 'reading' },
  { en: 'retire', vi: 'nghỉ hưu', ipa: '/rɪˈtaɪər/', pos: 'v', skill: 'reading' },
  { en: 'salary', vi: 'lương', ipa: '/ˈsæləri/', pos: 'n', skill: 'reading' },
  { en: 'bonus', vi: 'tiền thưởng', ipa: '/ˈboʊnəs/', pos: 'n', skill: 'reading' },
  { en: 'benefit', vi: 'phúc lợi, lợi ích', ipa: '/ˈbenɪfɪt/', pos: 'n', skill: 'reading' },
  { en: 'policy', vi: 'chính sách', ipa: '/ˈpɑːləsi/', pos: 'n', skill: 'reading' },
  { en: 'regulation', vi: 'quy định', ipa: '/ˌreɡjuˈleɪʃn/', pos: 'n', skill: 'reading' },
  { en: 'compliance', vi: 'sự tuân thủ', ipa: '/kəmˈplaɪəns/', pos: 'n', skill: 'reading' },
  { en: 'procedure', vi: 'thủ tục, quy trình', ipa: '/prəˈsiːdʒər/', pos: 'n', skill: 'reading' },
  { en: 'deadline', vi: 'hạn chót', ipa: '/ˈdedlaɪn/', pos: 'n', skill: 'reading' },
  { en: 'timetable', vi: 'thời gian biểu', ipa: '/ˈtaɪmteɪbl/', pos: 'n', skill: 'reading' },
  { en: 'priority', vi: 'sự ưu tiên', ipa: '/praɪˈɔːrəti/', pos: 'n', skill: 'reading' },
  { en: 'efficient', vi: 'hiệu quả', ipa: '/ɪˈfɪʃnt/', pos: 'adj', skill: 'reading' },
  { en: 'productive', vi: 'năng suất', ipa: '/prəˈdʌktɪv/', pos: 'adj', skill: 'reading' },
  { en: 'reliable', vi: 'đáng tin cậy', ipa: '/rɪˈlaɪəbl/', pos: 'adj', skill: 'reading' },
  { en: 'flexible', vi: 'linh hoạt', ipa: '/ˈfleksəbl/', pos: 'adj', skill: 'reading' },
  { en: 'accurate', vi: 'chính xác', ipa: '/ˈækjərət/', pos: 'adj', skill: 'reading' },
  { en: 'sufficient', vi: 'đầy đủ', ipa: '/səˈfɪʃnt/', pos: 'adj', skill: 'reading' },
  { en: 'approximately', vi: 'xấp xỉ', ipa: '/əˈprɑːksɪmətli/', pos: 'adv', skill: 'reading' },
  { en: 'immediately', vi: 'ngay lập tức', ipa: '/ɪˈmiːdiətli/', pos: 'adv', skill: 'reading' },
  { en: 'frequently', vi: 'thường xuyên', ipa: '/ˈfriːkwəntli/', pos: 'adv', skill: 'reading' },
  { en: 'regarding', vi: 'về việc, liên quan tới', ipa: '/rɪˈɡɑːrdɪŋ/', pos: 'prep', skill: 'reading' },
  { en: 'according to', vi: 'theo như', ipa: '/əˈkɔːrdɪŋ tuː/', pos: 'phrase', skill: 'reading' },
  { en: 'in charge of', vi: 'phụ trách', ipa: '/ɪn tʃɑːrdʒ əv/', pos: 'phrase', skill: 'reading' },
  { en: 'apply', vi: 'ứng tuyển, áp dụng', ipa: '/əˈplaɪ/', pos: 'v', skill: 'reading' },
  { en: 'attach', vi: 'đính kèm', ipa: '/əˈtætʃ/', pos: 'v', skill: 'reading' },
  { en: 'enclose', vi: 'gửi kèm', ipa: '/ɪnˈkloʊz/', pos: 'v', skill: 'reading' },
  { en: 'submit', vi: 'nộp, trình', ipa: '/səbˈmɪt/', pos: 'v', skill: 'reading' },
];

/** Chuyển thư viện thành từ vựng của app. */
export function libraryWords(): VocabWord[] {
  return TOEIC_LIBRARY.map((e, i) => ({
    id: `lib-${e.skill}-${i}`,
    en: e.en,
    vi: e.vi,
    ipa: e.ipa,
    pos: e.pos,
    skill: e.skill,
    addedAt: '2026-11-01',
    ts: 1000 + i,
  }));
}
