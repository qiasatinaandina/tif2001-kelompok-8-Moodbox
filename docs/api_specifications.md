# Spesifikasi API Moodbox v1.0.0

Kontrak REST API backend **Moodbox Self Photo Studio Management System**. Isi dokumen ini diverifikasi terhadap kode di cabang `main` dan database produksi. Nilai pada contoh hanyalah ilustrasi.

## 1. Informasi Umum

| Item | Nilai |
|---|---|
| Base URL produksi | `[ISI URL backend produksi]/api/v1` |
| Base URL lokal | `http://localhost:5000/api/v1` |
| Format data | JSON (`Content-Type: application/json`), kecuali unggah gambar (`multipart/form-data`) |
| Autentikasi | `Authorization: Bearer <token JWT>` dari `POST /auth/login` |
| Peran | `customer` dan `admin` (kolom `users.role`, dibawa di dalam token) |
| Zona waktu | WIB (UTC+7) untuk tanggal dan jam slot; waktu tersimpan dan dikirim dalam UTC (ISO 8601) |
| Batas ukuran | Body JSON 100 KB; unggah gambar 2 MB (`image/jpeg`, `image/png`, `image/webp`) |
| CORS | Hanya origin yang terdaftar di `CORS_ORIGIN`; permintaan tanpa header `Origin` (curl, health check) tetap dilayani |
| Header keamanan | Dipasang Helmet pada semua respons; `X-Powered-By` dihapus |
| Cold start | Server gratis (Render) dapat membutuhkan 30 sampai 50 detik pada request pertama setelah idle |

## 2. Format Respons dan Kode Status

Respons sukses:

```json
{ "success": true, "data": {} }
```

Respons daftar menambahkan `meta`:

```json
{
  "success": true,
  "data": [],
  "meta": { "totalRows": 23, "totalPages": 3, "currentPage": 2, "limit": 10 }
}
```

Respons galat:

```json
{ "success": false, "message": "Penjelasan singkat galat" }
```

| Kode | Arti |
|---|---|
| 200 | Berhasil |
| 201 | Data berhasil dibuat |
| 400 | Input tidak valid (format, batas nilai, referensi tidak ditemukan) |
| 401 | Token tidak ada, tidak valid, kedaluwarsa, atau dicabut |
| 403 | Peran tidak berhak (`Akses khusus admin`) |
| 404 | Data tidak ditemukan |
| 409 | Konflik (slot sudah dipesan, data duplikat, perubahan status tidak diizinkan, paket masih dipakai) |
| 413 | Ukuran file atau body melebihi batas |
| 415 | Tipe file tidak diizinkan |
| 500 / 503 | Kesalahan server atau database; pesan selalu generik (`Terjadi kesalahan server`) |

Galat 401 dikembalikan oleh middleware `verifyToken` (modul autentikasi Sprint 1):

```json
[SALIN respons 401 asli dari hasil Tahap 5]
```

## 3. Ringkasan Endpoint

| No | Method | URL | Akses |
|---|---|---|---|
| 1 | GET | `/health` | Publik |
| 2 | GET | `/health/db` | Publik |
| 3 | POST | `/auth/register` | Publik |
| 4 | POST | `/auth/login` | Publik |
| 5 | GET | `/packages` | Publik |
| 6 | GET | `/packages/:id` | Publik |
| 7 | POST | `/packages` | Admin |
| 8 | PUT | `/packages/:id` | Admin |
| 9 | DELETE | `/packages/:id` | Admin |
| 10 | GET | `/rooms` | Publik |
| 11 | GET | `/rooms/:id/slots` | Publik |
| 12 | POST | `/bookings` | Login |
| 13 | GET | `/bookings/me` | Login |
| 14 | GET | `/bookings/track/:code` | Publik |
| 15 | GET | `/bookings` | Admin |
| 16 | PATCH | `/bookings/:id/status` | Admin |
| 17 | GET | `/admin/stats` | Admin |
| 18 | GET | `/admin/db-status` | Admin |
| 19 | GET | `/admin/sentry-test` | Admin |

[ISI endpoint auth lain jika ada di authRoutes.js (misalnya logout atau profil), lalu tambahkan barisnya di tabel ini dan bagian detailnya di bawah]

## 4. Detail Endpoint

### 1. Cek Status Server

- **Endpoint:** `GET /api/v1/health`
- **Akses:** Publik
- **Response Sukses (`200 OK`):**

```json
{ "status": "ok" }
```

### 2. Cek Status Database

- **Endpoint:** `GET /api/v1/health/db`
- **Akses:** Publik
- **Catatan:** Dipakai pipeline CD untuk memastikan versi yang berjalan sama dengan commit yang di-merge. `version` berisi 7 karakter awal commit (`local` saat dijalankan di komputer sendiri).
- **Response Sukses (`200 OK`):**

