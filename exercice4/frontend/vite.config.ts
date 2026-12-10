import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev: http://localhost:5173 with /api proxied to Laravel (php artisan serve on :8000).
// Build: files go to backend/public/spa (served statically at /spa/). Pages live at /app/<page>, a path with no
// folder behind it, so PHP's built-in server always hands it to Laravel (routes/web.php) and every page has a link.
export default defineConfig({
    plugins: [react()],
    base: "/spa/",
    server: { port: 5173, proxy: { "/api": { target: "http://localhost:8000", changeOrigin: true } } },
    build: { outDir: "../backend/public/spa", emptyOutDir: true, chunkSizeWarningLimit: 1500 }
});
