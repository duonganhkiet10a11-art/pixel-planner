import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pixelplanner.app',
  appName: 'Pixel Planner',
  webDir: 'client/dist',
  backgroundColor: '#FAF8F5',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#FAF8F5',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#D96B43',
      sound: 'beep.wav',
    },
  },
};

export default config;
