import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

function serveSchoolRootPlugin(): Plugin {
  return {
    name: 'serve-school-root',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/' || req.url === '/index.html') {
          req.url = '/school.html';
        }
        next();
      });
    },
  };
}

// Standalone School Learning Management System (SIM Sekolah Jarimatika 3D)
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), serveSchoolRootPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5175,
    strictPort: false,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4175,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist-school',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        school: resolve(__dirname, 'school.html'),
      },
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'zustand'],
          'three-vendor': ['three', '@react-three/fiber'],
          'supabase-vendor': ['@supabase/supabase-js'],
        },
      },
    },
  },
});