```json
{ "status": "ok", "db": "ok", "latency_ms": 42, "version": "a1b2c3d" }
```

- **Response Galat (`503 Service Unavailable`):**

```json
{ "status": "error", "db": "down", "version": "a1b2c3d" }
```

### 3. Registrasi Pengguna

- **Endpoint:** `POST /api/v1/auth/register`
- **Akses:** Publik
- **Request Body:**

```json
[SALIN body asli]
```

- **Response Sukses:**

```json
[SALIN respons asli]
```

- **Response Galat:**

```json
[SALIN respons asli untuk email duplikat dan input tidak valid]
```

- **Catatan keamanan:** [ISI hasil uji: akun baru selalu berperan customer dan field role dari klien diabaikan]

### 4. Login

- **Endpoint:** `POST /api/v1/auth/login`
- **Akses:** Publik
- **Request Body:**

```json
{ "email": "nadia@email.com", "password": "PasswordKuat123" }
```

- **Response Sukses (`200 OK`):**

```json
[SALIN respons asli, token ditulis <jwt>]
```

- **Response Galat (`401 Unauthorized`):**

```json
[SALIN respons asli untuk kata sandi salah]
```

### 5. Daftar Paket

- **Endpoint:** `GET /api/v1/packages`
- **Akses:** Publik
- **Query:**

| Parameter | Keterangan |
|---|---|
| `search` | Opsional. Mencari pada nama dan deskripsi, tidak peka huruf besar-kecil |
| `category` | Opsional. Id kategori (bilangan bulat) |
| `page` | Opsional. Default 1 |
| `limit` | Opsional. Default 10, maksimal 50 |

- **Response Sukses (`200 OK`):**

```json
{
  "success": true,
  "data": [
    {
      "id": 2,
      "category_id": 2,
      "name": "The Duo Mood",
      "description": "Untuk 2 orang sahabat atau pasangan",
      "price": 150000,
      "duration_min": 25,
      "max_pax": 2,
      "image_url": "https://xxxx.supabase.co/storage/v1/object/public/package-images/packages/1732-abc.jpg",
      "image_path": "packages/1732-abc.jpg",
      "is_active": true,
      "created_at": "2026-12-02T05:10:00.000Z",
      "updated_at": "2026-12-02T05:10:00.000Z",
      "category_name": "Duo / Bestie"
    }
  ],
  "meta": { "totalRows": 3, "totalPages": 3, "currentPage": 1, "limit": 1 }
}
```

### 6. Detail Paket

- **Endpoint:** `GET /api/v1/packages/:id`
- **Akses:** Publik
- **Response Sukses (`200 OK`):** satu objek paket (bentuk sama dengan satu elemen `data` pada endpoint 5).
- **Response Galat:**

```json
{ "success": false, "message": "id tidak valid" }
```

`400` untuk id yang bukan bilangan bulat positif, `404` dengan pesan `Paket tidak ditemukan`.

### 7. Tambah Paket

