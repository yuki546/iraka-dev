import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom", // ブラウザ相当のDOM環境を Node.js で再現
    globals: true, // describe/it/expect を import なしで使える
    setupFiles: ["./vitest.setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"), // @/* エイリアスを Vitest にも認識させる
    },
  },
});
