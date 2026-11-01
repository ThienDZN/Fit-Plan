# Cài FitPlan lên điện thoại Android

App chạy **hoàn toàn offline**. Cài xong là **không cần máy tính, không cần WiFi** — mở là chạy, dữ liệu lưu trong máy.

File cài đặt: **`/home/thien/fitplan/FitPlan.apk`** (3,2 MB)

> Bản này là **release đã nén**, ký bằng khoá debug nên Android vẫn cho cài trực tiếp.
> Điện thoại có thể hiện cảnh báo — cứ bấm **Cài đặt / Vẫn cài**.

---

## Cách 1 — Chép file APK (KHÔNG cần cáp, dễ nhất)

Làm cách này nếu điện thoại không có cáp hoặc cáp chỉ sạc được.

1. **Đưa file lên điện thoại** — chọn 1 trong các cách:
   - Zalo: bấm **Zalo của bạn** → gửi file cho chính mình (Zalo → Tin nhắn → chọn **File**).
   - Google Drive: `drive.google.com` → **Tải lên** → kéo file `FitPlan.apk` → mở trên điện thoại.
   - Gmail: tự gửi mail đính kèm `FitPlan.apk`.

2. **Tải file về điện thoại** rồi mở **Trình quản lý tệp** (Files / Quản lý tệp).
3. Vào thư mục **Downloads** → bấm vào `FitPlan.apk`.
4. Android hỏi **"Cài đặt ứng dụng không rõ nguồn gốc?"** → bấm **Cài đặt**.
5. Có thể hiện **"Play Protect không nhận diện ứng dụng"** → bấm **Vẫn cài** / **Cài đặt anyway**.
6. Bấm **Mở**.

> **Bị chặn không cho bấm?** Vào **Cài đặt** → **Ứng dụng** → **Quyền truy cập đặc biệt** → **Cài đặt ứng dụng không rõ nguồn gốc** → chọn ứng dụng đang mở file (Trình quản lý tệp / Chrome / Zalo) → bật **Cho phép**.

---

## Cách 2 — Cài bằng cáp USB

Dùng khi muốn cài từ máy tính và máy tính đang bật.

### Bước 1: Bật chế độ nhà phát triển

1. Mở **Cài đặt** → **Giới thiệu điện thoại** (hoặc **Thông tin phần mềm**).
2. Bấm liên tục **7 lần** vào **Số bản dựng** (Build number).
3. Nhập PIN/mật khẩu nếu máy hỏi → hiện "Bạn đã là nhà phát triển".

### Bước 2: Bật gỡ lỗi USB

1. **Cài đặt** → **Tùy chọn nhà phát triển** (Developer options).
2. Bật **Gỡ lỗi USB** (USB debugging).
3. Cắm cáp vào máy tính.
4. Trên điện thoại hiện **"Cho phép gỡ lỗi USB?"** → **Cho phép** (tích "Luôn cho phép từ máy tính này").

### Bước 3: Kiểm tra máy tính nhận được điện thoại

```bash
export ANDROID_HOME=/home/thien/android-sdk
$ANDROID_HOME/platform-tools/adb devices
```

Kết quả đúng (phải có chữ `device`, **không** phải `unauthorized`):

```
List of devices attached
ABCD1234EFGH	device
```

- `unauthorized` → rút cáp cắm lại, bấm **Cho phép** trên điện thoại.
- Danh sách trống → đổi cáp (nhiều cáp chỉ sạc, không truyền dữ liệu), thử cổng USB khác.

### Bước 4: Cài app

```bash
export ANDROID_HOME=/home/thien/android-sdk
$ANDROID_HOME/platform-tools/adb install -r /home/thien/fitplan/FitPlan.apk
```

Hiện `Success` là xong. Mở app **FitPlan** trong ngăn kéo ứng dụng.

---

## Sau khi cài — kiểm tra app đã chạy offline

1. **Tắt WiFi và dữ liệu di động** trên điện thoại.
2. Bấm **giữ** biểu tượng FitPlan → **Thông tin ứng dụng** → **Dữ liệu di động** → tắt hết.
3. Mở app. Nếu vẫn vào được bình thường, bấm qua lại 3 tab **Gym / Thống kê / Toeic** mà không có lỗi → **đã chạy hoàn toàn offline**.

