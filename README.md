# Jarimatika 3D

Aplikasi web **interaktif 3D** untuk belajar matematika dengan metode **Jarimatika**
(berhitung menggunakan jari tangan) selaras **Kurikulum Merdeka (Fase Fondasi hingga Fase F)**.
Dibuat dengan React + Vite + React Three Fiber, dilengkapi sistem **Multi-Agen AI & AI Companion**
berbahasa Indonesia natural, dan terhubung ke **Supabase** untuk autentikasi, penyimpanan progres,
modul kurikulum dinamis, serta Edge Function AI.

## Multi-Agen AI & AI Companion

1. **Kak Nara — AI Companion** (`src/lib/agents/companionAgent.ts`): pendamping
   belajar dengan suara lembut, kalem, dan suportif (`public/audio/nara-*.mp3`),
   mendukung tanya jawab interaktif, jeda napas tenang, serta apresiasi & motivasi saat latihan.
2. **Kak Raka — Agen Tutor Jarimatika 3D** (`src/lib/agents/tutorAgent.ts`): menjelaskan
   pergerakan tiap jari pada model 3D secara perlahan beserta penjelasan inti metode
   (`public/audio/raka-*.mp3`).
3. **Agen Kurikulum & Diagnostik** (`src/lib/agents/curriculumAgent.ts`): membaca jenjang
   dan riwayat latihan Supabase (`progress`) untuk menyesuaikan tempo tutorial (`gentle`,
   `steady`, `challenging`).
4. **Agen Prosodi & Pemutar Suara** (`src/lib/agents/voiceDirector.ts`, `prosodyAgent.ts`):
   mengubah simbol matematika menjadi pelafalan Indonesia alami dengan jeda antar klausa,
   memprioritaskan **Audio Studio Neural**, mendukung **Cloud Neural TTS** opsional via
   Supabase Edge Function (`supabase/functions/ai-companion`), serta memiliki mode **Anti-Robot**.
5. **Agen Pembaru Kurikulum** (`src/lib/agents/curriculumUpdaterAgent.ts`): memungkinkan
   penambahan operasi matematika terbaru ke jenjang mana pun (preset Kurikulum Merdeka seperti
   Sudut Radian, Limit Aljabar, Faktorial, Barisan Aritmetika, maupun modul kustom) yang
   tersimpan persisten di tabel Supabase `curriculum_modules`.

## Fitur Utama

- **Tangan 3D Anatomis Realistis + Ketahanan Sandbox** (`Hand3D.tsx`, `handSkinTextures.ts`, `HandFallback2D.tsx`, `Scene3D.tsx`):
  - Menggunakan mesh tangan manusia sculpted ber-rig skeletal penuh (`public/models/hand-left.glb` & `hand-right.glb`, *W3C WebXR generic-hand*), dengan rantai tulang kinematik yang digerakkan halus per ruas jari.
  - Dilengkapi tekstur kulit UV-baked prosedural (`albedo`, `roughnessMap`, `bumpMap`) yang menampilkan gradasi warna kulit hangat, garis telapak tangan, lipatan sendi, rona ujung jari, serta kuku jari mengilap (`MeshPhysicalMaterial` + pencahayaan studio `RoomEnvironment`).
  - Dilengkapi *WebGL Error Boundary*, deteksi `webglcontextlost`, HUD HTML stabil, serta **Mode Alternatif Canvas 2D** otomatis apabila lingkungan iframe/sandbox membatasi WebGL.
- **Materi Kurikulum Merdeka Per Jenjang**:
  - **PAUD / TK (Fase Fondasi)**: mengenal & menghitung angka 1–10, penjumlahan & pengurangan dasar (≤ 10).
  - **SD (Fase A–C)**: penjumlahan/pengurangan simpan-pinjam, perkalian 6–10, pembagian dasar, KPK & FPB, pecahan & persentase, serta pengenalan sudut.
  - **SMP (Fase D)**: perkalian 6–10 & 11–15, pembagian cepat, bilangan bulat negatif/positif, pangkat & akar kuadrat, aljabar linear satu variabel, serta sudut komplemen & suplemen.
  - **SMA (Fase E–F)**: perkalian 11–20, trigonometri 5 jari (0°–90°: sin, cos, tan), eksponen & logaritma, turunan aljabar, serta integral tentu/tak tentu sederhana.
  - **Umum**: seluruh teknik Jarimatika & operasi Kurikulum Merdeka dalam satu tempat.
- **Modul Belajar & Latihan** — langkah 3D interaktif, AI Companion tanya-jawab, pembaruan kurikulum AI, dan pelacakan progres otomatis ke Supabase.
- **Gerbang Masuk APK (`src/pages/LandingAuth.tsx`)**:
  - **Sign Up & Sign In**: mendukung **Akun Gmail** (tombol Google OAuth + validasi `@gmail.com`), **Akun Sekolah** (email sekolah + Nama Sekolah + verifikasi live **Kode Lisensi Sekolah** via RPC `verify_school_license`), dan email lainnya.
  - **Keamanan Sandi & Pemulihan**: tombol **👁️ View Password** pada seluruh input sandi, indikator kekuatan kata sandi, konfirmasi kata sandi, fitur **Ingat Email**, **Lupa Password**, dan form **Buat Kata Sandi Baru (`PASSWORD_RECOVERY`)**.
  - **Hak & Peran (`Sekolah` vs `User Personal`)**: pemilihan tipe akun **Sekolah** (*Siswa Sekolah, Guru/Tutor, Admin Sekolah*) dan **User Personal** (*Pelajar Mandiri, Orang Tua/Wali*) serta matriks hak akses per jenjang **PAUD/TK, SD, SMP, SMA, Umum** + konfirmasi pendampingan orang tua/wali untuk PAUD & SD.
