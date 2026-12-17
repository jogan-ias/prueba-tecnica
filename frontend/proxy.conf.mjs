// Proxy del servidor de desarrollo: la tablet habla con un solo origen (sin CORS).
// En Docker el backend es http://backend:3000; fuera de Docker, localhost.
export default {
  '/api': {
    target: process.env.API_PROXY_TARGET ?? 'http://localhost:3000',
    secure: false,
    changeOrigin: false,
  },
};
