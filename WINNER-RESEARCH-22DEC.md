# Riset pemenang dan audit kekurangan SettleProof, 22 Dec 2026

Perintah user 22 Dec 17:40 WIB: lakukan terbaik, riset dulu, belajar
dari kekalahan, berpikir harus bisa melampaui pemenang. File ini
riset dan rencana, bukan submit. Repo publik tidak diubah oleh riset
ini.

Keadaan kita: Stellar Hacks Full Orbit DoraHacks, terdaftar GitHub
vandka25, deadline 30 Dec 2026 03:00 WIB (29 Dec 20:00 UTC), pool
$10.000 XLM top 10 (1st $3.000, 2nd $2.000, 3rd $1.250, 4th $1.000,
5th $750, 6th sampai 10th $400), sekitar 1.527 peserta, estimasi
sekitar 137 proyek. Konsep SettleProof: agen pekerja dibayar hanya
setelah verifier deterministik membuktikan rekonsiliasi invoice benar,
escrow Soroban testnet contract
CBY4G7DDQL6WZUT5USXHGJXH3XFT2W2W5QSCFQQ2Z6EOHBKZAT36WUOS, repo
github.com/vandka25/settleproof, 6/6 unit test, job pertama 10 XLM
testnet terkunci terbaca Open.

## Rubrik resmi yang menentukan

Sumber agregator yang mengutip halaman resmi DoraHacks (halaman resmi
sendiri tidak terbaca fetch teks, sudah diverifikasi live browser
22 Dec untuk rules; angka rubrik konsisten di empat agregator
independen):

- Working product, 30 poin. Apakah build, run, dan melakukan yang
  README katakan.
- Innovation, 25 poin. Baru untuk Stellar, atau twist nyata dari ide
  yang dikenal.
- Market fit, 25 poin. Untuk siapa, dan apakah mereka benar benar
  akan memakainya.
- Code quality, 20 poin. Apakah developer lain percaya dan mau
  membangun di atasnya.
- Yang benar benar jalan dihitung lebih dari yang diklaim. Hanya
  kerja selama hackathon yang dinilai. Yang tidak bisa dikonfirmasi
  juri dihitung tidak dikerjakan. Seri dimenangkan skor Working
  product lebih tinggi.
- Syarat: repo open source publik dengan README jelas (apa, untuk
  siapa, cara run), sesuatu yang jalan di Stellar testnet atau
  mainnet dengan contract ID atau tx hash, instruksi run jelas.
  Video opsional.

Sumber rubrik:
https://moonhub.tools/hackathons/stellar-hacks-full-orbit-3e3e1efdf3fc
https://www.hackathonradar.com/database/hackathon/stellar-hacks-full-orbit-2026
https://devhunt.org/hackathons/event/stellar-hacks-full-orbit
https://www.risein.com/programs/stellar-hacks-full-orbit

Konsekuensi rubrik: 55 dari 100 poin adalah Working product plus
Market fit. Bukti jalan dan audiens spesifik mengalahkan kedalaman
teknis murni. Ini format Devpost korporat dalam bahasa lain, bukan
format Raptors. Presentasi tidak punya poin sendiri, tetapi README
dan demo adalah satu satunya jalan juri melihat 55 poin itu.

## Pemenang sebelumnya yang relevan

### Stellar Hacks Agents, Mar sampai Apr 2026, edisi terdekat

591 hacker, 288 submission, terbesar dalam sejarah Stellar saat itu.
Fokus agen dan micropayment x402/MPP. Lima pemenang: Cards402,
CleverCon, RenderGate, x402 MCP Stellar Template, TollPay.

Pola yang terlihat dari kelimanya:

- TollPay: middleware dan SDK monetisasi MCP tool, pembayaran USDC
  per call di Stellar mainnet, dengan proof. Menang sebagai
  infrastruktur yang bisa langsung dipakai developer lain.
