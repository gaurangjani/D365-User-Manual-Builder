import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const rootDir = import.meta.dirname;

// Chrome Web Store (Manifest V3) forbids remotely hosted code. jsPDF contains an
// unused "pdfobjectnewwindow" output mode that would load a script from a CDN.
// We never call it, so remove that branch from the bundled library.
const removeRemoteCodeFromJsPdf = (): Plugin => ({
  name: "remove-remote-code-from-jspdf",
  enforce: "pre",
  transform(code, id) {
    if (!/node_modules[\\/]jspdf[\\/]/.test(id) || !code.includes("pdfobjectnewwindow")) {
      return null;
    }
    const pattern = /case\s*"pdfobjectnewwindow"\s*:[\s\S]*?(?=case\s*"pdfjsnewwindow"\s*:)/;
    if (!pattern.test(code)) {
      throw new Error("jsPDF layout changed: cannot strip the remote pdfobject branch.");
    }
    return {
      code: code.replace(
        pattern,
        'case "pdfobjectnewwindow":throw new Error("The pdfobjectnewwindow output mode is not supported.");'
      ),
      map: null
    };
  }
});

export default defineConfig({
  base: "./",
  plugins: [removeRemoteCodeFromJsPdf(), react()],
  build: {
    modulePreload: false,
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        popup: resolve(rootDir, "popup.html"),
        options: resolve(rootDir, "options.html"),
        review: resolve(rootDir, "review.html"),
        sidepanel: resolve(rootDir, "sidepanel.html"),
        background: resolve(rootDir, "src/background/serviceWorker.ts"),
        content: resolve(rootDir, "src/content/contentScript.ts")
      },
      output: {
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]"
      }
    }
  }
});