---

## Dữ liệu nằm ở đâu

Dữ liệu lưu trong bộ nhớ riêng của app (`localStorage` của WebView). **Không tự đồng bộ** với máy tính.

Muốn chuyển dữ liệu từ máy tính sang điện thoại:

1. Trên máy tính: mở app → **Cài đặt** (bánh răng góc phải) → **Xuất JSON** → lưu file.
2. Chép file đó sang điện thoại.
3. Trên điện thoại: mở app → **Cài đặt** → **Nhập** → chọn file vừa chép.

> Gỡ app là **mất hết dữ liệu**. Nên xuất JSON để sao lưu định kỳ.

---

## Cập nhật app sau khi sửa code

```bash
cd /home/thien/fitplan
npm run build            # build lại web
npx cap sync android     # chép vào project Android
cd android
JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 \
ANDROID_HOME=/home/thien/android-sdk \
./gradlew assembleRelease
cp app/build/outputs/apk/release/app-release.apk ../FitPlan.apk
```

Rồi cài lại bằng `adb install -r` hoặc chép file mới vào điện thoại như Cách 1.

> **Dùng `assembleRelease`, không dùng `assembleDebug`.**
> Bản debug bị lược bỏ phần tối ưu nên nặng gấp 2,5 lần (8,2 MB so với 3,2 MB).

---

## Đổi icon

Icon được **vẽ bằng code**, không phải file tay. Muốn đổi icon:

1. Sửa các hàm `in_figure()`, `background()`, `_stars()` trong **`tools/make-icons.py`**.
2. Chạy lại:

```bash
python3 tools/make-icons.py
```

Script tự ghi ra toàn bộ: icon PWA, `favicon.svg`, mipmap Android (5 độ phân giải), lớp adaptive icon và splash dọc/ngang.

---

## Khi có lỗi

| Lỗi | Cách xử lý |
|---|---|
| `adb: command not found` | Dùng đường dẫn đầy đủ `$ANDROID_HOME/platform-tools/adb` |
| `adb devices` trống | Đổi cáp USB, thử cổng khác, kiểm tra đã bật Gỡ lỗi USB |
| `unauthorized` | Rút cáp cắm lại, bấm **Cho phép** trên điện thoại |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Gỡ app cũ trên điện thoại rồi cài lại |
| `INSTALL_FAILED_USER_RESTRICTED` | Bật **Cài đặt qua USB** trong Tùy chọn nhà phát triển (máy Xiaomi/Redmi) |
| "Ứng dụng chưa được cài đặt" khi bấm file APK | Bật **Cài đặt ứng dụng không rõ nguồn gốc** cho ứng dụng đang mở file |
| Play Protect chặn | Bấm **Vẫn cài**; hoặc tạm tắt Play Protect trong CH Play → ảnh đại diện → Play Protect |
| App trắng màn hình | Chạy `npx cap sync android` rồi build lại |
| `JAVA_HOME is not set` | Thêm `JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64` trước lệnh gradlew |
| Icon app vẫn là ảnh cũ | Gỡ app rồi cài lại — Android lưu icon trong launcher |

---

## Ghi chú kỹ thuật

- **App ID:** `com.thien.fitplan`
- **Tên hiển thị:** FitPlan
- **minSdk:** 24 (Android 7.0 trở lên)
- **targetSdk:** 36
- **Kích thước APK:** ~3,2 MB
- **Không xin quyền nào cả.** App chạy offline hoàn toàn; quyền `INTERNET` mặc định của Capacitor đã bị gỡ trong `AndroidManifest.xml` bằng `tools:node="remove"`.
- **Không có mã native** (`.so`) nên chạy được trên mọi loại CPU Android.
- **Bản release ký bằng khoá debug** (`android/app/build.gradle` → `signingConfig signingConfigs.debug`). Chỉ dùng để cài trên máy cá nhân; muốn phát hành Play Store phải tạo khoá riêng và ký bằng khoá đó — **khoá phát hành không đổi được sau khi đã đăng lên**.
- **Bật sao lưu hệ thống** (`allowBackup="true"`): Android có thể tự sao lưu dữ liệu app khi đăng nhập tài khoản Google. Vẫn nên xuất JSON để chắc chắn.
