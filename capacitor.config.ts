import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.thien.fitplan',
  appName: 'FitPlan',
  webDir: 'dist',
  android: {
    // App chỉ chạy offline, không cần dùng mạng ngoài.
    allowMixedContent: false,
  },
  server: {
    // Nạp từ file trong máy, không trỏ ra server ngoài.
    androidScheme: 'https',
  },
};

export default config;
