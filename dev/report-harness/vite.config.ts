// DEV ONLY —— 报告测试页的独立构建配置（输出到 dist-harness/，不影响应用构建）
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  root: __dirname,
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "../../src") },
  },
  build: {
    outDir: path.resolve(__dirname, "../../dist-harness"),
    emptyOutDir: true,
  },
});