- x402 MCP Stellar Template: template Node, Python, Go untuk paid
  MCP server, wallet provisioning, spending limit, mainnet, proof.
  Menang karena juri dan peserta lain bisa mencuri dan memakainya.
- RenderGate: layanan browser pay per render untuk agen, endpoint
  live, pembayaran x402 testnet, proof. Satu pekerjaan, endpoint
  yang bisa dipanggil juri.
- CleverCon: marketplace layanan testnet, orkestrator memecah tugas,
  menyewa agen spesialis, membayar lewat x402 atau MPP, proof.
  Paling dekat dengan SettleProof: agen menyewa agen dan membayar.
  Bedanya, CleverCon membayar untuk kerja, SettleProof membayar
  hanya untuk kerja yang terbukti benar. Itu twist kita.
- Cards402: SDK, CLI, MCP server menerbitkan kartu Visa virtual ke
  agen setelah pembayaran USDC atau XLM. Artefak dunia nyata yang
  langsung terbaca.

Benang merah: mainnet atau endpoint live mengalahkan testnet diam,
SDK atau template yang bisa dipakai ulang mengalahkan aplikasi
tertutup, dan setiap pemenang punya proof yang bisa diklik. Kata
proof berulang di daftar kurasi karena itu yang membedakan.

Sumber:
https://github.com/trionlabs/awesome-stellar-ai/blob/HEAD/README.md
https://lumenloop.com/knowledge/sdf-first-agentic-payments-hackathon-drew-591-hackers-288-AaIu3CkRehKNzHlOIgHBGw
https://legacydocs.stellar.org/meetings/page/3

Retrospektif SDF menambah dua pelajaran. Satu, distribusi adalah
segalanya untuk infrastruktur: empat atau lima proyek mirip berebut
use case yang sama dalam satu hackathon, yang menang yang paling
bisa dipakai dan ditemukan. Dua, proyek yang disorot adalah yang
menyelesaikan masalah konkret dan nyata, misalnya MPP Router yang
membuat 400 endpoint jaringan lain bisa dijangkau dari Stellar dan
sudah mainnet, bukan yang paling ambisius di slide.

### Stellar Build Better, DoraHacks, Nov 2025

220 developer terdaftar, 84 proyek disetujui. Juara 1 PayZoll
Stellar, 12.000 USDC: payroll global AI plus blockchain, aman,
otomatis, transparan. Juara 2 StellarFinance: koneksi pengguna ke
penasihat keuangan. Juara 3 Soroban to MCP Server plus Policy
Signers Playground: mengubah kontrak Soroban menjadi MCP server
untuk interaksi bahasa natural dan eksekusi agen AI.

Pola: juara 1 adalah pekerjaan keuangan nyata dengan audiens jelas
(payroll), bukan primitif. Juara 3 adalah tooling agen yang membuat
kontrak bisa dipakai agen. SettleProof duduk di antara keduanya:
pekerjaan keuangan nyata (rekonsiliasi invoice) plus primitif agen
(escrow berbukti). Kita harus menjual sisi PayZoll dulu, primitif
kedua, karena Market fit 25 poin.

Sumber:
https://hidorahacks.medium.com/stellar-build-better-hackathon-winners-and-highlights-85a83f0f1002

### Sorobanathon Road to Mainnet, 2023, dan Hack-a-Soroban

Juara: Cowchain Farm (game idle Soroban), Divify (aplikasi iOS
expense sharing dengan kontrak Soroban), Kwickbit dan Paltalabs
(bridge kripto dan compliance), Soro-Shark (tokenisasi ekuitas,
best beginner). Pola lama yang masih berlaku: produk yang bisa
dilihat dan disentuh (aplikasi iOS, game) mengalahkan kontrak
telanjang. Kontrak saja tidak pernah menang di Stellar.

Sumber:
https://stellar.org/blog/developers/sorobanathon-road-to-mainnet-a-retrospective
https://stellar.org/blog/developers/what-happened-at-hack-a-soroban

