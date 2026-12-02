# Panduan Pengembang & Konvensi Penamaan SIMON BBMKG V

## 1. Setup & Menjalankan Aplikasi Secara Lokal

### Prasyarat
- Node.js (LTS)
- PostgreSQL (lokal atau remote)
- *(Opsional, untuk unduh PDF dari server)* Chromium/Google Chrome/Edge. Dicari otomatis di lokasi umum; jika di tempat lain, set `CHROMIUM_PATH` di `.env`. Tanpa ini, tombol "Unduh PDF" tetap jalan lewat metode screenshot lokal (file lebih besar).

### Langkah setup

```bash
npm install
```

Buat **dua file `.env`** dengan isi **sama persis** — satu di root project, satu di `simon-backend/`:

```env
DATABASE_URL="postgresql://postgres:PASSWORD@localhost:5432/simon_bmkg?schema=public"
JWT_SECRET="<random string, generate dengan perintah di bawah>"
PORT=3000
```

Generate `JWT_SECRET` yang aman:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> ⚠️ **`JWT_SECRET` wajib ada.** Server sengaja menolak nyala (`process.exit(1)`) kalau env var ini kosong — lihat `simon-backend/src/config/env.ts`. Ini fail-fast by design, bukan bug.

Buat database & jalankan migration:
```bash
npx prisma migrate deploy --schema=simon-backend/prisma/schema.prisma
```

Jalankan:
```bash
npm run dev        # development, http://localhost:3000, hot-reload via Vite
npm run build       # build production ke dist/
npm run start        # jalankan hasil build (production mode)
```

### Auto-seed akun pertama kali

Jika tabel `users` masih kosong, `server.ts` otomatis membuat 3 akun awal dengan **password acak yang di-generate saat itu juga** dan dicetak **sekali** ke log terminal — segera dicatat, tidak bisa dilihat ulang setelahnya (password disimpan dalam bentuk hash bcrypt, bukan teks polos):

| Username | Role |
| :--- | :--- |
| `admin.inskal` | `ADMIN_INSKAL` |
| `upt.jayapura` | `TEKNISI_UPT` |
| `pimpinan.balai` | `KAUPT_KABBMKG` |

> ⚠️ **Auto-seed tidak membuat akun `SUPER_ADMIN`.** Padahal kelola akun, master stasiun/alat/petugas, dan audit log hanya bisa dilakukan Super Admin. Di instalasi baru, jadikan satu akun Super Admin lewat Prisma Studio atau SQL (ubah kolom `role` pada tabel `users` menjadi `SUPER_ADMIN`); setelah itu akun lain dikelola lewat menu Kelola Akun.

### Cek koneksi database via Prisma Studio
```bash
npx prisma studio --schema=simon-backend/prisma/schema.prisma
```

---

## 2. Konvensi Penamaan Berkas Frontend

Setiap modul fitur di `src/features/` wajib menggunakan akhiran nama berkas berikut secara seragam:

| Jenis Berkas | Suffix / Naming Pattern | Contoh | Tanggung Jawab |
| :--- | :--- | :--- | :--- |
| **Page Component** | `*Page.tsx` | `DashboardPage.tsx`, `LoginPage.tsx` | Komponen halaman utama untuk fitur |
| **Modal / Dialog** | `*Modal.tsx` | `SlaOlaModal.tsx`, `CalibrationModal.tsx` | Dialog popup / form input |
| **Table Component** | `*Table.tsx` | `DashboardTable.tsx`, `AuditLogTable.tsx` | Komponen visualisasi tabel & filter |
| **Card Component** | `*Card.tsx` | `DashboardCard.tsx` | Komponen statistik / KPI card |
| **Service Adapter** | `*Service.ts` | `authService.ts`, `petugasService.ts` | Bridge panggilan ke `apiClient` |
| **Types Definition** | `*Types.ts` | `DashboardTypes.ts`, `SlaOlaTypes.ts` | Type definitions spesifik modul |

