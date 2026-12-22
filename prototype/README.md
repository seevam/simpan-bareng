# Simpan Bareng

Web application for Indonesian ojol drivers: record personal savings, care for a motorcycle, and progress through XP, levels, and Gears.

**Save consistently. Maintain your motorcycle. Upgrade your journey. Break the Chainlock.**

Simpan Bareng does not hold, transfer, or invest money. Every savings balance is a self-reported record kept by the driver.

## Requirements

- Node.js 22 or newer

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API runs on port 8787 and Vite proxies `/api`.

## Demo accounts

| Role | Username | Password |
| --- | --- | --- |
| Driver | `budi` | `ojol123` |
| Admin | `admin` | `admin123` |

The login screen has **Demo Driver** and **Demo Admin** buttons that fill these accounts.

## Production

```bash
npm run build
npm start
```

Then open [http://localhost:8787](http://localhost:8787). Set `PORT` to change the port. The SQLite file is created at `data/simpan-bareng.sqlite`.

## Tests

```bash
npm test
```

Tests cover savings progress, suggested daily and weekly contributions, net earnings without double-counting savings, level ranks, duplicate quest rewards, and daily reward caps.

## Bahasa Indonesia

Antarmuka default memakai Bahasa Indonesia. Tombol **EN** mengganti bahasa. Format uang memakai Rupiah, misalnya `Rp 300.000`.
