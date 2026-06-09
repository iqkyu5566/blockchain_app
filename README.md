# Blockchain App

Simulasi blockchain sederhana berbasis Node.js dengan tampilan React, dijalankan menggunakan Docker Compose.

## Arsitektur

```
Browser → http://localhost:3001 (React UI)
             ↓
         http://localhost:8080 (Nginx Gateway)
             ↓ load balancing round-robin
      node1 / node2 / node3 (Blockchain API)
```

| Container | Image | Port |
|---|---|---|
| `blockchain-frontend` | node:20-alpine + nginx | 3001 |
| `blockchain-gateway` | nginx:alpine | 8080 |
| `blockchain-node1/2/3` | node:20-alpine | 3000 (internal) |

## Struktur Proyek

```
blockchain-app/
├── docker-compose.yml
├── Dockerfile                  # Image blockchain node
├── src/
│   ├── blockchain.js           # Core: Block & Blockchain class
│   ├── index.js                # Express REST API
│   └── package.json
├── frontend/
│   ├── Dockerfile              # Multi-stage build React → nginx
│   ├── src/
│   │   ├── App.jsx             # Komponen utama + semua komponen UI
│   │   ├── App.css             # Dark theme styles
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── nginx/
    └── nginx.conf              # Load balancer config
```

## Cara Menjalankan

### Pertama kali / setelah perubahan kode

```bash
docker compose up -d --build
```

### Selanjutnya

```bash
docker compose up -d
```

Buka browser:

- **UI**: http://localhost:3001
- **API**: http://localhost:8080

### Perintah lain

```bash
docker compose ps           # cek status container
docker compose logs -f      # lihat log real-time
docker compose down         # stop semua container
docker compose down -v      # stop + hapus data
```

## Fitur Blockchain

| Fitur | Keterangan |
|---|---|
| **Chain of Blocks** | Setiap block menyimpan `previousHash` block sebelumnya |
| **Proof of Work** | Hash harus diawali `00` (difficulty = 2), butuh ratusan percobaan |
| **Immutability** | Ubah 1 data → hash berubah total → chain langsung invalid |
| **Transparent Ledger** | Semua transaksi tersimpan di chain, bisa diaudit siapapun |
| **Mining Reward** | Miner mendapat 10 koin setiap berhasil mine block |

## API Endpoints

Base URL: `http://localhost:8080`

| Method | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/health` | Status node |
| `GET` | `/chain` | Seluruh blockchain |
| `GET` | `/balance/:address` | Saldo wallet |
| `GET` | `/pending` | Transaksi pending |
| `POST` | `/transaction` | Buat transaksi baru |
| `POST` | `/mine` | Mine block baru |
| `GET` | `/validate` | Validasi integritas chain |

### Contoh Request

```bash
# Kirim transaksi
curl -X POST http://localhost:8080/transaction \
  -H "Content-Type: application/json" \
  -d '{"from":"alice","to":"bob","amount":10}'

# Mine block
curl -X POST http://localhost:8080/mine \
  -H "Content-Type: application/json" \
  -d '{"miner":"namaKamu"}'

# Cek saldo
curl http://localhost:8080/balance/alice

# Lihat chain
curl http://localhost:8080/chain
```

## Cara Kerja Blockchain

```
Genesis Block (#0)
  hash: 3e1e4460...
  previousHash: "0"
        ↓
Block #1
  hash: 0020a909...     ← diawali "00" (Proof of Work)
  previousHash: 3e1e4460...
  nonce: 247            ← dicoba 247x sebelum hash valid
        ↓
Block #2
  hash: 001c65d6...
  previousHash: 0020a909...
  nonce: 152
```

Jika data di block manapun diubah, hash-nya berubah dan semua block sesudahnya menjadi invalid.

## Teknologi

- **Backend**: Node.js, Express
- **Frontend**: React 18, Vite 5
- **Reverse Proxy**: Nginx
- **Containerization**: Docker, Docker Compose
