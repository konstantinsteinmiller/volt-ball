<script setup lang="ts">
// A painted bitmap drawn ONCE onto a canvas (and again only when its box or source changes), used wherever an <img> would sit.
// Canvas pixels survive screen recordings and DOM replays that drop <img> / CSS-background files; until the file arrives (or if it
// never does) a soft tinted disc stays visible instead of a hole.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { loadBaked, drawContain, drawCover } from '@/utils/bakedImages'
import { recorderSafe } from '@/utils/recorderSafe'
import { IS_POKI_BUILD } from '@/utils/pokiRecording'

// Poki builds: a plain <img>. Poki's playtest recorder lays a DOM snapshot over the canvases it streams, and that snapshot leaves
// every <canvas> out, so canvas-painted icons were missing from the recordings (src/utils/pokiRecording.ts).
const AS_IMG = IS_POKI_BUILD
const props = defineProps<{ src: string; width?: number | string; height?: number | string; fit?: 'contain' | 'cover' }>()
const el = ref<HTMLCanvasElement | null>(null)
let img: HTMLImageElement | null = null
let ro: ResizeObserver | null = null
let alive = true
let timer: ReturnType<typeof setInterval> | null = null

const num = (v: number | string | undefined): number | undefined => (v === undefined ? undefined : Number(v) || undefined)
const paint = () => {
  const c = el.value
  if (!c) return
  pinUnsizedAxes(c)
  const w = c.clientWidth || num(props.width) || 32
  const h = c.clientHeight || num(props.height) || 32
  const dpr = Math.max(1, window.devicePixelRatio || 1)
  const bw = Math.max(1, Math.round(w * dpr)), bh = Math.max(1, Math.round(h * dpr))
  if (c.width !== bw) c.width = bw
  if (c.height !== bh) c.height = bh
  const ctx = c.getContext('2d')
  if (!ctx) return
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, bw, bh)
  if (img) { if (props.fit === 'cover') drawCover(ctx, img, bw, bh); else drawContain(ctx, img, 0, 0, bw, bh); return }
  ctx.fillStyle = 'rgba(255,210,74,.22)'
  ctx.beginPath(); ctx.arc(bw / 2, bh / 2, Math.min(bw, bh) * 0.36, 0, Math.PI * 2); ctx.fill()
}
const load = async () => {
  img = null
  paint()
  const got = props.src ? await loadBaked(props.src) : null
  if (!alive) return
  img = got
  paint()
}
// A canvas with no CSS size takes its LAYOUT size from its backing store. paint() sizes the backing store from the layout size
// × devicePixelRatio, so such a canvas grows ×dpr on every ResizeObserver tick: on a 3× phone it ran away to 33 million px wide
// within a second and repainted forever (the level select's stars lost their CSS size in a restyle; the modal crawled and the
// machine ran hot). Measured once, the first time the canvas is actually rendered (a canvas inside a display:none parent measures
// 0 and must not be pinned): an axis the page does not size is pinned to the props' size (32 px by default).
let pinChecked = false
const pinUnsizedAxes = (c: HTMLCanvasElement): void => {
  if (pinChecked || !c.getClientRects().length) return
  pinChecked = true
  const sw = c.width, sh = c.height
  c.width = 1; c.height = 1
  const freeW = !c.style.width && c.clientWidth <= 1
  const freeH = !c.style.height && c.clientHeight <= 1
  c.width = 1; c.height = 1
  const sizedW = freeW ? 0 : c.clientWidth
  const sizedH = freeH ? 0 : c.clientHeight
  c.width = sw; c.height = sh
  // a free axis follows the props, else the sized axis (the icons are square), else 32 px
  const w = num(props.width) ?? (sizedH || num(props.height) || 32)
  const h = num(props.height) ?? (sizedW || num(props.width) || 32)
  if (freeW) c.style.width = `${w}px`
  if (freeH) c.style.height = `${h}px`
}
onMounted(() => {
  if (AS_IMG) return
  void load()
  // a recorder that started after this icon was painted never saw it: while one is hooked in, repaint now and then (a handful of image draws)
  timer = setInterval(() => { if (img && recorderSafe()) paint() }, 1500)
  if (typeof ResizeObserver !== 'undefined' && el.value) { ro = new ResizeObserver(() => paint()); ro.observe(el.value) }
})
onBeforeUnmount(() => { alive = false; ro?.disconnect(); if (timer) clearInterval(timer) })
watch(() => props.src, () => { if (!AS_IMG) void load() })
</script>

<template lang="pug">
  img.baked-img(v-if="AS_IMG" :src="src" :width="num(width) ?? 32" :height="num(height) ?? 32" decoding="async" :style="{ width: width ? num(width) + 'px' : undefined, height: height ? num(height) + 'px' : undefined, objectFit: fit === 'cover' ? 'cover' : 'contain' }")
  canvas.baked-img(v-else ref="el" :width="num(width) ?? 32" :height="num(height) ?? 32" :style="{ width: width ? num(width) + 'px' : undefined, height: height ? num(height) + 'px' : undefined }")
</template>

<style scoped lang="sass">
.baked-img
  display: block
  object-fit: contain
</style>