- **Endpoint:** `POST /api/v1/packages`
- **Akses:** Admin
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: multipart/form-data`
- **Request Body (form-data):**

| Field | Wajib | Aturan |
|---|---|---|
| `name` | Ya | Minimal 3 karakter |
| `price` | Ya | Bilangan bulat, 0 atau lebih |
| `duration_min` | Ya | Bilangan bulat, 1 atau lebih |
| `max_pax` | Ya | Bilangan bulat, 1 atau lebih |
| `description` | Tidak | Teks |
| `category_id` | Tidak | Id kategori yang ada |
| `is_active` | Tidak | `true` atau `false` |
| `image` | Tidak | File JPEG, PNG, atau WEBP, maksimal 2 MB |

- **Response Sukses (`201 Created`):** `{ "success": true, "data": { ...objek paket... } }`
- **Response Galat:**

```json
{ "success": false, "message": "name wajib diisi; price wajib diisi" }
```

`400` validasi atau `category_id` tidak ditemukan (`Data referensi tidak ditemukan (cek id yang dikirim)`), `401`, `403`, `413` (`Ukuran file melebihi batas 2 MB`), `415` (`Tipe file ditolak. Hanya JPEG, PNG, atau WEBP.`).

### 8. Ubah Paket

- **Endpoint:** `PUT /api/v1/packages/:id`
- **Akses:** Admin
- **Request Body (form-data):** field sama dengan endpoint 7, semuanya opsional. Mengunggah `image` baru menggantikan gambar lama (file lama dihapus dari penyimpanan).
- **Response Sukses (`200 OK`):** `{ "success": true, "data": { ...objek paket... } }`
- **Response Galat:** `400`, `401`, `403`, `404` (`Paket tidak ditemukan`), `413`, `415`.

### 9. Hapus Paket

- **Endpoint:** `DELETE /api/v1/packages/:id`
- **Akses:** Admin
- **Response Sukses (`200 OK`):**

```json
{ "success": true, "message": "Paket berhasil dihapus" }
```

- **Response Galat (`409 Conflict`)** jika paket sudah dipakai booking:

```json
{
  "success": false,
  "message": "Paket masih dipakai oleh booking. Nonaktifkan paket (is_active = false) sebagai gantinya."
}
```

`404` jika tidak ditemukan, `401`, `403`.

### 10. Daftar Ruangan

- **Endpoint:** `GET /api/v1/rooms`
- **Akses:** Publik
- **Response Sukses (`200 OK`):**

```json
{
  "success": true,
  "data": [
    { "id": 1, "name": "Room A: Warm Amber", "description": "Pencahayaan hangat terracotta dan kayu natural", "max_pax": 4 },
    { "id": 2, "name": "Room B: Cloud White", "description": "Latar putih high-key modern, cocok untuk grup", "max_pax": 8 }
  ]
}
```

### 11. Slot Jam Ruangan

- **Endpoint:** `GET /api/v1/rooms/:id/slots?date=YYYY-MM-DD`
- **Akses:** Publik
- **Aturan:** `date` dari hari ini sampai 30 hari ke depan (WIB). Slot berdurasi 30 menit (25 menit sesi + 5 menit sanitasi), pukul 10:00 sampai 20:30. Status slot: `available`, `booked`, atau `past`.
- **Response Sukses (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "room": { "id": 1, "name": "Room A: Warm Amber", "max_pax": 4 },
    "date": "2026-12-28",
    "slots": [
      { "time": "10:00", "end": "10:30", "status": "available" },
      { "time": "10:30", "end": "11:00", "status": "booked" },
      { "time": "11:00", "end": "11:30", "status": "available" }
    ]
  }
}
```

- **Response Galat:** `400` (`date wajib YYYY-MM-DD (hari ini s.d. 30 hari ke depan)` atau `id ruangan tidak valid`), `404` (`Ruangan tidak ditemukan`).

### 12. Buat Booking

- **Endpoint:** `POST /api/v1/bookings`
- **Akses:** Login (customer atau admin)
- **Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`
- **Request Body:**

```json
{
  "package_id": 2,
  "room_id": 1,
  "date": "2026-12-28",
  "time": "13:30",
  "customer_name": "Nadia Safitri",
  "customer_phone": "+6281234567890",
  "customer_email": "nadia@email.com",
  "notes": "Properti kacamata Y2K"
}
```

| Field | Wajib | Aturan |
|---|---|---|
| `package_id`, `room_id` | Ya | Bilangan bulat positif dan harus ada serta aktif |
| `date` | Ya | `YYYY-MM-DD`, hari ini sampai 30 hari ke depan |
| `time` | Ya | Salah satu jam slot (`10:00`, `10:30`, sampai `20:30`) |
| `customer_name` | Ya | 3 sampai 150 karakter; tanda `<` dan `>` dibuang |
| `customer_phone` | Ya | 9 sampai 15 digit, boleh diawali `+` |
| `customer_email` | Tidak | Format email, maksimal 150 karakter |
| `notes` | Tidak | Maksimal 500 karakter |
| `source` | Tidak | Hanya `walkin`, dan hanya diterima dari admin |

- **Aturan bisnis:** kode booking berformat `MDBX-YYYYMMDD-nnnn`; `total` diambil dari harga paket. Booking `pending` dilepas otomatis setelah 15 menit. Customer tidak dapat memilih jam yang sudah lewat. Admin dapat menginput sesi hari ini yang sedang atau sudah berjalan, dan booking `walkin` langsung berstatus `paid`.
- **Response Sukses (`201 Created`):**

```json
{
  "success": true,
  "data": {
    "id": 12,
    "code": "MDBX-20261228-4821",
    "user_id": "3f6c1b7e-9a4d-4c2e-8f10-5a2b7c9d1e34",
    "package_id": 2,
    "room_id": 1,
    "customer_name": "Nadia Safitri",
    "customer_phone": "+6281234567890",
    "customer_email": "nadia@email.com",
    "notes": "Properti kacamata Y2K",
    "start_at": "2026-12-28T06:30:00.000Z",
    "end_at": "2026-12-28T07:00:00.000Z",
    "total": 150000,
    "status": "pending",
    "source": "online",
    "created_at": "2026-12-22T07:00:00.000Z",
    "updated_at": "2026-12-22T07:00:00.000Z"
  }
}
```

- **Response Galat:**

```json
{ "success": false, "message": "Slot sudah dipesan, pilih jam lain" }
```

`400` (validasi atau `Jam sesi sudah lewat`), `401`, `404` (`Paket tidak ditemukan` atau `Ruangan tidak ditemukan`), `409` (slot bentrok).

### 13. Riwayat Booking Saya

- **Endpoint:** `GET /api/v1/bookings/me`
- **Akses:** Login
- **Response Sukses (`200 OK`):** `{ "success": true, "data": [ ... ] }` berisi maksimal 50 booking milik pengguna, terbaru lebih dulu. Setiap elemen berbentuk seperti endpoint 12 ditambah `package_name` dan `room_name`.

### 14. Lacak Booking dengan Kode

- **Endpoint:** `GET /api/v1/bookings/track/:code`
- **Akses:** Publik (tanpa data pribadi pemesan)
- **Response Sukses (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "code": "MDBX-20261228-4821",
    "status": "paid",
    "start_at": "2026-12-28T06:30:00.000Z",
    "end_at": "2026-12-28T07:00:00.000Z",
    "package_name": "The Duo Mood",
    "room_name": "Room A: Warm Amber"
  }
}
```