> **Catatan Backward Compatibility:** Komponen lama berakhiran `*InputModal.tsx` (mis. `SlaOlaInputModal.tsx`) tetap di-reexport dari file standar baru (`export { SlaOlaModal as SlaOlaInputModal }`) supaya tidak merusak import existing.

### Konvensi khusus modul Auth (`src/features/auth/`)

| Berkas | Tanggung Jawab |
| :--- | :--- |
| `LoginPage.tsx` | Form login & tampilan pesan error |
| `AuthContext.tsx` | State global sesi, token, RBAC permissions, `login()`/`logout()` |
| `authService.ts` | Panggilan `fetch('/api/login')` (`credentials: 'include'`); token JWT hidup di cookie `httpOnly`, **bukan** `localStorage` — `localStorage` hanya menyimpan metadata sesi non-rahasia (nama user, role, waktu kedaluwarsa) untuk keperluan tampilan UI |
| `ProtectedRoute.tsx` | Guard halaman: cek `isAuthenticated` & `isMenuAllowed` sebelum render konten |

**Penting soal `isLoading` vs `isInitializing` di `AuthContext`:** `isInitializing` HANYA `true` sekali saat aplikasi pertama kali dibuka (pengecekan sesi awal). `isLoading` dipakai berulang setiap kali `login()` dipanggil (termasuk saat submit gagal). `ProtectedRoute` **harus** memakai `isInitializing` (bukan `isLoading`) untuk memutuskan tampilkan spinner vs `<LoginPage />` — kalau tertukar, `LoginPage` akan ter-*unmount* setiap kali user submit login, menyebabkan state lokalnya (termasuk pesan error) hilang sebelum sempat terlihat.

---

## 3. Konvensi Backend (`simon-backend/src/`)

| Folder | Isi | Contoh |
| :--- | :--- | :--- |
| `routes/` | Definisi endpoint per entitas (method + path + middleware apa yang dipasang) | `deviceRoutes.ts` |
| `controllers/` | Logic bisnis tiap entitas, dipanggil dari routes | `deviceController.ts` |
| `middleware/` | Middleware lintas-entitas | `authMiddleware.ts` (`verifyToken`, `requireAdmin`, `requireSuperAdmin`, `requireSuperAdminOrTeknisi`), `rateLimiter.ts` |
| `config/` | Validasi & konstanta environment | `env.ts` (validasi `JWT_SECRET`) |
| `db/` | Koneksi database | `prisma.ts` (Prisma Client singleton) |

### Menambahkan endpoint baru

