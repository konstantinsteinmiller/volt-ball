// culori ships untyped ESM; tools/downlevelColors.ts only uses parse + formatHex8
// on rgb colours, so the rgb channels are typed as numbers.
declare module 'culori' {
  export type Color = { mode: string; r: number; g: number; b: number; alpha?: number }
  export function parse(color: string): Color | undefined
  export function formatHex8(color: Color | string): string
}