### Kompetitor di event yang sama, bukti lapangan sekarang

StellarPay Guard, repo publik peserta Full Orbit yang sama, sudah
jauh di depan kita pada 22 Dec: kontrak invoice non-custodial
ter-deploy testnet, 16 unit test, frontend statis tanpa build step
dengan lookup invoice read-only tanpa wallet, link shareable,
preflight is_payable, connect Freighter, docs evidence berversi
dengan hash tx nyata termasuk pembayaran kedua yang ditolak
AlreadyPaid sebagai bukti guard bekerja, judge guide demo 2 menit,
SECURITY.md, known limits jujur. Repo dibuat 14 Dec, hari pembukaan.

Ini patokan lapangan sebenarnya, bukan pemenang tahun lalu. Kita
mulai 22 Dec, delapan hari setelah pembukaan 14 Dec, dengan satu
commit. Kompetitor sekelas sudah punya frontend, evidence docs, dan
judge guide. Untuk masuk top 10 dari sekitar 137 proyek, kita harus
melampaui standar itu pada sumbu yang mereka tidak punya: angka
pembanding berbukti dan loop agen yang selesai.

Sumber: https://github.com/dwtattoohub/stellarpay-guard

Juga terlihat di lapangan: proyek ZK Real-World (Crisp, Obscura,
Zebra) dengan pitch deck, verifier on-chain, angka CPU budget,
demo live. Mereka menyerang Innovation 25 dengan kedalaman
kriptografi. Kita tidak akan menang di sumbu itu dan tidak perlu.
Sumbu kita Working product plus Market fit plus bukti angka.

### Pola pemenang lintas format, dari studi internal 15 Dec

Yang berlaku langsung di sini: satu pekerjaan selesai menjadi
artefak terkirim (pembayaran settled atau refund nyata, bukan
laporan), kuantitas yang dinilai bisa dihitung dengan denominator
(0/20 lawan 20/20), bukti terkuat adalah tes orang lain atau chain
itu sendiri (read-back dari Horizon dan explorer), satu perintah
juri tanpa kunci, batas jujur disebut awal, write-up membuka rasa
sakit dan audiens bukan arsitektur, kedalaman harus terlihat di
permukaan pertama. Kekalahan Agentware T-196, LeaveCover demo 2,5/5
dan bonus belum live, dan Make.fun $0 berulang mengajarkan hal yang
sama: komponen berbobot yang belum ditekan dan demo yang tidak
terlihat bekerja adalah cara kalah paling mahal.

## Audit SettleProof sekarang lawan rubrik dan pola pemenang

Skor estimasi audit 22 Dec malam, skala poin rubrik, bukan hasil
juri. Keadaan hari pertama, jadi skor rendah itu jujur, bukan vonis.

- Working product, 30 poin: estimasi 12. Kontrak nyata ter-deploy,
  6/6 unit test, job pertama terkunci dan terbaca Open dari chain.
  Tetapi loop belum pernah selesai: belum ada submit_result, accept
  yang membayar, reject yang refund, atau refund_expired yang nyata
  di testnet. Agen dan verifier CLI belum ada. README menjanjikan
  agen menemukan job dan verifier menghitung ulang, yang hari ini
  belum jalan. Rubrik berkata yang tidak bisa dikonfirmasi juri
  dihitung tidak dikerjakan. Kompetitor sekelas sudah menunjukkan
  create, pay, cancel, dan penolakan double-pay dengan hash.
- Innovation, 25 poin: estimasi 16. Twist nyata: escrow agen yang
  membayar hanya atas bukti deterministik, worker tidak bisa jadi
  verifier sendiri, model tidak menamai penerima atau jumlah. Itu
  beda dari CleverCon yang membayar kerja dan dari escrow invoice
  biasa. Tetapi belum ada yang membuktikan twist itu jalan, dan
  primitif escrow sendiri bukan baru. Tanpa angka 0/20, inovasi
  masih klaim.
