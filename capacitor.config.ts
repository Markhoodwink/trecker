import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ru.markkun.trecker',
  appName: 'Трекер',
  webDir: 'dist',
  backgroundColor: '#09090B',
  android: {
    backgroundColor: '#09090B',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