1. Tambahkan fungsi controller di `controllers/namaEntitasController.ts`.
2. Daftarkan route di `routes/namaEntitasRoutes.ts`, pasang middleware sesuai kebutuhan akses:
   - Publik (tanpa login): jarang dipakai, hanya untuk `/login` dan `/health`
   - `verifyToken` saja: user manapun yang sudah login boleh akses
   - `verifyToken, requireAdmin`: hanya `ADMIN_INSKAL` dan `SUPER_ADMIN`
   - `verifyToken, requireSuperAdmin`: hanya `SUPER_ADMIN` (kelola akun, master stasiun/alat/petugas, audit log)
   - `verifyToken, requireSuperAdminOrTeknisi`: `SUPER_ADMIN` dan `TEKNISI_UPT` (khusus edit alat; pembatasan lanjutan Teknisi ada di controller)
   - Role lain/aturan khusus (mis. pengisian SLA/OLA) diperiksa langsung di controller — lihat tabel RBAC di [ARCHITECTURE.md](./ARCHITECTURE.md#6-rbac-4-role)
3. Import & mount router baru di `routes/index.ts`.
4. Kalau endpoint menulis ke `audit_logs`, pastikan field `recordId` **selalu diisi** (wajib di schema Prisma, tidak boleh kosong/undefined).

---

## 4. Standar Validasi Form (React Hook Form + Zod)

Semua form input wajib menggunakan **Zod Schema Validation** yang didefinisikan di `src/shared/schemas/index.ts`.

```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { slaOlaSchema, SlaOlaFormData } from '../../shared/schemas';

const {
  register,
  handleSubmit,
  formState: { errors },
} = useForm<SlaOlaFormData>({
  resolver: zodResolver(slaOlaSchema),
  defaultValues: {
    kondisiSla: true,
    kondisiOla: 100,
  },
});
```

---

## 5. Menambahkan Fitur Baru (Frontend)

Saat menambahkan modul fitur baru di `src/features/nama-fitur/`:
1. Buat `NamaFiturTypes.ts` untuk tipe data khusus.
2. Buat `NamaFiturService.ts` untuk memanggil `apiClient` (gunakan `authFetch` dari `src/shared/api/http.ts`, bukan `fetch()` polos, supaya cookie sesi `httpOnly` ikut terkirim lewat `credentials: 'include'`).
3. Buat `NamaFiturPage.tsx` sebagai tampilan utama.
4. Jika butuh form, definisikan skema Zod di `src/shared/schemas/index.ts` dan buat `NamaFiturModal.tsx`.
5. **Ambil data list (mis. stasiun/device) selalu lewat props dari komponen induk** (yang sudah sinkron via `apiClient` + `App.tsx`), jangan baca cache module secara langsung di dalam modal — pola ini pernah menyebabkan dropdown kosong karena race condition saat data belum sempat ter-fetch.
6. Daftarkan menu baru di `src/layouts/Sidebar.tsx` dan `src/app/App.tsx`, sertakan di `RBACPermissions.allowedMenus` per role (`getRBACPermissions` di `src/features/auth/authService.ts`) kalau perlu dibatasi role tertentu, lalu pasang middleware yang sesuai di backend (UI saja tidak cukup).

---

## 6. Menambahkan Static Asset (GeoJSON, file besar, dsb.)

Kalau butuh menambahkan file yang akan diakses browser lewat `fetch()` saat runtime (bukan di-`import` di kode React), **wajib** taruh di `public/`, bukan di `src/assets/` maupun `scripts/`:

| Kebutuhan | Taruh di | Cara akses di kode |
| :--- | :--- | :--- |
| File di-`fetch()` runtime (GeoJSON, file besar, dokumen publik) | `public/nama-folder/file.ext` | `fetch('/nama-folder/file.ext')` — path **selalu** dari root, tanpa prefix `public/` |
| Gambar/logo yang di-`import` langsung di komponen | `src/assets/` | `import logo from '../../assets/logo.png'` |
| Script Node/ts-node untuk migrasi/import data sekali jalan (dijalankan manual di terminal) | `scripts/` | **tidak** diakses browser sama sekali — jangan pernah `fetch()` isi folder ini |

Contoh yang sudah dipakai: `public/geo/provinsi-indonesia.geojson`, diambil di `MapContainer.tsx` lewat `fetch('/geo/provinsi-indonesia.geojson')` untuk overlay garis batas provinsi di peta.

> ⚠️ File di `public/` **tidak** diproses/di-hash oleh bundler dan **tidak** boleh di-`import` seperti modul JS biasa — kalau butuh optimasi (compress, tree-shaking, cache-busting hash), pakai `src/assets/` + `import` sebagai gantinya.

---

## 7. Checklist Sebelum Deploy

- [ ] `JWT_SECRET` production **beda** dari yang dipakai saat development/testing
- [ ] Auto-seed sudah pernah jalan sekali & password awal sudah dicatat aman (bukan di chat/dokumen yang mudah bocor)
- [ ] Minimal ada **satu akun `SUPER_ADMIN`** (auto-seed tidak membuatnya)
- [ ] `.env` **tidak** ikut ter-commit ke Git (`.gitignore` sudah mencakup `.env*`)
- [ ] `npm run build && npm run start` dicoba dulu secara lokal sebelum deploy ke server
- [ ] Image Docker dibangun ulang (Dockerfile kini memasang `chromium` untuk PDF server) dan "Unduh PDF" di laporan Genset dicoba: file harus berukuran kecil (puluhan–ratusan KB) dan teksnya bisa diseleksi
- [ ] Endpoint terproteksi dicoba tanpa token (`curl http://.../api/devices`) → harus `401`