- Market fit, 25 poin: estimasi 11. Audiens disebut (bisnis kecil,
  freelancer, rekonsiliasi invoice) tetapi belum ada cerita
  pengguna, biaya masalah, atau alasan mereka percaya agen dengan
  uangnya. Belum ada permukaan yang bisa disentuh pengguna non
  developer. PayZoll menang dengan payroll yang langsung terbaca.
  Kita belum menjual pekerjaan, kita menjual mekanisme.
- Code quality, 20 poin: estimasi 13. Kontrak 350 baris, typed
  error, event, TTL extension, require_auth di semua jalur mutasi,
  worker bukan verifier ditegakkan. Tetapi 6 test lawan 16 test
  kompetitor, belum ada test hostile (hash salah, deadline lewat,
  double submit, accept dua kali, refund sebelum waktunya), belum
  ada CI, belum ada SECURITY.md atau judge guide, README belum
  punya perintah run yang menyelesaikan loop.
- Total estimasi sekarang: sekitar 52 dari 100. Top 10 di lapangan
  137 proyek dengan kompetitor sekelas StellarPay Guard dan proyek
  ZK berpitch deck kemungkinan butuh 75 ke atas. Jarak itu bisa
  ditutup dalam enam hari hanya bila loop selesai dan angka bukti
  lahir. Tanpa keduanya, kita di band tengah, pola Nightwatch.

### Tiga cacat terbesar

1. Loop belum pernah selesai di chain. Ini cacat Working product 30
   poin dan analog persis kill switch Nightwatch yang belum ditekan
   dan bonus MCP LeaveCover yang belum live. Job Open adalah
   separuh pekerjaan. Belum ada pembayaran settled, belum ada refund
   nyata, belum ada penolakan kerja buruk yang terbaca balik.
2. Belum ada angka pembanding dan belum ada agen. Headline 0/20
   lawan baseline 20/20 masih target di README, bukan hasil. Agen
   pekerja dan verifier CLI belum ada, jadi klaim agen dibayar atas
   bukti belum punya pelaku. Tanpa denominator, Innovation dan
   Working product sama sama klaim.
3. Tidak ada permukaan juri dan cerita pasar. Tidak ada frontend,
   judge guide, evidence docs, atau video. Juri harus membaca Rust
   untuk melihat nilai. Kompetitor memberi lookup tanpa wallet dan
   demo 2 menit. Market fit 25 poin tidak bisa dimenangkan dari
   README mekanisme.

### Klaim yang belum terbukti, jangan dijual sebelum bukti ada

- Agen menemukan dan mengerjakan job: belum ada agen.
- Verifier menghitung ulang dan membayar: belum ada verifier CLI,
  belum ada accept nyata.
- Kerja buruk terbayar 0/20: belum dijalankan.
- Satu perintah judge keyless: belum ada.
- Mainnet USDC: README sudah jujur belum teruji, pertahankan.
- Keamanan escrow: belum ada test hostile dan belum ada review
  eksternal, jangan klaim aman, klaim aturan yang ditegakkan dan
  test yang membuktikannya.

Yang sudah terbukti dan boleh diklaim: kontrak ter-deploy testnet
dengan contract ID dan hash, 6/6 unit test, job pertama 10 XLM
terkunci terbaca Open, worker bukan verifier ditegakkan di kode,
typed error dan event ada, TTL di-extend, testnet saja dan gratis.

## Rencana melampaui pemenang, 23 sampai 28 Dec

Prinsip urutan dari skill: artefak dulu, kedalaman, bukti, guardrail
seperlunya, presentasi yang membuat kedalaman terlihat. Setiap hari
berakhir dengan bukti yang bisa diklik, bukan rencana.

### 23 Dec, loop selesai di chain

- Agen pekerja CLI dan verifier CLI, deterministik, tanpa kunci API.
  Input dua file CSV invoice dan pembayaran, output laporan
  rekonsiliasi kanonis, hash SHA-256 dari laporan yang sama persis
  di kedua sisi. Kanonikalisasi adalah inti teknisnya: urutan baris,
  format angka, dan encoding harus identik atau hash tidak akan
  pernah cocok. Tulis spesifikasi kanonis di README.
