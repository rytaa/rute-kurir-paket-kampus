# Simulasi Pencarian Jalur Cerdas — Rute Kurir Paket Kampus

Aplikasi web interaktif untuk memvisualisasikan dan membandingkan algoritma pencarian jalur (*Intelligent Search*) pada studi kasus pengantaran paket kurir di lingkungan kampus dengan kondisi jalan dinamis.

## Fitur Utama

- **Peta Kampus Grid 16 × 24**: Menampilkan tata letak 9 titik lokasi utama kampus (*Gerbang Utama, Rektorat, Perpustakaan, Gedung A, Lab Komputer, Kantin, Gedung B, Masjid,* dan *Gedung C*) serta area gedung.
- **Pengaturan Kondisi Jalan Dinamis**: Pengguna dapat mengubah kondisi petak jalan menjadi **Jalan Lancar (biaya 1)**, **Jalan Ramai (biaya 5)**, atau **Jalan Ditutup** langsung dengan klik atau geser kursor/sentuhan pada kanvas.
- **Empat Algoritma Pencarian**:
  1. **Breadth-First Search (BFS)** — penjelajahan melebar berbasis antrian FIFO (*uninformed search*).
  2. **Dijkstra** — pencarian biaya kumulatif minimum dengan prioritas $P(n) = g(n)$.
  3. **Greedy Best-First Search** — pencarian berbasis estimasi jarak menuju tujuan dengan prioritas $P(n) = h(n)$.
  4. **A\* (A-Star)** — pencarian jalur optimal dengan fungsi evaluasi gabungan $f(n) = g(n) + h(n)$.
- **Mode Gerak & Heuristik**: Mendukung **4 arah (Heuristik Manhattan)** dan **8 arah diagonal (Heuristik Octile)** dengan perlindungan agar tidak memotong sudut gedung.
- **Kontrol & Evaluasi Langkah**: Dilengkapi tombol *Mulai, Jeda, Ulangi, Reset Peta Awal*, pengatur kecepatan animasi, metrik hasil pencarian (*petak diperiksa, jumlah langkah, total biaya, heuristik*), serta penjelasan proses per langkah.
- **Tata Letak Responsif**: Menyesuaikan tampilan otomatis pada layar desktop (3 kolom), tablet (2 kolom), dan perangkat mobile (1 kolom).

## Struktur Berkas

```text
├── index.html      # Struktur antarmuka utama halaman simulasi
├── style.css       # Gaya tampilan responsif dan komponen kartu UI
├── pathfinding.js  # Logika peta grid, MinHeap, heuristik, dan algoritma pencarian
├── app.js          # Kontrol interaksi pengguna, rendering Canvas, dan animasi
└── README.md       # Dokumentasi proyek
