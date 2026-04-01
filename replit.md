# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   ├── soulsync/           # SoulSync React PWA (Firebase-backed, legacy)
│   └── soulsync-new/       # SoulSync v2 — love theme, fixed chat/journal, PWA
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## SoulSync App (`artifacts/soulsync`)

A private, aesthetic, emotional space for close friends to connect.

### Features
- **Firebase Auth** — Email/password signup & login, persistent sessions
- **💬 Real-time Chat** — Firestore-powered messaging between friends
- **🎯 Goals** — Weekly calendar, daily goal tracking with progress bar
- **📔 Journal** — Private or shared diary entries with reactions (❤️ 👍)
- **✅ To-Do** — Daily task checklist with progress tracking
- **👥 Friends** — Search by username, send/accept/reject requests, QR invite
- **🌗 Dark/Light Mode** — Toggle with localStorage persistence
- **📱 PWA** — manifest.json + service worker for Add to Home Screen

### Firebase Collections
- `users` — uid, username, email, friends[]
- `messages` — senderId, receiverId, text, timestamp
- `goals` — userId, goal, date, status
- `journal` — userId, content, isPrivate, reactions, timestamp
- `todos` — userId, task, completed
- `friendRequests` — fromUid, toUid, status, timestamp

### Firebase Setup Required
1. Enable Authentication → Email/Password
2. Create Firestore Database
3. Set Firestore Rules (allow auth'd users to read/write):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### Dependencies
- `firebase` — Auth + Firestore
- `qrcode.react` — QR code for friend invites
- React + Vite + Tailwind CSS + shadcn/ui

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references
