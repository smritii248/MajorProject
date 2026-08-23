import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,         // Exposes the server to your local network
    allowedHosts: true, // Permits connections from external hostnames
  },
});