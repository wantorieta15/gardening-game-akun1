# Kebun Senja — Berkebun 20 Hari, Empat Musim

[![Kebun Senja](https://img.shields.io/badge/game-Kebun%20Senja-7ec850.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![walta-exchange](https://img.shields.io/badge/maker-walta--exchange-3a5f8a.svg)](https://make.fun/@walta-exchange)
[![MIT](https://img.shields.io/badge/license-MIT-f2c230.svg)](./LICENSE)

Game berkebun orisinal untuk bounty **Best Gardening Game** di [make.fun](https://make.fun/c/best-gardening-game-20261201-2200) — dibuat oleh **@walta-exchange** (Akun 1).

## Cara bermain

Tanam, siram, dan panen selama **20 hari, empat musim** (Semi, Panas, Gugur, Dingin) di kebun senja.
Setiap tanaman punya jadwal dan musim favoritnya sendiri: tanaman musimnya tumbuh lebih
cepat dan laku lebih mahal, jadi pilihan mau menanam apa — dan kapan — itu yang menentukan.

- **6 tanaman**: Wortel, Tomat, Matahari, Cabai, Labu, Kubis — dibuka bertahap lewat level.
- **Tanah & air**: tanaman hanya tumbuh di tanah yang basah. Ember siram berisi 12 siraman,
  isi ulang gratis di sumur. Tanah kering seharian membuat tanaman **layu** (siram untuk
  menyelamatkannya).
- **Gulma**: tumbuh semalam di bedeng kosong maupun berisi — cangkul sebelum menghambat tumbuh.
- **Ekonomi**: beli benih, panen buah ke keranjang, jual semuanya di pasar dengan harga musim.
- **Level & XP**: menanam, menyiram, dan memanen menaikkan level dan membuka benih baru.
- **Akhir musim**: setelah hari ke-20, skor akhir = koin + nilai panen + level + jumlah panen.

## Kontrol

| Aksi | Cara |
| --- | --- |
| Pilih benih | Klik toko benih, atau tombol `1`–`6` |
| Tanam / siram / panen / cangkul | Klik bedeng (alat aktif di panel kanan) |
| Ganti alat | `Q` siram, `E` panen, `X` cangkul |
| Siram cepat | Klik kanan pada bedeng |
| Isi ember | `F` atau tombol sumur |
| Jual semua panen | `M` atau tombol jual |
| Akhiri hari lebih cepat | `Spasi` |
| Jeda / mulai ulang | `P` / `R` |

Mouse dan keyboard melakukan hal yang sama di frame yang sama; tidak ada aksi yang
terlewat karena jeda antar-frame.

## Menjalankan

```sh
node serve.ts
# buka http://localhost:8080
```

Game ini file statis murni (`game/`), tanpa build step dan tanpa permintaan jaringan.
Semua gambar digambar di canvas, semua suara disintesis dengan WebAudio — tanpa file aset.

## Determinisme

Simulasi memakai RNG ber-seed tetap (mulberry32) dan fixed timestep 1/60 detik; tidak ada
`Math.random()`, `Date.now()`, atau `performance.now()` di jalur simulasi. Dua run
berskrip yang sama menghasilkan state yang identik bit demi bit — lihat
`tools/determinism.mjs`:

```sh
node tools/determinism.mjs
```

## Lisensi

MIT — lihat [LICENSE](./LICENSE).
