/**
 * Bảng thành phần thực phẩm, tính cho 100 g ăn được.
 * Số liệu tham khảo theo bảng thành phần dinh dưỡng Việt Nam / USDA.
 * prot = đạm (g), fat = béo (g), carb = tinh bột + đường (g), kcal = năng lượng.
 */
export interface Food {
  name: string;
  /** kcal trong 100 g. */
  kcal: number;
  prot: number;
  fat: number;
  carb: number;
  /** Khối lượng một đơn vị thường dùng, ví dụ 1 quả trứng 50 g. */
  unitG?: number;
  unitLabel?: string;
}

export type FoodGroupId =
  | 'meat'
  | 'fish'
  | 'eggMilk'
  | 'starch'
  | 'veg'
  | 'fruit'
  | 'fat'
  | 'dish'
  | 'other';

export interface FoodGroup {
  id: FoodGroupId;
  foods: Food[];
}

export const FOOD_GROUPS: FoodGroup[] = [
  {
    id: 'meat',
    foods: [
      { name: 'Ức gà (bỏ da)', kcal: 165, prot: 31, fat: 3.6, carb: 0 },
      { name: 'Đùi gà (bỏ da)', kcal: 209, prot: 26, fat: 11, carb: 0 },
      { name: 'Thịt bò nạc', kcal: 250, prot: 26, fat: 15, carb: 0 },
      { name: 'Thịt bò bắp', kcal: 190, prot: 27, fat: 8, carb: 0 },
      { name: 'Thịt heo nạc (thăn)', kcal: 143, prot: 26, fat: 3.5, carb: 0 },
      { name: 'Thịt heo ba chỉ', kcal: 518, prot: 9, fat: 53, carb: 0 },
      { name: 'Thịt heo vai', kcal: 242, prot: 27, fat: 14, carb: 0 },
      { name: 'Sườn heo', kcal: 277, prot: 24, fat: 19, carb: 0 },
      { name: 'Thịt vịt (bỏ da)', kcal: 201, prot: 24, fat: 11, carb: 0 },
      { name: 'Thịt gà ta', kcal: 199, prot: 20, fat: 13, carb: 0 },
      { name: 'Gan heo', kcal: 165, prot: 26, fat: 4.4, carb: 3.8 },
      { name: 'Thịt bò xay', kcal: 254, prot: 26, fat: 17, carb: 0 },
      { name: 'Xúc xích heo', kcal: 301, prot: 12, fat: 27, carb: 2 },
      { name: 'Chả lụa', kcal: 232, prot: 15, fat: 18, carb: 2 },
      { name: 'Thăn bò (phi lê)', kcal: 179, prot: 28, fat: 7, carb: 0 },
      { name: 'Thịt bò viên', kcal: 200, prot: 14, fat: 13, carb: 7 },
      { name: 'Thịt bò khô', kcal: 410, prot: 33, fat: 26, carb: 11 },
      { name: 'Thịt heo xay', kcal: 263, prot: 17, fat: 21, carb: 0 },
      { name: 'Chân giò heo', kcal: 230, prot: 23, fat: 15, carb: 0 },
      { name: 'Lạp xưởng', kcal: 585, prot: 20, fat: 51, carb: 11 },
      { name: 'Thịt nguội (jambon)', kcal: 145, prot: 21, fat: 6, carb: 1.5 },
      { name: 'Cánh gà', kcal: 203, prot: 30, fat: 8, carb: 0 },
      { name: 'Da gà', kcal: 349, prot: 13, fat: 32, carb: 0 },
      { name: 'Mề gà', kcal: 94, prot: 18, fat: 2.1, carb: 0 },
      { name: 'Gà rán (cả vỏ bột)', kcal: 260, prot: 24, fat: 15, carb: 8 },
      { name: 'Thịt dê', kcal: 143, prot: 27, fat: 3, carb: 0 },
      { name: 'Thịt thỏ', kcal: 136, prot: 20, fat: 5.6, carb: 0 },
    ],
  },
  {
    id: 'fish',
    foods: [
      { name: 'Cá lóc (cá quả)', kcal: 90, prot: 18, fat: 1.5, carb: 0 },
      { name: 'Cá basa', kcal: 121, prot: 16, fat: 6, carb: 0 },
      { name: 'Cá hồi', kcal: 208, prot: 20, fat: 13, carb: 0 },
      { name: 'Cá ngừ', kcal: 132, prot: 28, fat: 1.3, carb: 0 },
      { name: 'Cá thu', kcal: 205, prot: 19, fat: 14, carb: 0 },
      { name: 'Cá rô phi', kcal: 128, prot: 26, fat: 2.7, carb: 0 },
      { name: 'Cá nục', kcal: 140, prot: 21, fat: 6, carb: 0 },
      { name: 'Tôm tươi', kcal: 99, prot: 24, fat: 0.3, carb: 0.2 },
      { name: 'Mực tươi', kcal: 92, prot: 16, fat: 1.4, carb: 3 },
      { name: 'Cua biển', kcal: 97, prot: 18, fat: 1.5, carb: 0 },
      { name: 'Nghêu', kcal: 86, prot: 15, fat: 1, carb: 3.6 },
      { name: 'Cá khô (cá cơm)', kcal: 240, prot: 45, fat: 5, carb: 0 },
      { name: 'Cá cơm tươi', kcal: 131, prot: 20, fat: 4.8, carb: 0 },
      { name: 'Cá chép', kcal: 127, prot: 18, fat: 5.6, carb: 0 },
      { name: 'Cá diêu hồng', kcal: 96, prot: 20, fat: 1.7, carb: 0 },
      { name: 'Cá trắm', kcal: 112, prot: 18, fat: 4.3, carb: 0 },
      { name: 'Cá hồi xông khói', kcal: 117, prot: 18, fat: 4.3, carb: 0 },
      { name: 'Cá ngừ hộp (ngâm nước)', kcal: 116, prot: 26, fat: 0.8, carb: 0 },
      { name: 'Cá mòi hộp (sốt dầu)', kcal: 208, prot: 25, fat: 11, carb: 0 },
      { name: 'Chả cá', kcal: 150, prot: 12, fat: 7, carb: 9 },
      { name: 'Tôm khô', kcal: 269, prot: 60, fat: 3.8, carb: 0 },
      { name: 'Bạch tuộc', kcal: 82, prot: 15, fat: 1, carb: 2.2 },
      { name: 'Sò điệp', kcal: 69, prot: 12, fat: 0.5, carb: 3.2 },
      { name: 'Hàu', kcal: 81, prot: 9.5, fat: 2.3, carb: 5 },
      { name: 'Ốc bươu', kcal: 90, prot: 16, fat: 1.4, carb: 2 },
    ],
  },
  {
    id: 'eggMilk',
    foods: [
      { name: 'Trứng gà', kcal: 155, prot: 13, fat: 11, carb: 1.1, unitG: 50, unitLabel: 'quả' },
      { name: 'Trứng vịt', kcal: 185, prot: 13, fat: 14, carb: 1, unitG: 70, unitLabel: 'quả' },
      { name: 'Trứng gà (chỉ lòng trắng)', kcal: 52, prot: 11, fat: 0.2, carb: 0.7 },
      { name: 'Sữa tươi không đường', kcal: 61, prot: 3.2, fat: 3.3, carb: 4.8 },
      { name: 'Sữa tươi có đường', kcal: 76, prot: 3, fat: 3, carb: 9 },
      { name: 'Sữa đặc có đường', kcal: 321, prot: 8, fat: 9, carb: 54 },
      { name: 'Sữa chua không đường', kcal: 61, prot: 3.5, fat: 3.3, carb: 4.7 },
      { name: 'Sữa chua có đường', kcal: 97, prot: 3.1, fat: 2.7, carb: 15 },
      { name: 'Sữa đậu nành', kcal: 54, prot: 3.3, fat: 1.8, carb: 6 },
      { name: 'Phô mai lát', kcal: 330, prot: 21, fat: 25, carb: 3 },
      { name: 'Đậu phụ', kcal: 76, prot: 8, fat: 4.8, carb: 1.9 },
      { name: 'Whey protein', kcal: 400, prot: 80, fat: 5, carb: 8 },
      { name: 'Trứng cút', kcal: 158, prot: 13, fat: 11, carb: 0.4, unitG: 10, unitLabel: 'quả' },
      { name: 'Trứng vịt lộn', kcal: 182, prot: 13.6, fat: 12.4, carb: 4, unitG: 60, unitLabel: 'quả' },
      { name: 'Sữa tách béo', kcal: 34, prot: 3.4, fat: 0.1, carb: 5 },
      { name: 'Sữa bột nguyên kem', kcal: 496, prot: 26, fat: 27, carb: 38 },
      { name: 'Sữa hạnh nhân không đường', kcal: 15, prot: 0.6, fat: 1.1, carb: 0.6 },
      { name: 'Sữa chua Hy Lạp không đường', kcal: 59, prot: 10, fat: 0.4, carb: 3.6 },
      { name: 'Phô mai tươi (cottage)', kcal: 98, prot: 11, fat: 4.3, carb: 3.4 },
      { name: 'Đậu phụ chiên', kcal: 271, prot: 17, fat: 20, carb: 8 },
      { name: 'Tào phớ (có nước đường)', kcal: 60, prot: 3, fat: 1.5, carb: 9 },
    ],
  },
  {
    id: 'starch',
    foods: [
      { name: 'Cơm trắng (đã nấu)', kcal: 130, prot: 2.7, fat: 0.3, carb: 28 },
      { name: 'Gạo trắng (sống)', kcal: 360, prot: 7, fat: 0.6, carb: 80 },
      { name: 'Khoai lang luộc', kcal: 86, prot: 1.6, fat: 0.1, carb: 20 },
      { name: 'Khoai tây luộc', kcal: 77, prot: 2, fat: 0.1, carb: 17 },
      { name: 'Bún tươi', kcal: 109, prot: 2.4, fat: 0.2, carb: 25 },
      { name: 'Phở tươi', kcal: 128, prot: 3, fat: 0.3, carb: 28 },
      { name: 'Bánh mì', kcal: 265, prot: 9, fat: 3.2, carb: 49 },
      { name: 'Yến mạch', kcal: 389, prot: 17, fat: 7, carb: 66 },
      { name: 'Ngô luộc', kcal: 96, prot: 3.4, fat: 1.5, carb: 21 },
      { name: 'Hạt gạo lứt (sống)', kcal: 350, prot: 8, fat: 2.7, carb: 73 },
      { name: 'Miến dong (khô)', kcal: 350, prot: 0.5, fat: 0.1, carb: 87 },
      { name: 'Cơm gạo lứt (đã nấu)', kcal: 123, prot: 2.7, fat: 1, carb: 26 },
      { name: 'Xôi trắng', kcal: 170, prot: 3.5, fat: 0.5, carb: 37 },
      { name: 'Bánh phở khô', kcal: 360, prot: 6, fat: 0.6, carb: 81 },
      { name: 'Bún khô', kcal: 360, prot: 6, fat: 0.5, carb: 82 },
      { name: 'Bánh tráng (khô)', kcal: 334, prot: 6, fat: 0.6, carb: 76 },
      { name: 'Mì gói (chưa nấu)', kcal: 440, prot: 9, fat: 17, carb: 63, unitG: 75, unitLabel: 'gói' },
      { name: 'Mì Ý (đã luộc)', kcal: 158, prot: 5.8, fat: 0.9, carb: 31 },
      { name: 'Bánh mì đen (nguyên cám)', kcal: 247, prot: 13, fat: 3.4, carb: 41 },
      { name: 'Granola', kcal: 471, prot: 10, fat: 20, carb: 64 },
      { name: 'Quinoa (đã nấu)', kcal: 120, prot: 4.4, fat: 1.9, carb: 21 },
      { name: 'Khoai môn luộc', kcal: 142, prot: 0.5, fat: 0.1, carb: 35 },
      { name: 'Khoai mì (sắn) luộc', kcal: 160, prot: 1.4, fat: 0.3, carb: 38 },
      { name: 'Đậu xanh (hạt khô)', kcal: 347, prot: 24, fat: 1.2, carb: 63 },
      { name: 'Đậu đen (hạt khô)', kcal: 341, prot: 22, fat: 1.4, carb: 62 },
    ],
  },
  {
    id: 'veg',
    foods: [
      { name: 'Rau muống', kcal: 23, prot: 3.2, fat: 0.3, carb: 3.5 },
      { name: 'Cải xanh', kcal: 20, prot: 1.8, fat: 0.2, carb: 3.4 },
      { name: 'Bông cải xanh', kcal: 34, prot: 2.8, fat: 0.4, carb: 7 },
      { name: 'Cà rốt', kcal: 41, prot: 0.9, fat: 0.2, carb: 10 },
      { name: 'Cà chua', kcal: 18, prot: 0.9, fat: 0.2, carb: 3.9 },
      { name: 'Dưa leo', kcal: 15, prot: 0.7, fat: 0.1, carb: 3.6 },
      { name: 'Bí đao', kcal: 12, prot: 0.4, fat: 0.1, carb: 2.9 },
      { name: 'Đậu bắp', kcal: 33, prot: 1.9, fat: 0.2, carb: 7 },
      { name: 'Nấm rơm', kcal: 22, prot: 2.5, fat: 0.3, carb: 2.6 },
      { name: 'Giá đỗ', kcal: 30, prot: 3, fat: 0.2, carb: 5.9 },
      { name: 'Rau cải thìa', kcal: 13, prot: 1.5, fat: 0.2, carb: 2.2 },
      { name: 'Mồng tơi', kcal: 19, prot: 2, fat: 0.3, carb: 3 },
      { name: 'Bắp cải', kcal: 25, prot: 1.3, fat: 0.1, carb: 6 },
      { name: 'Súp lơ trắng', kcal: 25, prot: 1.9, fat: 0.3, carb: 5 },
      { name: 'Cải bó xôi (rau bina)', kcal: 23, prot: 2.9, fat: 0.4, carb: 3.6 },
      { name: 'Rau ngót', kcal: 35, prot: 5.3, fat: 0, carb: 3.4 },
      { name: 'Xà lách', kcal: 15, prot: 1.4, fat: 0.2, carb: 2.9 },
      { name: 'Bí đỏ', kcal: 26, prot: 1, fat: 0.1, carb: 6.5 },
      { name: 'Mướp', kcal: 20, prot: 1.2, fat: 0.2, carb: 4.4 },
      { name: 'Khổ qua (mướp đắng)', kcal: 17, prot: 1, fat: 0.2, carb: 3.7 },
      { name: 'Cà tím', kcal: 25, prot: 1, fat: 0.2, carb: 6 },
      { name: 'Su su', kcal: 19, prot: 0.8, fat: 0.1, carb: 4.5 },
      { name: 'Su hào', kcal: 27, prot: 1.7, fat: 0.1, carb: 6.2 },
      { name: 'Củ cải trắng', kcal: 18, prot: 0.6, fat: 0.1, carb: 4.1 },
      { name: 'Hành tây', kcal: 40, prot: 1.1, fat: 0.1, carb: 9.3 },
      { name: 'Ớt chuông', kcal: 31, prot: 1, fat: 0.3, carb: 6 },
      { name: 'Đậu cô ve (đậu que)', kcal: 31, prot: 1.8, fat: 0.2, carb: 7 },
      { name: 'Đậu Hà Lan', kcal: 81, prot: 5.4, fat: 0.4, carb: 14 },
      { name: 'Măng tây', kcal: 20, prot: 2.2, fat: 0.1, carb: 3.9 },
      { name: 'Nấm kim châm', kcal: 37, prot: 2.7, fat: 0.3, carb: 7.8 },
      { name: 'Nấm đông cô (tươi)', kcal: 34, prot: 2.2, fat: 0.5, carb: 6.8 },
      { name: 'Tỏi', kcal: 149, prot: 6.4, fat: 0.5, carb: 33 },
      { name: 'Gừng', kcal: 80, prot: 1.8, fat: 0.8, carb: 18 },
    ],
  },
  {
    id: 'fruit',
    foods: [
      { name: 'Chuối', kcal: 89, prot: 1.1, fat: 0.3, carb: 23, unitG: 118, unitLabel: 'quả' },
      { name: 'Táo', kcal: 52, prot: 0.3, fat: 0.2, carb: 14, unitG: 180, unitLabel: 'quả' },
      { name: 'Táo xanh', kcal: 58, prot: 0.4, fat: 0.2, carb: 15, unitG: 170, unitLabel: 'quả' },
      { name: 'Ổi', kcal: 68, prot: 2.6, fat: 1, carb: 14, unitG: 150, unitLabel: 'quả' },
      { name: 'Mận', kcal: 46, prot: 0.7, fat: 0.3, carb: 11, unitG: 60, unitLabel: 'quả' },
      { name: 'Nho', kcal: 69, prot: 0.7, fat: 0.2, carb: 18, unitG: 5, unitLabel: 'quả' },
      { name: 'Dưa hấu', kcal: 30, prot: 0.6, fat: 0.2, carb: 7.6 },
      { name: 'Cam', kcal: 47, prot: 0.9, fat: 0.1, carb: 12, unitG: 180, unitLabel: 'quả' },
      { name: 'Quýt', kcal: 53, prot: 0.8, fat: 0.3, carb: 13, unitG: 90, unitLabel: 'quả' },
      { name: 'Xoài', kcal: 60, prot: 0.8, fat: 0.4, carb: 15, unitG: 200, unitLabel: 'quả' },
      { name: 'Đu đủ', kcal: 43, prot: 0.5, fat: 0.3, carb: 11 },
      { name: 'Dứa (thơm)', kcal: 50, prot: 0.5, fat: 0.1, carb: 13 },
      { name: 'Thanh long', kcal: 60, prot: 1.2, fat: 0.4, carb: 13, unitG: 300, unitLabel: 'quả' },
      { name: 'Kiwi', kcal: 61, prot: 1.1, fat: 0.5, carb: 15, unitG: 75, unitLabel: 'quả' },
      { name: 'Dâu tây', kcal: 32, prot: 0.7, fat: 0.3, carb: 7.7, unitG: 12, unitLabel: 'quả' },
      { name: 'Bơ', kcal: 160, prot: 2, fat: 15, carb: 9, unitG: 200, unitLabel: 'quả' },
      { name: 'Chuối già (chuối sứ)', kcal: 110, prot: 1.3, fat: 0.4, carb: 28, unitG: 150, unitLabel: 'quả' },
      { name: 'Vải thiều', kcal: 66, prot: 0.8, fat: 0.4, carb: 17, unitG: 20, unitLabel: 'quả' },
      { name: 'Bưởi', kcal: 38, prot: 0.8, fat: 0, carb: 9.6 },
      { name: 'Nhãn', kcal: 60, prot: 1.3, fat: 0.1, carb: 15 },
      { name: 'Chôm chôm', kcal: 82, prot: 0.7, fat: 0.2, carb: 21, unitG: 25, unitLabel: 'quả' },
      { name: 'Mít', kcal: 95, prot: 1.7, fat: 0.6, carb: 23 },
      { name: 'Sầu riêng', kcal: 147, prot: 1.5, fat: 5.3, carb: 27 },
      { name: 'Măng cụt', kcal: 73, prot: 0.4, fat: 0.6, carb: 18, unitG: 80, unitLabel: 'quả' },
      { name: 'Mãng cầu (na)', kcal: 94, prot: 2.1, fat: 0.3, carb: 24 },
      { name: 'Lê', kcal: 57, prot: 0.4, fat: 0.1, carb: 15, unitG: 180, unitLabel: 'quả' },
      { name: 'Lựu', kcal: 83, prot: 1.7, fat: 1.2, carb: 19 },
      { name: 'Chanh dây', kcal: 97, prot: 2.2, fat: 0.7, carb: 23, unitG: 18, unitLabel: 'quả' },
      { name: 'Hồng giòn', kcal: 70, prot: 0.6, fat: 0.2, carb: 19, unitG: 170, unitLabel: 'quả' },
      { name: 'Dưa lưới', kcal: 34, prot: 0.8, fat: 0.2, carb: 8.2 },
      { name: 'Việt quất', kcal: 57, prot: 0.7, fat: 0.3, carb: 14.5 },
    ],
  },
  {
    id: 'fat',
    foods: [
      { name: 'Dầu ăn', kcal: 884, prot: 0, fat: 100, carb: 0 },
      { name: 'Mỡ heo', kcal: 902, prot: 0, fat: 100, carb: 0 },
      { name: 'Bơ thực vật', kcal: 717, prot: 0.9, fat: 81, carb: 0.1 },
      { name: 'Đậu phộng rang', kcal: 609, prot: 26, fat: 49, carb: 16 },
      { name: 'Hạnh nhân', kcal: 622, prot: 21, fat: 50, carb: 22 },
      { name: 'Hạt điều', kcal: 588, prot: 18, fat: 44, carb: 30 },
      { name: 'Óc chó', kcal: 701, prot: 15, fat: 65, carb: 14 },
      { name: 'Hạt chia', kcal: 515, prot: 17, fat: 31, carb: 42 },
      { name: 'Mè (vừng)', kcal: 614, prot: 18, fat: 50, carb: 23 },
      { name: 'Dừa tươi', kcal: 354, prot: 3.3, fat: 33, carb: 15 },
      { name: 'Dầu ô liu', kcal: 884, prot: 0, fat: 100, carb: 0 },
      { name: 'Bơ động vật (butter)', kcal: 717, prot: 0.9, fat: 81, carb: 0.1 },
      { name: 'Bơ đậu phộng', kcal: 598, prot: 22, fat: 50, carb: 15 },
      { name: 'Hạt macca', kcal: 718, prot: 7.9, fat: 75, carb: 5 },
      { name: 'Nước cốt dừa', kcal: 230, prot: 2.3, fat: 23.8, carb: 3.3 },
      { name: 'Sốt mayonnaise', kcal: 680, prot: 1, fat: 75, carb: 0.6 },
    ],
  },
  {
    id: 'dish',
    foods: [
      // Món nấu sẵn: số ước lượng cho 100 g cả nước lẫn cái, mỗi quán mỗi khác.
      { name: 'Phở bò', kcal: 80, prot: 5, fat: 2, carb: 10, unitG: 500, unitLabel: 'tô' },
      { name: 'Bún bò Huế', kcal: 90, prot: 5.5, fat: 3, carb: 10, unitG: 550, unitLabel: 'tô' },
      { name: 'Hủ tiếu', kcal: 85, prot: 5, fat: 2, carb: 12, unitG: 500, unitLabel: 'tô' },
      { name: 'Bún chả', kcal: 150, prot: 8, fat: 6, carb: 16, unitG: 400, unitLabel: 'suất' },
      { name: 'Cơm tấm sườn', kcal: 190, prot: 9, fat: 6, carb: 24, unitG: 450, unitLabel: 'đĩa' },
      { name: 'Cơm chiên dương châu', kcal: 180, prot: 5, fat: 6, carb: 27, unitG: 350, unitLabel: 'đĩa' },
      { name: 'Mì xào bò', kcal: 170, prot: 7, fat: 7, carb: 20, unitG: 350, unitLabel: 'đĩa' },
      { name: 'Bánh mì thịt', kcal: 250, prot: 10, fat: 9, carb: 32, unitG: 200, unitLabel: 'ổ' },
      { name: 'Xôi mặn', kcal: 200, prot: 6, fat: 6, carb: 30, unitG: 250, unitLabel: 'gói' },
      { name: 'Bánh bao nhân thịt', kcal: 225, prot: 8, fat: 6, carb: 35, unitG: 120, unitLabel: 'cái' },
      { name: 'Bánh cuốn', kcal: 150, prot: 5, fat: 4, carb: 23 },
      { name: 'Bánh xèo', kcal: 220, prot: 6, fat: 12, carb: 22, unitG: 150, unitLabel: 'cái' },
      { name: 'Gỏi cuốn', kcal: 110, prot: 6, fat: 2, carb: 17, unitG: 60, unitLabel: 'cuốn' },
      { name: 'Chả giò chiên', kcal: 260, prot: 9, fat: 16, carb: 20, unitG: 40, unitLabel: 'cuốn' },
      { name: 'Cháo gà', kcal: 60, prot: 4, fat: 1.5, carb: 8, unitG: 400, unitLabel: 'tô' },
      { name: 'Canh chua cá', kcal: 35, prot: 3.5, fat: 1, carb: 3, unitG: 300, unitLabel: 'tô' },
      { name: 'Thịt kho trứng', kcal: 220, prot: 14, fat: 17, carb: 3 },
      { name: 'Cá kho tộ', kcal: 160, prot: 18, fat: 8, carb: 4 },
    ],
  },
  {
    id: 'other',
    foods: [
      { name: 'Đường trắng', kcal: 400, prot: 0, fat: 0, carb: 100 },
      { name: 'Mật ong', kcal: 329, prot: 0.3, fat: 0, carb: 82 },
      { name: 'Nước mắm', kcal: 35, prot: 5, fat: 0, carb: 3.6 },
      { name: 'Nước ngọt có ga', kcal: 42, prot: 0, fat: 0, carb: 10.6 },
      { name: 'Bia (chưa kể cồn)', kcal: 43, prot: 0.5, fat: 0, carb: 3.6 },
      { name: 'Rượu trắng 40° (chỉ tính cồn)', kcal: 231, prot: 0, fat: 0, carb: 0 },
      { name: 'Cà phê sữa đá', kcal: 60, prot: 1.5, fat: 1.8, carb: 9 },
      { name: 'Trà sữa', kcal: 90, prot: 1.2, fat: 2.5, carb: 15 },
      { name: 'Nước cam ép', kcal: 45, prot: 0.7, fat: 0.2, carb: 10.4 },
      { name: 'Nước mía', kcal: 70, prot: 0.2, fat: 0, carb: 17.4 },
      { name: 'Nước tăng lực', kcal: 45, prot: 0, fat: 0, carb: 11 },
      { name: 'Chè đậu xanh', kcal: 120, prot: 3, fat: 1, carb: 25 },
      { name: 'Bánh flan', kcal: 145, prot: 4, fat: 4.5, carb: 22 },
      { name: 'Kem vani', kcal: 207, prot: 3.5, fat: 11, carb: 24 },
      { name: 'Sô-cô-la đen 70%', kcal: 598, prot: 7.8, fat: 43, carb: 46 },
      { name: 'Bánh quy bơ', kcal: 502, prot: 6, fat: 25, carb: 64 },
      { name: 'Snack khoai tây chiên', kcal: 536, prot: 7, fat: 35, carb: 50 },
      { name: 'Nước tương (xì dầu)', kcal: 53, prot: 8, fat: 0.6, carb: 4.9 },
      { name: 'Tương ớt', kcal: 93, prot: 1.9, fat: 0.9, carb: 19 },
      { name: 'Tương cà', kcal: 101, prot: 1, fat: 0.1, carb: 27 },
    ],
  },
];

/** Tất cả thực phẩm, đã gộp phẳng để tra cứu. */
export const ALL_FOODS: Food[] = FOOD_GROUPS.flatMap((g) => g.foods);

/** Tìm theo tên, không phân biệt hoa thường và dấu. */
export function searchFoods(query: string): Food[] {
  const q = normalize(query);
  if (!q) return ALL_FOODS;
  return ALL_FOODS.filter((f) => normalize(f.name).includes(q));
}

/** Bỏ dấu tiếng Việt để tìm dễ hơn. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

export interface FoodMacros {
  kcal: number;
  prot: number;
  fat: number;
  carb: number;
}

/** Tính thành phần của một khối lượng ăn được (g). */
export function macrosFor(food: Food, grams: number): FoodMacros {
  if (!Number.isFinite(grams) || grams <= 0) return { kcal: 0, prot: 0, fat: 0, carb: 0 };
  const k = grams / 100;
  return {
    kcal: Math.round(food.kcal * k),
    prot: Math.round(food.prot * k * 10) / 10,
    fat: Math.round(food.fat * k * 10) / 10,
    carb: Math.round(food.carb * k * 10) / 10,
  };
}
