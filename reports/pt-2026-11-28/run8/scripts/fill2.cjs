// run8: sharpness verdict on every timeline shot, the commits that landed during the pass, P-17 after bcda865
const fs = require('fs'), d = JSON.parse(fs.readFileSync('playtest.json', 'utf8')), blur = JSON.parse(fs.readFileSync('run8/blur.json', 'utf8'))
const src = { 'n8-f30-landscape-hero': 'f30-landscape-01-hero', 'n8-flyby-stage1': 'f30-desktop-02-flyby', 'n8-f30-landscape-lesson': 'f30-landscape-03-lesson-double', 'n8-f30-phone-lesson': 'f30-phone-03-lesson-double', 'n8-f30-desktop-30s': 'f30-desktop-05-30s', 'n8-touch-jump-charge': 'touch-landscape-jump-charge', 'n8-touch-release': 'touch-landscape-release-midair', 'n8-tank-touch': 'ft-landscape-tank-hint', 'n8-tank-desktop': 'ft-desktop-tank-hint', 'n8-taunt': 'ft-desktop-taunt-5', 'n8-flyby-bastion': 'ft-landscape-flyby-9', 'n8-strip-gunner': 'ft-phone-strip-4', 'n8-result': 'ft-desktop-result', 'n8-door': 'ft-desktop-door-vault', 'n8-finale-desktop': 'ft-desktop-finale', 'n8-finale-portrait': 'ft-phone-finale', 'n8-portrait-stage8': 'st-phone-08' }
for (const t of d.timeline) {
  const k = t.shot.replace('.png', '')
  if (src[k]) { const b = blur[src[k] + '.png']; t.what += ` [sharpness probe: ${b.ov}${b.soft ? `, ${b.soft} of 9 regions soft` : ''}, acutance drop ${b.drop}]` }
  else if (/n8-stages/.test(k)) t.what += ' [a downscaled sheet: not a sharpness sample; its 15 originals were probed]'
}
d.changedSince.intro += ' While this pass ran, three more commits landed (bcda865 recompressed 64 painted sprites, b5f8a38 committed part of this pass\'s work in progress with the roadmap, 1d73c1c wired in the painted hero and world effects); everything here was measured on 10c7abb and does not cover them.'
d.harnessLimits.push('Measured tree: 10c7abb (plus the uncommitted version bump). HEAD moved to 1d73c1c during the pass (recompressed sprites and painted effects in render.js); none of that is in these numbers.')
d.tester.model = 'Claude Opus 5.5 (automated, eighth pass, 2026-12-02 evening, tree 10c7abb)'
const p17 = d.findings.find((f) => f.title.includes('recompressed'))
p17.what = 'Measured before bcda865: no uncommitted images in the tree, and the web build from committed files was 10,016,126 bytes (9.55 MiB), so the 7.65 MiB set was not in it. bcda865 (committed during this pass) recompressed 64 painted sprites (1758 to 1344 kB by its message); not measured here.'
p17.title = '[PARTLY] The smaller recompressed images are only partly in the build'
fs.writeFileSync('playtest.json', JSON.stringify(d, null, 1) + '\n')
console.log('ok', d.timeline.length, d.findings.length)