- **Response Galat:** `400` (`Format kode booking tidak valid`), `404` (`Booking tidak ditemukan`).

### 15. Daftar Booking (Admin)

- **Endpoint:** `GET /api/v1/bookings`
- **Akses:** Admin
- **Query:**

| Parameter | Keterangan |
|---|---|
| `search` | Opsional. Mencari pada kode booking dan nama pemesan |
| `status` | Opsional. `pending`, `paid`, `completed`, atau `cancelled` |
| `date` | Opsional. `YYYY-MM-DD`, berdasarkan waktu mulai sesi (WIB) |
| `page`, `limit` | Opsional. Default 1 dan 10, maksimal 50 |

- **Response Sukses (`200 OK`):** `{ "success": true, "data": [ ... ], "meta": { ... } }`. Elemen `data` sama dengan endpoint 13.
- **Response Galat:** `401`, `403`.

### 16. Ubah Status Booking

- **Endpoint:** `PATCH /api/v1/bookings/:id/status`
- **Akses:** Admin
- **Request Body:**

```json
{ "status": "paid" }
```

| Status sekarang | Boleh diubah ke |
|---|---|
| `pending` | `paid`, `cancelled` |
| `paid` | `completed`, `cancelled` |
| `completed`, `cancelled` | Tidak dapat diubah |

- **Response Sukses (`200 OK`):** `{ "success": true, "data": { ...objek booking... } }`
- **Response Galat:**

```json
{ "success": false, "message": "Status completed tidak bisa diubah ke paid" }
```

`400` (id atau status tidak valid), `401`, `403`, `404` (`Booking tidak ditemukan`), `409` (perubahan status tidak diizinkan).

### 17. Statistik Dasbor

- **Endpoint:** `GET /api/v1/admin/stats`
- **Akses:** Admin
- **Catatan:** Semua angka dihitung langsung dari database (COUNT, SUM, GROUP BY). Pendapatan hanya menghitung booking `paid` dan `completed`. Okupansi = booking aktif hari ini dibagi (jumlah ruangan aktif dikali 22 slot).
- **Response Sukses (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "today": {
      "date": "2026-12-28",
      "revenue": 450000,
      "orders": { "total": 5, "pending": 1, "paid": 2, "completed": 1, "cancelled": 1, "walkin": 1 },
      "occupancy": { "occupied": 4, "total_slots": 44, "percent": 9.1 }
    },
    "overall": { "total_bookings": 18, "total_revenue": 2350000 },
    "top_packages": [
      { "id": 2, "name": "The Duo Mood", "bookings": 9, "revenue": 1350000 }
    ],
    "last_7_days": [
      { "day": "2026-12-22", "bookings": 2, "revenue": 245000 }
    ]
  }
}
```

`last_7_days` selalu berisi 7 elemen (hari tanpa booking bernilai 0). `top_packages` maksimal 5 elemen.

### 18. Status Koneksi Database

- **Endpoint:** `GET /api/v1/admin/db-status`
- **Akses:** Admin
- **Response Sukses (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "pool": { "total": 1, "idle": 1, "waiting": 0, "max": 5 },
    "database_connections": 7
  }
}
```

`database_connections` mencakup koneksi internal penyedia database, jadi dipakai sebagai pembanding naik turun, bukan angka mutlak.

### 19. Uji Pelacakan Galat (Sentry)

- **Endpoint:** `GET /api/v1/admin/sentry-test`
- **Akses:** Admin
- **Catatan:** Sengaja memicu galat server untuk membuktikan Sentry menangkap error.
- **Response (`500 Internal Server Error`):**

```json
{ "success": false, "message": "Terjadi kesalahan server" }
```