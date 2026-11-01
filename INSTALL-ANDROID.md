# Cài FitPlan lên điện thoại Android

App chạy **hoàn toàn offline** trên điện thoại. Sau khi cài xong, **không cần máy tính, không cần WiFi** — mở là chạy, dữ liệu lưu trong máy.

---

## Cách 1 — Cài bằng cáp USB (APK)

### Bước 1: Bật chế độ nhà phát triển trên điện thoại

1. Mở **Cài đặt** → **Giới thiệu điện thoại** (hoặc **Thông tin phần mềm**).
2. Bấm liên tục **7 lần** vào **Số bản dựng** (Build number).
3. Nhập mã PIN/mật khẩu nếu máy hỏi → hiện "Bạn đã là nhà phát triển".

### Bước 2: Bật gỡ lỗi USB

1. Quay lại **Cài đặt** → **Tùy chọn nhà phát triển** (Developer options).
2. Bật **Gỡ lỗi USB** (USB debugging).
3. Cắm cáp vào máy tính.
4. Trên điện thoại hiện hộp thoại **"Cho phép gỡ lỗi USB?"** → bấm **Cho phép** (nhớ tích "Luôn cho phép từ máy tính này").

### Bước 3: Kiểm tra máy tính nhận được điện thoại

```bash
export ANDROID_HOME=/home/thien/android-sdk
$ANDROID_HOME/platform-tools/adb devices
```

Kết quả đúng trông như thế này (có chữ `device`, **không** phải `unauthorized`):

```
List of devices attached
ABCD1234EFGH	device
```

- Nếu hiện `unauthorized` → rút cáp cắm lại, bấm **Cho phép** trên điện thoại.
- Nếu danh sách trống → đổi cáp (nhiều cáp chỉ sạc, không truyền dữ liệu), thử cổng USB khác.

### Bước 4: Cài app

File APK đã build sẵn ở **`/home/thien/fitplan/FitPlan.apk`**.

```bash
export ANDROID_HOME=/home/thien/android-sdk
$ANDROID_HOME/platform-tools/adb install -r /home/thien/fitplan/FitPlan.apk
```

Hoặc cài trực tiếp từ project Android:

```bash
$ANDROID_HOME/platform-tools/adb install -r \
  /home/thien/fitplan/android/app/build/outputs/apk/debug/app-debug.apk
```

Hiện `Success` là xong. Mở app **FitPlan** trong ngăn kéo ứng dụng.

---

## Cách 2 — Cài không cần cáp (chép file APK)

1. Chép file `app-debug.apk` vào điện thoại (qua cáp ở chế độ truyền tệp, Google Drive, Zalo…).
2. Trên điện thoại, mở **Trình quản lý tệp** → bấm vào file `.apk`.
3. Android hỏi **"Cài đặt ứng dụng không rõ nguồn gốc?"** → bấm **Cài đặt** / **Cho phép**.
4. Bấm **Cài đặt** → **Mở**.

> Nếu bị chặn: **Cài đặt** → **Ứng dụng** → **Quyền truy cập đặc biệt** → **Cài đặt ứng dụng không rõ nguồn gốc** → chọn ứng dụng đang mở file (Trình quản lý tệp / Chrome) → **Cho phép**.

---

## Cách 3 — PWA qua trình duyệt (chỉ để xem thử)

Cách này **cần máy tính đang bật** và **cùng WiFi**, nên chỉ dùng để xem nhanh, không phải app thật.

```bash
cd /home/thien/fitplan
npm run build
npx vite preview --host 0.0.0.0 --port 4173
```

Mở trên điện thoại: `http://<IP-máy-tính>:4173`

Lấy IP bằng: `hostname -I`

---

## Sau khi cài

### Dữ liệu nằm ở đâu

Dữ liệu lưu trong bộ nhớ riêng của app trên điện thoại (`localStorage` của WebView). **Không tự đồng bộ** với máy tính.

Muốn chuyển dữ liệu từ máy tính sang điện thoại:

1. Trên máy tính: mở app → **Cài đặt** → **Xuất JSON** → lưu file.
2. Chép file đó sang điện thoại.
3. Trên điện thoại: mở app → **Cài đặt** → **Nhập** → chọn file vừa chép.

> Gỡ app là **mất hết dữ liệu**. Nên xuất JSON để sao lưu định kỳ.

### Cập nhật app sau khi sửa code

```bash
cd /home/thien/fitplan
npm run build          # build lại web
npx cap sync android   # chép vào project Android
cd android
JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 \
ANDROID_HOME=/home/thien/android-sdk \
./gradlew assembleDebug
# rồi cài lại bằng adb install -r ...
```

---

## Khi có lỗi

| Lỗi | Cách xử lý |
|---|---|
| `adb: command not found` | Dùng đường dẫn đầy đủ `$ANDROID_HOME/platform-tools/adb` |
| `adb devices` trống | Đổi cáp USB, thử cổng khác, kiểm tra đã bật Gỡ lỗi USB |
| `unauthorized` | Rút cáp cắm lại, bấm **Cho phép** trên điện thoại |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Gỡ app cũ trên điện thoại rồi cài lại |
| `INSTALL_FAILED_USER_RESTRICTED` | Bật **Cài đặt qua USB** trong Tùy chọn nhà phát triển (máy Xiaomi/Redmi) |
| App trắng màn hình | Chạy `npx cap sync android` rồi build lại |
| `JAVA_HOME is not set` | Thêm `JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64` trước lệnh gradlew |

---

## Ghi chú kỹ thuật

- **App ID:** `com.thien.fitplan`
- **Tên hiển thị:** FitPlan
- **minSdk:** 24 (Android 7.0 trở lên)
- **targetSdk:** 36
- **APK debug** ký bằng khóa debug, chỉ để cài thử. Muốn phát hành Play Store phải build **release** và ký bằng khóa riêng.
- **Không xin quyền nào cả.** App chạy offline hoàn toàn; quyền `INTERNET` mặc định của Capacitor đã được gỡ trong `AndroidManifest.xml`.
- **Không có mã native** (`.so`) nên chạy được trên mọi loại CPU Android.
- **Bật sao lưu hệ thống** (`allowBackup="true"`): Android có thể tự sao lưu dữ liệu app khi bạn đăng nhập tài khoản Google. Vẫn nên xuất JSON để chắc chắn.