- Tiga transaksi nyata di testnet, dibaca balik dari Horizon dan
  explorer: satu job jujur dibayar (create, submit, accept, saldo
  worker naik), satu job curang ditolak dan client refund (hash
  tidak cocok), satu job deadline lewat di-refund siapa pun.
- Evidence docs versi pertama: contract ID, semua hash, saldo
  sebelum dan sesudah, status job terbaca balik. Format meniru
  standar kompetitor lalu melampauinya dengan saldo delta.
- Kriteria hari lolos: tiga loop selesai dengan hash SUCCESS dan
  read-back. Gagal berarti pivot gate 24 Dec hampir pasti gagal.

### 24 Dec, angka bukti dan gerbang pivot 20:00 WIB

- Judge suite 40 job: 20 jujur, 20 hostile (total dimanipulasi,
  invoice duplikat disembunyikan, pembayaran fiktif, baris hilang,
  pembulatan licik, urutan diacak, encoding kotor). Setiap hostile
  job harus terbayar 0. Baseline naif pay-on-submit dijalankan pada
  suite yang sama dan harus membayar 20/20 kerja buruk. Angka dari
  run nyata, disimpan mentah termasuk kegagalan pertama.
- Satu perintah judge keyless, offline untuk bagian deterministik,
  selesai dalam menit, mencetak headline dan denominator. Bagian
  on-chain dipisah sebagai perintah kedua yang membaca testnet,
  supaya juri tanpa jaringan tetap bisa memverifikasi logika.
- Test hostile kontrak ditambah: hash salah, double submit, accept
  dua kali, refund sebelum deadline, worker jadi verifier, jumlah
  nol, deadline lampau. Target minimal 14 test, mendekati 16
  kompetitor, semua hijau dari clone segar.
- Gerbang pivot 24 Dec 20:00 WIB, kriteria terukur. Lanjut penuh
  bila semua ini benar: tiga loop testnet selesai dengan hash,
  judge suite menghasilkan 0/20 kerja buruk terbayar lawan baseline
  20/20 dari run yang bisa diulang, satu perintah judge jalan dari
  clone segar, test kontrak minimal 14 hijau. Pivot atau turunkan
  scope bila salah satu gagal: bila loop chain gagal, pivot ke
  bukti lokal plus satu loop; bila angka tidak 0/20, perbaiki
  kanonikalisasi sebelum fitur apa pun; bila dua atau lebih gagal,
  berhenti mengejar top 10 dan selesaikan submission jujur skala
  kecil, jangan bakar hari untuk band tengah.

### 25 Dec, permukaan juri

- Frontend statis tanpa build step, pola kompetitor: lookup job
  read-only tanpa wallet lewat RPC simulation, kartu status, jumlah,
  deadline, hash, link explorer, shareable link per job. Tombol
  salin perintah CLI untuk create, submit, accept. Ini yang membuat
  Market fit dan Working product terlihat dalam 30 detik.
- Judge guide demo 2 menit: buka job curang yang ditolak, buka job
  jujur yang dibayar, jalankan satu perintah judge, lihat 0/20.
- README ditulis ulang membuka rasa sakit: bisnis kecil membayar
  agen untuk rekonsiliasi dan tidak punya cara tahu hasilnya benar
  sebelum uang bergerak. Angka headline di paragraf pertama dengan
  denominator. Tabel rubrik ke bukti. Batas jujur disebut awal.

### 26 Dec, kedalaman pasar dan keamanan

- Cerita pasar spesifik tanpa angka karangan: freelancer dan bisnis
  kecil yang rekonsiliasinya dari spreadsheet, agen yang makin
  sering disewa per tugas, escrow yang membuat pembayaran menunggu
  bukti. Satu paragraf siapa berubah dan angka apa bergerak.
