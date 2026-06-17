# Sistem HR & Gaji — Versi React (Vite + Firebase)

App pengurusan HR & gaji untuk beberapa syarikat: pekerja, gaji (KWSP/SOCSO/EIS 2026), piece-rate + elaun kehadiran, cuti, slip gaji, ringkasan kos & caruman. Data di Firebase Firestore (real-time, selamat untuk guna serentak).

## Jalankan di komputer (pembangunan)
```bash
npm install
npm run dev
```
Buka URL yang dipaparkan (biasanya http://localhost:5173).

## Build untuk produksi
```bash
npm run build
```
Hasil keluar dalam folder `dist/`.

---

## Deploy ke website — langkah demi langkah

### Langkah 1 — Naik ke GitHub (guna GitHub Desktop)
1. Buka **GitHub Desktop** → **File → Add Local Repository** → pilih folder `hr-app-react` ini.
   - Jika ia kata bukan repo Git, klik **"create a repository"** → **Create Repository**.
2. (Pastikan fail `.gitignore` ada — ia sudah disertakan supaya `node_modules` tidak dinaik.)
3. Di bawah kiri, taip ringkasan (cth: "first commit") → klik **Commit to main**.
4. Klik **Publish repository** (atas) → boleh pilih **Private** (disyorkan untuk data HR) → **Publish**.

### Langkah 2 — Sambung ke Netlify & build automatik
1. Pergi ke https://app.netlify.com → **Add new site → Import an existing project**.
2. Pilih **GitHub** → benarkan akses → pilih repo `hr-app-react`.
3. Tetapan build (Netlify biasanya auto-kesan Vite):
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Klik **Deploy**. Selepas siap, anda dapat URL (cth: `https://nama-anda.netlify.app`).
5. Setiap kali anda **Commit + Push** di GitHub Desktop, Netlify auto-build & kemas kini laman.

### Langkah 3 — Firebase
- Config sudah dimasukkan dalam `src/firebase.js` (projek `hr4all-b2d2b`).
- Pastikan **Firestore Database** aktif & **Security Rules** disetkan (lihat nota keselamatan).

---

## ⚠️ Keselamatan (PENTING)
Belum ada login. Sesiapa dengan URL boleh akses data. **Jangan letak data HR sebenar** (gaji, no. KP) secara terbuka sehingga login ditambah. Minta tambah **Firebase Authentication** + kemas kini Firestore Rules kepada `allow read, write: if request.auth != null;` sebelum guna data sebenar.

## Struktur fail
- `src/App.jsx` — seluruh app (semua halaman)
- `src/firebase.js` — config & sambungan Firestore
- `src/calc.js` — pengiraan KWSP/SOCSO/EIS & helper
- `src/styles.css` — gaya
- `index.html`, `src/main.jsx` — entry Vite
