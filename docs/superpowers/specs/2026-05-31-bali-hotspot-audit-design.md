# Bali Hotspot Audit Design

## Goal

Perbesar dataset menjadi seluruh Bali, tetapi tetap tampilkan ranking utama untuk Badung dan Kota Denpasar. Tambahkan validasi lokasi agar setiap titik hotspot mentah bisa diaudit di peta dan tabel.

## Scope

- Pipeline mengambil hotspot NASA FIRMS untuk bbox seluruh Bali.
- Batas administrasi yang dipakai adalah kelurahan/desa seluruh Bali jika tersedia, dengan fallback ke batas Badung/Denpasar yang sudah ada.
- Dataset menyimpan semua hotspot mentah yang valid, termasuk titik yang tidak match ke polygon.
- Ranking utama hanya menghitung hotspot yang match ke kelurahan/desa di Badung atau Kota Denpasar.
- UI menampilkan ringkasan data Bali, ringkasan area fokus, ranking fokus, dan panel audit lokasi.

## Data Model

`dashboard-data.json` berisi:

- `summary`: periode, sumber, jumlah hotspot Bali, jumlah hotspot matched, jumlah hotspot fokus, jumlah titik audit, FRP maksimum, dan timestamp build.
- `ranking`: agregasi kelurahan/desa fokus Badung/Denpasar.
- `hotspots`: titik fokus yang match ke kelurahan/desa fokus.
- `auditHotspots`: seluruh titik valid dari Bali dengan status audit lokasi.

Setiap item `auditHotspots` memiliki `auditStatus`, `lat`, `lon`, `frp`, `confidence`, `source`, `village`, `district`, `city`, `objectId`, `center`, dan `distanceToCenterKm`.

## UI

Dashboard mempertahankan layout sidebar dan peta. UI ditambah:

- Stat untuk total hotspot Bali, hotspot fokus, dan titik audit.
- Panel Audit Lokasi berisi titik terbaru/terpenting, koordinat, status match, FRP, confidence, sumber, dan jarak centroid.
- Layer titik audit pada peta dengan warna berbeda untuk `matched_focus`, `matched_other_bali`, dan `outside_boundary`.
- Klik baris audit memfokuskan peta ke titik mentah.

## Validation

Validasi utama adalah lokasi:

- Titik tidak dibuang hanya karena tidak match polygon.
- Titik yang match menyimpan jarak ke centroid polygon sebagai petunjuk audit manual.
- Ringkasan memperlihatkan total titik yang masuk area fokus, match Bali, dan berada di luar batas.

## Testing

Tambahkan test Node berbasis `assert` untuk utilitas:

- Audit hotspot matched fokus.
- Audit hotspot matched Bali di luar fokus.
- Audit hotspot outside boundary.
- Ranking hanya menghitung area fokus.
