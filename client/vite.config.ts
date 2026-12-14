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

const RELEASE_HIGHLIGHTS = {
  vi: [
    'Đa ngôn ngữ toàn diện Tiếng Việt · English · 日本語 cho mọi màn hình, mã lỗi API & J.A.R.V.I.S.',
    'Optimistic UI 0ms, Mobile Swipe 60fps, Titlebar Windows 11 & OTA Restart to Update',
    'Phiếu báo lỗi & DPO 1 chạm kèm ảnh chụp màn hình gửi thẳng tới kiet135555@gmail.com',
  ],
  en: [
    'Full VI · EN · JA localization across every view, API error codes, OTP emails & J.A.R.V.I.S. voice',
    '0ms Optimistic UI, 60fps Mobile Swipe, Borderless Windows Titlebar & Restart to Update OTA',
    '1-tap DPO & Bug Ticket with active page context and screenshots to kiet135555@gmail.com',
  ],
  ja: [
    '全画面・APIエラーコード・OTPメール・J.A.R.V.I.S.音声の日本語・英語・ベトナム語完全対応',
    '0ms Optimistic UI、モバイル60fpsスワイプ、Windowsタイトルバー＆再起動更新OTA',
    '画面コンテキストとスクリーンショット付きで kiet135555@gmail.com へ送れるDPO窓口',
  ],
};

function emitVersionJsonPlugin(): Plugin {
  const payload = JSON.stringify(
    {
      version: APP_VERSION,
      buildId: BUILD_TIME,
      buildTime: BUILD_TIME,
      releaseDate: BUILD_TIME.slice(0, 10),
      highlights: RELEASE_HIGHLIGHTS,
      changelog: RELEASE_HIGHLIGHTS,
    },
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
  base: './',
  build: {
    sourcemap: false,
  },
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __BUILD_TIME__: JSON.stringify(BUILD_TIME),
    __APP_BUILD_ID__: JSON.stringify(BUILD_TIME),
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
        start_url: '/?view=workspace',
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
      '/api': { target: process.env.API_PROXY_TARGET || 'http://localhost:3001', changeOrigin: true },
      '/socket.io': { target: process.env.API_PROXY_TARGET || 'http://localhost:3001', ws: true, changeOrigin: true },
    },
  },
  preview: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': { target: process.env.API_PROXY_TARGET || 'http://localhost:3001', changeOrigin: true },
      '/socket.io': { target: process.env.API_PROXY_TARGET || 'http://localhost:3001', ws: true, changeOrigin: true },
    },
  },
});