- **Pemisahan Ketat APK vs Portal Web Enterprise**:
  - **APK Aplikasi Belajar (`index.html`, `npm run build` → `dist/`)**: 100% bebas dari modul/rute Enterprise Admin (`/admin`, CRM, ERP, Accounting, Payroll).
  - **Portal Web Enterprise Terpisah (`enterprise.html`, `vite.enterprise.config.ts`, `npm run dev:enterprise`, `npm run build:enterprise` → `dist-enterprise/`)**: menjalankan `EnterpriseApp.tsx` + `AdminDashboard` dengan **9 modul terpadu** (Overview & Audit, **Pengguna & Peran APK Sekolah/Personal**, CRM, ERP, Accounting + PPN 11%, License Management, HRD & Payroll, CMS Menu/Feature Flags/OTA Releases, dan CMS Operasi & Kurikulum dengan pratinjau 3D).
- **Keamanan Database Postgres RLS (`0003_enterprise_admin.sql`, `0004_apk_auth_and_separate_enterprise.sql`)**: proteksi trigger anti-eskalasi peran (`guard_profile_role_update`), RPC `verify_school_license(text)` terisolasi, serta RLS berbasis `is_enterprise_admin()` untuk seluruh tabel enterprise.

## Cara Menjalankan (Lokal)

```bash
npm install
cp .env.example .env      # isi dengan URL & anon key proyek Supabase Anda
npm run dev               # APK Aplikasi Belajar: http://localhost:5173
npm run dev:enterprise    # Portal Web Enterprise Terpisah: http://localhost:5174/enterprise.html
```

Build produksi terpisah:

```bash
npm run build             # Output APK App ke dist/ (tanpa Dashboard Enterprise)
npm run build:enterprise  # Output Web Enterprise Portal ke dist-enterprise/
npm run preview
```

## Struktur Proyek

```
public/audio/             # 15 rekaman suara studio neural Kak Nara & Kak Raka (.mp3)
src/
  lib/
    jarimatika.ts         # engine matematika Kurikulum Merdeka & 5 template dinamis
    levels.ts             # konfigurasi jenjang Fase Fondasi–F & Umum
    rbac.ts               # peran, hak akses jenjang PAUD–Umum, feature flags, format IDR
    enterpriseStore.ts    # hybrid Supabase RLS + sandbox preview store & ekspor CSV
    agents/               # Multi-Agen AI (curriculum, tutor, companion, prosody, curriculumUpdater, voiceDirector)
    supabaseClient.ts     # inisialisasi Supabase
    auth.ts               # hook session, profil/peran/jenjang, reset sandi, simpan/muat progres
  components/
    Hand3D.tsx            # model tangan 3D anatomis realistis (tekstur kulit & kuku)
    HandFallback2D.tsx    # fallback Canvas 2D berbayang 3D bila WebGL terbatas
    Scene3D.tsx           # stage 3D dengan ErrorBoundary, OrbitControls, & tombol reset/mode
    admin/                # 8 modul Portal Web Enterprise (khusus enterprise.html, tidak masuk APK)
    CurriculumUpdaterModal.tsx, AICompanionPanel.tsx, StepPanel.tsx, NavBar.tsx
  pages/
    LandingAuth.tsx       # gerbang masuk APK: Sign Up (Gmail/Sekolah), Sign In, View/Lupa Password, Hak & Peran
    Home.tsx, Learn.tsx, Practice.tsx, Profile.tsx
    AdminDashboard.tsx    # khusus Portal Web Enterprise (tidak dibundel ke APK)
  EnterpriseApp.tsx       # root Portal Web Enterprise terpisah (enterprise.html)
  store/useAppStore.ts    # state jenjang, operasi, modul dinamis, CMS menus/features/releases, & suara AI (zustand)
supabase/
  migrations/             # 0001_init_schema, 0002_curriculum_modules, 0003_enterprise_admin, 0004_apk_auth_and_separate_enterprise
  functions/ai-companion/ # Edge Function opsional untuk Cloud LLM & Neural TTS
```

## Opsional: Cloud Neural TTS & LLM Penuh

Audio studio bawaan (`public/audio/`) dan sistem Multi-Agen sudah langsung bekerja tanpa
API key eksternal. Jika ingin seluruh soal acak dan obrolan bebas memakai suara neural
cloud penuh (OpenAI `gpt-4o-mini` + `gpt-4o-mini-tts`), set secret `OPENAI_API_KEY` pada
Supabase Edge Function `ai-companion` atau masukkan kunci sesi melalui tombol **⚙️ Suara**
di panel AI Companion.
