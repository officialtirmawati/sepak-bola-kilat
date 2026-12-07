# sepak-bola-kilat

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/officialtirmawati/sepak-bola-kilat/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/officialtirmawati/sepak-bola-kilat/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Sepak Bola Kilat** — game sepak bola 2D orisinal: Garuda Merah vs Samudra Biru,
5 lawan 5 di lapangan bergaris dengan dua gawang, papan skor, dan jam
pertandingan. Kendalikan satu pemain (cincin kuning), umpan ke rekan,
tahan Spasi untuk mengisi tembakan, dan cetak gol sebelum full-time.

## Cara main

- **WASD / panah** — gerakkan pemain • **Shift** — sprint (menguras stamina)
- **Spasi** — tahan untuk mengisi tembakan, lepas untuk menembak (tembakan keras naik dari rumput)
- **X** — umpan ke rekan terbaik • **Klik** — umpan ke arah klik, atau tembak ke gawang kalau klik jatuh di mulut gawang
- **Klik rekan** — ganti pemain yang dikendalikan • **P** — jeda • **R** — mulai ulang • **M** — suara

## Yang ada di dalam game

- Pertandingan penuh 2 × 60 detik (ditampilkan sebagai 90 menit) dengan
  kick-off, jeda babak, perayaan gol (konfeti + sorak penonton), dan layar
  full-time beserta pemenang dan statistik tembakan / umpan / tekel.
- AI lawan dan rekan: pressing, marking, lari mendukung, kiper yang
  menjaga garis dan menerjang bola berbahaya.
- Fisika bola: gesekan, pantulan tiang gawang, dan tembakan yang naik
  (lift) — plus stamina pemain yang memengaruhi lari dan kerasnya tembakan.
- Suara disintesis dengan WebAudio (peluit, tendangan, sorak penonton) —
  tanpa file audio, tanpa request jaringan.

## Run it

```sh
node serve.ts
```

Lalu buka http://localhost:8080 di desktop Chrome. Game ini file statis
di bawah `game/` — tanpa build step, tanpa jaringan.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5c5v3h73&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
