# AETHERON — Company Profile & Interactive Engineering Studio Website

> **Project Website Company Profile — Pemrograman Web / RPL**  
> **Nama Mahasiswa:** Hanif Faiza Wijaya  
> **NIM:** 260558302004  
> **Repository GitHub:** [https://github.com/haniffaizawijaya-maker/Project-companyprofile-hanif-fazia-wijaya-260558302004-](https://github.com/haniffaizawijaya-maker/Project-companyprofile-hanif-fazia-wijaya-260558302004-)

---

## Deskripsi Singkat Project

**AETHERON** (*"Engineering the Digital Future"*) adalah website company profile modern dan interaktif untuk studio rekayasa perangkat lunak yang dipimpin oleh **Hanif Faiza Wijaya**. Website ini menyajikan profil studio, visi & misi, 6 disiplin layanan utama, ekosistem teknologi produksi, galeri studi kasus proyek unggulan, keunggulan & metodologi pengembangan (*Sprint Telemetry*), hingga formulir pengiriman brief proyek.

Website dibangun secara statis tanpa *build step* menggunakan **HTML5, CSS3, Vanilla JavaScript, dan WebGL GLSL Shaders**, dengan memadukan tata letak *editorial vertical* dan *pinned diagonal horizontal showcase*, simulasi fluida real-time berbasis GPU (*Liquid Chrome Hero*), *smooth scrolling* menggunakan **Lenis**, serta koreografi animasi berbasis scroll menggunakan **GSAP & ScrollTrigger**.

---

## Fitur Utama & Bagian Halaman

1. **Preloader, Navigasi Minimalis & Fullscreen Menu Overlay**
   - Preloader progresif (`000%`–`100%`) dengan status inisialisasi shader dan koreografi animasi masuk hero.
   - Scroll progress bar global, kursor interaktif (*pointer aura*), serta fullscreen menu overlay dengan dukungan tombol `ESC`.

2. **Interactive GPU Fluid Liquid Chrome Hero (`#hero`)**
   - Simulasi *2D WebGL Ping-Pong Fluid Advection + Curl-Noise Vorticity* secara real-time di atas latar kontur topografi dan *running marquee* `AETHERON`.
   - Pergerakan kursor menghasilkan efek cairan *Liquid Chrome* pada area potret, dilengkapi tombol **TAP TO LOCK** untuk mengunci tampilan Liquid Chrome dan membalik efek *fluid mask*.
   - Animasi tanda tangan digital SVG yang tersinkronisasi dengan scroll (*scroll-scrubbed signature*).
   - Mendukung pembukaan langsung via protokol `file://` berkat mekanisme fallback tekstur pada `portrait-data.js`.

3. **Kinetic Typography Manifesto (`#statement`)**
   - Interlude tipografi kinetik yang bergeser dinamis mengikuti arah scroll (*"Building What Comes Next. Innovation Without Limits."*).

4. **About AETHERON (`#about`)**
   - Profil studio dan *Lead Engineer*, animasi statistik counter (`10+ Core Production Technologies`, `06+ Specialized Engineering Disciplines`, `3-Tier RBAC & Validation Security`), pilar **Vision, Mission & Philosophy**, serta tautan ke arsip portofolio (`paijaa.my.id`).

5. **Core Services (`#services`)**
   - 6 kartu layanan interaktif dengan efek 3D tilt:
     - *Custom Software Development* (Laravel 12, 3-Tier RBAC, Modular APIs)
     - *Web Development* (React & Next.js, Livewire 4, Node.js)
     - *Mobile Application Development* (Cross-Platform, Touch UX, Realtime Sync)
     - *Artificial Intelligence* (Agentic AI, Python & LLM, Webhooks)
     - *UI/UX Design* (Design Systems, Three.js 3D, GSAP Motion)
     - *Cloud & Infrastructure* (Docker, Cloud Ops, SQL Tuning)

6. **Technical Arsenal (`#technologies`)**
   - Menampilkan 10 teknologi inti (*React, Next.js, Node.js, Laravel, Golang, Python, MySQL, PostgreSQL, Docker, Cloud Tech*) lengkap dengan filter kategori (`ALL`, `FRONTEND`, `BACKEND`, `DATABASE`, `CLOUD & OPS`) dan *live readout bar* detail arsitektur saat hover.

7. **Diagonal Horizontal Project Showcase (`#work`) & Case Study Modal**
   - Galeri proyek horizontal pinned dengan efek parallax kontur topografi, filter kategori (`ALL`, `LARAVEL`, `AI`, `SAAS`), dan indikator progres (`00%`–`100%`).
   - **Case Study Modal** interaktif untuk meninjau ringkasan, metrik, dan tag teknologi dari proyek unggulan (**E-Report**, **FutsalIQ**, **Taskora**, dan **Jarvis & Hermes Agentic AI**) beserta tautan ke aplikasi live (`e-report.paijaa.my.id`, `futsaliq.paijaa.my.id`).

8. **Why AETHERON & Sprint Telemetry (`#why-aetheron`)**
   - 4 pilar keunggulan (*Clean Architecture, Security-First RBAC, Sub-Second Experience, AI-Native Workflows*) serta alur kerja pengembangan 4 fase (*Discover & Model* → *Architect & UI* → *Build & Automate* → *Deploy & Scale*).

9. **Contact Brief Dispatch (`#contact`) & Cinematic Footer (`#footer`)**
   - Formulir pengiriman brief proyek (*Name/Organization, Work Email, Primary Scope, Mission Brief*) dengan umpan balik konfirmasi interaktif secara langsung.
   - Footer bergaya *notched-arch* dengan tanda tangan SVG dan tautan cepat ke seluruh halaman serta proyek live.

---

## Teknologi yang Digunakan

| Kategori | Teknologi / Library | Keterangan |
| :--- | :--- | :--- |
| **Markup** | HTML5 & Inline SVG | Struktur semantik 8 seksi utama, kontur topografi, dan tanda tangan vektor |
| **Styling** | CSS3 (Custom Properties) | Tema editorial gelap (`#111112`) & terang (`#f5f5f0`), aksen Electric Lime (`#d2ff00`), film grain overlay, dan layout responsif |
| **Interaktivitas** | Vanilla JavaScript (ES6+) | Preloader, filter kategori, modal studi kasus, efek 3D tilt, pointer aura, dan handler form (`app.js`) |
| **Grafis & Shader** | WebGL & GLSL Shaders | Simulasi GPU Ping-Pong Fluid Advection & Liquid Chrome Portrait (`hero3d.js`) |
| **Animasi Scroll** | [GSAP 3.12.7 + ScrollTrigger](https://gsap.com/) (CDN) | Koreografi entrance, text reveal, parallax, counter, dan galeri horizontal pinned |
| **Smooth Scroll** | [Lenis 1.1.18](https://lenis.darkroom.engineering/) (CDN) | Smooth scrolling yang tersinkronisasi dengan GSAP ScrollTrigger |
| **Tipografi** | Google Fonts | `Syne`, `Instrument Serif`, `Plus Jakarta Sans`, dan `JetBrains Mono` |

---

## Struktur Direktori Utama

```text
Project-companyprofile-hanif-fazia-wijaya-260558302004-/
├── index.html                  # Halaman utama website company profile AETHERON
├── styles.css                  # Stylesheet utama (design tokens, layout editorial, animasi, responsif)
├── app.js                      # Orkestrasi interaktivitas (preloader, Lenis, GSAP, galeri, filter, modal, form)
├── hero3d.js                   # WebGL GLSL GPU Ping-Pong Fluid Advection & Liquid Chrome Portrait
├── portrait-data.js            # Data fallback tekstur potret agar WebGL tetap berjalan pada protokol file://
├── README.md                   # Dokumentasi repository
└── assets/
    ├── portrait-chrome.jpg     # Tekstur potret efek Liquid Chrome (JPG)
    ├── portrait-chrome.png     # Tekstur potret efek Liquid Chrome transparan (PNG)
    ├── portrait-cutout.png     # Foto potret utama cutout untuk hero section
    ├── portrait-depth.png      # Peta kedalaman (depth map) potret
    ├── portrait-original.jpg   # Foto editorial founder untuk galeri proyek
    ├── project-ereport.jpg     # Cuplikan proyek E-Report
    ├── project-futsaliq.png    # Cuplikan proyek FutsalIQ
    ├── project-nexus.jpg       # Visual arsitektur AETHERON Core (Cloud & RBAC)
    ├── project-synapse.jpg     # Visual proyek Jarvis & Hermes Agentic AI
    ├── project-velo.jpg        # Visual proyek Taskora Collaborative SaaS
    └── studio-lab.jpg          # Visual studio rekayasa perangkat lunak AETHERON
```

---

## Langkah Menjalankan Project di Komputer Lokal

Karena project ini berbasis web statis murni tanpa *build step*, aplikasi dapat langsung dijalankan dengan salah satu cara berikut:

### 1. Kloning Repository

```bash
git clone https://github.com/haniffaizawijaya-maker/Project-companyprofile-hanif-fazia-wijaya-260558302004-.git
cd Project-companyprofile-hanif-fazia-wijaya-260558302004-
```

### 2. Jalankan Website secara Lokal

Pilih salah satu metode di bawah ini:

- **Cara A — Buka Langsung di Browser (Paling Cepat):**
  Klik ganda (*double-click*) file `index.html` untuk membukanya langsung di browser modern (Chrome, Edge, Firefox, atau Safari). Efek Liquid Chrome tetap berjalan pada protokol `file://` menggunakan fallback dari `portrait-data.js`.

- **Cara B — Menggunakan VS Code Live Server (Direkomendasikan):**
  1. Buka folder project di **Visual Studio Code**.
  2. Pasang ekstensi **Live Server** (oleh Ritwick Dey).
  3. Klik kanan pada file `index.html`, lalu pilih **Open with Live Server**.

- **Cara C — Menggunakan Local HTTP Server via Terminal:**
  - Menggunakan **Node.js**:
    ```bash
    npx serve .
    ```
  - Atau menggunakan **Python 3**:
    ```bash
    python -m http.server 8000
    ```
    Lalu buka `http://localhost:8000` di browser.

> **Catatan:** Koneksi internet diperlukan saat membuka halaman agar pustaka CDN (**GSAP**, **ScrollTrigger**, **Lenis**) dan **Google Fonts** termuat optimal, serta gunakan browser yang mendukung **WebGL** untuk menikmati efek simulasi fluida *Liquid Chrome*.

---

## Pemilik & Lisensi

Project ini dikembangkan oleh **Hanif Faiza Wijaya (NIM: 260558302004)** — Software Engineering (RPL), IDN Polytechnic.  
Arsip Portofolio: [https://paijaa.my.id](https://paijaa.my.id)
