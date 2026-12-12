import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const useNgrokHmr =
    env.VITE_NGROK_HMR === 'true' ||
    globalThis.process?.env?.VITE_NGROK_HMR === 'true';

  return {
    server: {
      allowedHosts: ['.ngrok-free.dev', '.ngrok.io'],
      proxy: {
        '/api': {
          target: 'http://localhost:8000',
          changeOrigin: true,
        },
      },
      ...(useNgrokHmr ? { hmr: { clientPort: 443 } } : {}),
    },
    plugins: [react()],
  };
})