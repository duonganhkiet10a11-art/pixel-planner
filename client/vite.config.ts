import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkgPath = path.resolve(__dirname, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
const APP_VERSION = pkg.version || '1.0.2';
const BUILD_TIME = new Date().toISOString();

const RELEASE_HIGHLIGHTS = [
  'Bổ sung Modal Pháp lý chuẩn VN & Quốc tế (Điều khoản, Bảo mật 11 quyền, Liên hệ DPO)',
  'Đồng bộ biến màu toàn cục tức thì & ghim cố định thanh nhập chat trên mọi màn hình',
  'Đóng gói chuẩn đa nền tảng v1.0.2 cho Windows (.exe), Android (.apk) & iOS',
];

function emitVersionJsonPlugin(): Plugin {
  const payload = JSON.stringify(
    { version: APP_VERSION, buildTime: BUILD_TIME, highlights: RELEASE_HIGHLIGHTS },
    null,
    2
  );
  return {
    name: 'pixel-planner-version-json',
    buildStart() {
      fs.writeFileSync(path.resolve(__dirname, 'public', 'version.json'), payload, 'utf8');
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      if (fs.existsSync(distDir)) {
        fs.writeFileSync(path.join(distDir, 'version.json'), payload, 'utf8');
      }
    },
  };
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __BUILD_TIME__: JSON.stringify(BUILD_TIME),
  },
  plugins: [
    react(),
    tailwindcss(),
    emitVersionJsonPlugin(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      injectManifest: {
        injectionPoint: undefined,
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
      manifest: {
        name: 'Pixel Planner — Luxury Time Studio',
        short_name: 'Planner',
        description: 'Quản lý thời gian cá nhân thông minh cùng trợ lý AI',
        start_url: '/',
        display: 'standalone',
        background_color: '#FAF8F5',
        theme_color: '#D96B43',
        icons: [
          { src: '/icons/icon-192.png?v=4', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png?v=4', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: true },
      '/socket.io': { target: 'http://localhost:3001', ws: true, changeOrigin: true },
    },
  },
});
