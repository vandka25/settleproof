# Build log 22 Dec 2026 lanjut, tahap 25-26 Dec dikerjakan malam ini

Perintah user 22 Dec 18:34 WIB: yaudah lanjutkan. Tidak ada submit
BUIDL, tidak ada kartu. Teks final persetujuan user 27 Dec, submit
target 28 Dec, deadline 30 Dec 03:00 WIB.

## Blind hostile run, cacat nyata ketangkap

`judge/blind.mjs`, seed 777001, keluarga serangan berbeda dari suite
utama, 20 jujur dan 20 hostile.

- Run pertama: jujur terbayar 15/20, kerja buruk 0/20. Lima kegagalan
  semua keluarga yang sama, baris duplikat dengan nominal berbeda.
  Penyebab: kunci urut duplikat di worker memakai nominal sebagai
  string, jadi "1000" mengurut sebelum "900", sedangkan verifier
  mengurut numerik. Worker dan verifier memilih pemenang duplikat
  berbeda, hash jujur tidak cocok, kerja benar tidak terbayar.
  Record gagal disimpan `results/blind-run-first.json`.
- Perbaikan: nominal di-zero-pad pada kunci urut di
  `lib/reconcile.mjs`, komentar cacat di kode. Regression adalah
  blind run itu sendiri.
- Run ulang: jujur 20/20, kerja buruk 0/20, exit 0. Suite utama
  tetap 20/20, 0/20, baseline 20/20. Hash contoh
  15dc8c07292585d6ae5794ed7b1fec38c3521ec818aa65d975ddcd3aeb2342f3
  tidak berubah, jadi bukti loop on-chain tetap cocok.

## Frontend lookup tanpa wallet

`docs/index.html`, statis tanpa build step: angka judge dan blind,
kontrak, tiga loop dengan hash dan link explorer, status Horizon
live yang di-fetch saat halaman dibuka, lookup transaksi testnet
apa pun tanpa wallet, batas jujur, link JUDGE-GUIDE dan SECURITY.

Deploy: Vercel dicoba dulu, token CLI tersimpan tidak valid
(`vercel whoami`: specified token is not valid), jadi jalur resmi
berikutnya GitHub Pages dari repo yang sama, folder docs, URL
https://vandka25.github.io/settleproof/. Status live diverifikasi
setelah push, dicatat di laporan run ini. Tidak ada tunnel VM.

## Dokumen juri dan keamanan

- `JUDGE-GUIDE.md`: cek 2 menit, perintah dan link persis, output
  yang diharapkan, kegagalan blind pertama disebut.
- `SECURITY.md`: model ancaman, siapa percaya siapa, yang ditegakkan
  kontrak dan verifier, yang tidak dilindungi (input sampah
  konsisten, verifier jahat bisa menolak bukan mencuri, kolusi,
  custody, token mainnet belum teruji, tidak ada admin/upgrade,
  privasi, availability). Klaim dicocokkan ke lib.rs.

## README

Hanya klaim terbukti ditambah: angka blind, kegagalan pertama dan
perbaikannya, link proof page, judge guide, SECURITY.

## Sisa menuju teks final 27 Dec

Cerita pasar satu paragraf sudah ada di README dan proof page;
video demo satu run kontinu dan draft teks BUIDL tahap 27 Dec,
persetujuan teks final user 27 Dec, clone segar dan audit klaim
28 Dec, submit satu kali bersih 28 Dec. Gerbang pivot 24 Dec tetap
dinilai ulang dengan keadaan lapangan, kriterianya sudah terpenuhi.
