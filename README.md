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

## Configuration

See [`.env.example`](./.env.example) for all environment variables.
