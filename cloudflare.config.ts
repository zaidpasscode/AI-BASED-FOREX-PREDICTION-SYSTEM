import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./worker/index.js" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "ai-based-forex-prediction-system",
    entrypoint,
    compatibilityDate: "2026-12-18",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      DB: bindings.d1({
        id: "fb5d6e90-478b-4b2f-afa8-b9ce8c50c4f1",
        name: "ai-forex-prediction-db"
      }),
      AVATARS: bindings.r2({ name: "ai-forex-avatars" }),
      ASSETS: bindings.assets()
    },
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"]
    },
    observability: {
      enabled: true
    }
  }
});
