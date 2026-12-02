import { defineConfig, mergeConfig } from 'vitest/config'
import base from 'C:/Users/konst/Documents/__p/volt-flicker/vitest.config.ts'
export default mergeConfig(base, defineConfig({
  root: 'C:/Users/konst/Documents/__p/volt-flicker',
  test: { include: ['reports/pt-2026-11-28/run8/scripts/*.bot.ts'], setupFiles: ['./tests/save/setup.ts'] }
}))
