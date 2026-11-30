# The World Today — 29 November 2026

A make.fun `news-image-20261129` entry. The program draws a 1024x1024
newspaper front page for Sunday 29 November 2026 in pure Node stdlib
(hand-rolled bitmap font + PNG encoder) and writes it to
`/output/entry.png`. No network, no clock, no randomness — two runs write
identical bytes.

Lead story: Spain's snap election — the conservative PP wins 134 seats,
Vox doubles to 52, Pedro Sanchez concedes after eight years, on record
turnout near 79%, the highest since 1982. Supporting stories: three Houthi
ballistic missiles intercepted over Riyadh and the Eastern Province;
Russian strikes kill at least three in Ukraine; Swiss voters ease arms
exports, 54.3% to 45.7%; more than 100 aftershocks counted in Los Angeles
after Saturday's 5.0 quake.

Run locally:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
