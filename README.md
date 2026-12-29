# PulseProtocol

[Live application](https://pulse-protocol-five.vercel.app) · [Try the interactive demo](https://pulse-protocol-five.vercel.app/demo) · [Create a protocol](https://pulse-protocol-five.vercel.app/create) · [Interactive architecture](https://pulse-protocol-five.vercel.app/architecture)

## Handoff architecture

~~~mermaid
flowchart LR
  O[Owner browser] -->|Encrypted packet and server share| A[Express API]
  A <-->|Prisma| D[(PostgreSQL)]
  W[Heartbeat worker] <-->|Deadlines and state transitions| D
  W --> N[Resend]
  N -->|Check-in warning| O
  N -->|Claim URL without fragment| R[Recipient browser]
  O -. Private link via trusted channel .-> R
  R -->|Claim by packet ID| A
  A -->|Only after trigger: ciphertext and server share| R
~~~

The private share stays in the recipient link fragment. Practice unlocks use a separate challenge. A successful practice confirms access to the link, not the recipient's identity.


## Run the supplied workspace

Use Node 24 and npm 11. In PowerShell from the extracted PulseProtocol folder, run once on a fresh checkout.

```powershell
npm.cmd ci
Copy-Item frontend/.env.example frontend/.env.local
Copy-Item backend/.env.example backend/.env
node -e "const fs=require('fs'),p='backend/.env';fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/^JWT_SECRET=$/m,()=> 'JWT_SECRET='+require('crypto').randomBytes(48).toString('hex')))"
npm.cmd run db:validate -w backend
npm.cmd run db:generate -w backend
```

Set DATABASE_URL in backend/.env to the intended PostgreSQL database before applying the included initial migration. The example assumes a local development database. Use separate secrets for production.

```powershell
npm.cmd run db:deploy -w backend
```

For future schema changes use `npm.cmd exec -w backend -- prisma migrate dev --name change_name` against a development database with shadow database access. Keep the SQL constraints in migration history. Prisma db push alone omits these checks.

## Recreate from an empty folder

Alternatively, from the parent of the supplied PulseProtocol directory, run the following commands. The supplied files act as templates. The package manifests initialize npm workspaces and include all runtime and development dependencies. The lockfile pins resolved versions.

```powershell
$source = (Resolve-Path ./PulseProtocol).Path
New-Item -ItemType Directory rebuild | Out-Null
Set-Location rebuild
New-Item -ItemType Directory PulseProtocol | Out-Null
Set-Location PulseProtocol
New-Item -ItemType Directory frontend,backend | Out-Null
Copy-Item "$source/package.json","$source/package-lock.json","$source/.gitignore","$source/README.md" .
Copy-Item "$source/frontend/src","$source/frontend/public","$source/frontend/package.json","$source/frontend/tsconfig.json","$source/frontend/postcss.config.mjs","$source/frontend/.env.example" frontend -Recurse
Copy-Item "$source/backend/src","$source/backend/prisma","$source/backend/package.json","$source/backend/tsconfig.json","$source/backend/.env.example" backend -Recurse
```

Now run the fresh checkout block above. For dependency maintenance, the explicit equivalents for installing by package name are below. Use npm ci for reproducible installs.

```powershell
npm.cmd install -w frontend next@16 react@19 react-dom@19
npm.cmd install -D -w frontend typescript@5 @types/node@24 @types/react@19 @types/react-dom@19 tailwindcss@4 @tailwindcss/postcss@4 postcss@8
npm.cmd install -w backend @prisma/client@6.19.3 express@5 cors@2 dotenv@17 zod@4 jsonwebtoken@9 bcryptjs@3 node-cron@4
npm.cmd install -D -w backend prisma@6.19.3 typescript@5 tsx@4 @types/node@24 @types/express@5 @types/cors@2 @types/jsonwebtoken@9
```

## Layout and deployment

```text
PulseProtocol/
  .gitignore  README.md  package.json  package-lock.json
  frontend/                         Vercel root
    .env.example  package.json  tsconfig.json  postcss.config.mjs
    public/manifest.json
    src/app/globals.css             App Router and Tailwind entry
    src/lib/crypto/                  future browser-only Web Crypto modules
  backend/                          Render API and separate background worker
    .env.example  package.json  tsconfig.json
    prisma/schema.prisma
    prisma/migrations/
      migration_lock.toml
      20261226000000_init/migration.sql
    src/services/                    future shared protocol transactions
    src/workers/                     future heartbeat.ts entry point
```

This stage has no application entry points. Later, import globals.css and link /manifest.json from the root layout. Configure NEXT_PUBLIC_API_URL on Vercel. On Render use the repository root for workspace installs, configure the internal PostgreSQL URL for both processes, and run migrations once before release. Set FRONTEND_ORIGIN to the deployed web origin. Run node-cron in a continuously running worker. The example polls every five seconds for a 30-second demo. A seven-day interval is 604800 seconds.

## Implementation boundaries for later stages

- Encrypt and decrypt only in the browser. Give each packet a fresh AES-GCM key and unique IV. Use two full-length shares, a random mask and the key XOR mask. Deliver the fragment directly from owner to recipient through a separate channel before activation. The worker can send a reminder without the fragment. Never submit the complete URL to the backend, analytics or logs. [MDN fragment behavior](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment)
- The server sees names, email addresses, titles, descriptions and timing. Keep secrets out of these fields and audit metadata. The schema alone cannot guarantee zero knowledge or protect against compromised browser code.
- Normalize emails before writes. Store only the digest of a high-entropy check-in token. Enforce expiry, consume and rotate atomically, and use a confirmation POST so email preview requests cannot reset timers. [OWASP token guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- Calculate deadlines using database time, lastCheckinAt and each row’s intervals. Recheck status and lastCheckinAt transactionally before triggering. Commit state and audit together. Plan idempotent notification delivery before launch. Release the server share only after TRIGGERED and recipient authorization. Update both claim fields together.
- Deletion is restricted while dependent records exist. Define explicit retention and erasure procedures. Prisma supplies UUIDs and updatedAt on ORM writes. Raw SQL inserts must supply those fields.
