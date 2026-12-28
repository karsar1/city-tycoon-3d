import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.citytycoon3d.game',
  appName: 'City Tycoon 3D',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#DCEEFF',
  android: {
    allowMixedContent: false,
    backgroundColor: '#DCEEFF',
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#DCEEFF',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
