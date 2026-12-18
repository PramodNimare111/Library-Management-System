import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    /* The first run downloads the in-memory MongoDB binary (~230MB),
       so hooks need more time than usual */
    hookTimeout: 600000,
    testTimeout: 60000,
    /* Run integration files one at a time so each gets its own MongoMemoryServer */
    fileParallelism: false,
  },
});
