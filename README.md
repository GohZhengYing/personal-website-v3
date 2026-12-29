# Personal website API

NestJS + MongoDB backend for the personal website. It serves the site's content as a single
document and lets the authenticated owner edit it.

## Endpoints

| Method | Path                 | Auth | Description                                     |
| ------ | -------------------- | ---- | ----------------------------------------------- |
| GET    | `/health`            | –    | Health check (for uptime monitors / cold start) |
| GET    | `/project/:id`       | –    | Fetch the site content document                 |
| GET    | `/project`           | –    | List content documents                          |
| POST   | `/project`           | JWT  | Create a content document                       |
| PUT    | `/project/:id`       | JWT  | Update a content document (validated)           |
| DELETE | `/project/:id`       | JWT  | Delete a content document                       |
| POST   | `/auth/login`        | –    | Exchange email + password for a JWT (5/min/IP)  |
| POST   | `/auth/register`     | –    | Create an account, **only** if `ALLOW_REGISTRATION=true` |
| GET    | `/apk/config`        | –    | Upload limits and whether Appetize is enabled   |
| POST   | `/apk/upload`        | JWT  | Upload an APK (multipart `file`) to GridFS      |
| GET    | `/apk/:id`           | –    | Download a stored APK                           |

Request bodies are validated with `class-validator`; unknown fields are stripped.

## Getting started

```bash
npm install
cp .env.example .env   # then fill in MONGO_URI and JWT_SECRET
npm run start:dev
```

### Creating the editor account

Registration is disabled by default so nobody else can create an account and edit your site.
To create (or re-create) your account:

1. Set `ALLOW_REGISTRATION=true` and restart the server.
2. `POST /auth/register` with `{ "email": "...", "password": "..." }` (password ≥ 8 chars).
3. Set `ALLOW_REGISTRATION=false` again and restart.

## Scripts

| Command              | Description                     |
| -------------------- | ------------------------------- |
| `npm run start:dev`  | Start in watch mode             |
| `npm run build`      | Compile to `dist/`              |
| `npm run start:prod` | Run the compiled build          |
| `npm test`           | Unit tests                      |
| `npm run test:e2e`   | HTTP tests (no database needed) |
| `npm run lint`       | Lint and auto-fix               |

## Hosting mobile apps

The editor can upload an APK for each app on the site's `/apps` page:

1. The APK is stored in MongoDB using **GridFS** (bucket `apks`), so it isn't limited by the
   16 MB document size. Visitors can download it, or scan a QR code to install it.
2. Browsers can't run APKs themselves. If `APPETIZE_API_TOKEN` is set, the APK is also sent
   to [Appetize.io](https://appetize.io), which streams a real Android emulator into the
   page. The returned embed URL is filled in automatically, and re-uploading updates the
   same Appetize app.
3. APKs that are no longer referenced (replaced or removed in the editor) are deleted
   automatically on the next save, once they are more than 24 hours old.

Keep an eye on storage: MongoDB Atlas's free tier allows 512 MB in total.

## Configuration

See [`.env.example`](./.env.example) for all environment variables.