- SECURITY.md: model ancaman, siapa percaya siapa, apa yang
  verifier tidak bisa buktikan (input sampah yang konsisten tetap
  lolos, itu batas jujur), tidak ada admin key, tidak ada upgrade
  path bila benar, token trust note.
- Serangan diri: fixture hostile baru yang tidak dipakai tuning,
  blind run diterbitkan apa adanya. Perbaiki hanya cacat
  terverifikasi, dengan regression test.

### 27 Dec, teks final dan video

- Draft BUIDL lengkap: nama SettleProof, deskripsi singkat maksimal
  200 karakter yang menyatakan pekerjaan dan bukti, kategori Infra
  atau AI dan DeFi sesuai pilihan form, deskripsi Markdown membuka
  rasa sakit lalu angka lalu cara kerja lalu bukti link, vision
  maksimal 500 karakter, GitHub, website frontend bila terdeploy,
  social link X @Alfathuss.
- Video demo 2 sampai 3 menit, satu run kontinu: job dibuat, agen
  bekerja, verifier menolak kerja curang dan refund terlihat, job
  jujur dibayar, satu perintah judge mencetak 0/20. Bukan slide.
  Verifikasi publik signed out sebelum submit. Video opsional di
  rubrik, tetapi 55 poin Working plus Market fit terlihat di video
  lebih cepat daripada di teks.
- Persetujuan teks final user 27 Dec sesuai rencana. Tidak submit
  sebelum user menyetujui teksnya.

### 28 Dec, gerbang submit

- Clone segar, ikuti README persis, jalankan satu perintah judge dan
  test kontrak. Semua angka di README dan form direproduksi dari run
  segar. Link contract, explorer, frontend, video dibuka satu satu.
- Audit klaim: setiap kalimat form cocok bukti. Tidak ada klaim
  mainnet, agen otonom penuh, atau keamanan mutlak.
- Submit satu kali bersih dengan buffer, jauh sebelum deadline
  30 Dec 03:00 WIB. Tangkap konfirmasi persis dan laporkan field
  yang terkirim.

### Yang sengaja tidak dikerjakan

- Tidak ada mainnet, tidak ada USDC nyata, tidak ada kartu. Testnet
  cukup untuk rubrik dan jujur disebut.
- Tidak ada ZK, tidak ada fitur kedua, tidak ada marketplace agen.
  CleverCon sudah menang di marketplace. Kita menang, bila menang,
  di pembayaran yang menunggu bukti.
- Tidak ada tuning suite untuk angka cantik. Hostile set yang gagal
  diterbitkan dan diperbaiki, bukan diganti diam diam.
- Tidak ada klaim pengguna, testimoni, atau penghematan yang tidak
  ada.

## Verdict

Layak lanjut, dengan syarat gerbang pivot 24 Dec benar benar
ditegakkan. Konsep punya twist yang pemenang Agents belum punya,
pekerjaan keuangan yang PayZoll buktikan dinilai, dan angka
pembanding yang bisa lahir dalam dua hari. Tetapi posisi hari ini
sekitar 52 dari 100, delapan hari terlambat dari pembukaan, dan
kompetitor sekelas sudah punya frontend, evidence, dan judge guide.
Top 10 hanya realistis bila 23 Dec loop selesai di chain dan 24 Dec
angka 0/20 lawan 20/20 lahir dari run yang bisa diulang juri. Bila
gerbang pivot gagal, verdict berubah jadi pivot atau submission
skala kecil yang jujur, bukan lanjut berharap.

Patokan melampaui yang ditulis sebelum build lanjutan: melampaui
StellarPay Guard pada bukti angka dan loop agen selesai, melampaui
CleverCon pada pembayaran yang menunggu bukti bukan sekadar kerja,
dan menyamai TollPay dan template x402 pada permukaan yang bisa
dipakai ulang lewat satu perintah judge dan frontend tanpa wallet.
