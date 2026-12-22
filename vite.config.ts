import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Em desenvolvimento, o proxy mantém front e API na mesma origem (cookies de sessão e CSRF funcionam sem CORS).
export default defineConfig(({ mode }) => {
  // Dados fictícios no lugar do backend: `npm run demo` e a prévia da Vercel desta branch de teste,
  // que sem isso falaria com o backend de produção (ver vercel.json).
  const demo = mode === 'demo' || process.env.VERCEL_GIT_COMMIT_REF === 'claude/versao-de-teste';
  return {
    plugins: [react()],
    define: demo ? { 'import.meta.env.VITE_DEMO': JSON.stringify('true') } : {},
    server: {
      port: 5173,
      proxy: { '/api': { target: process.env.VITE_API_TARGET ?? 'http://localhost:8080', changeOrigin: false } },
    },
  };
});
