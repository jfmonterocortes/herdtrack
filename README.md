# HerdTrack – Group 6

HerdTrack is a React + Express web app that helps small farms track their herd: animals, weights and health events. Data is stored in PostgreSQL on Azure.

## Live app

- Website: https://proud-plant-06e1d711e.4.azurestaticapps.net
- API: https://herdtrack-api-g6.azurewebsites.net/api/health

The API runs on Azure App Service (Node 22) and the website on Azure Static Web Apps. The API needs `DATABASE_URL`, `JWT_SECRET` and `CORS_ORIGIN` in its app settings. The website is built with `VITE_API_URL` set to the API address.

## Command line app (`/cli`)

A small terminal app that uses the same API as the website. It needs Node 22 or newer and has no packages to install.

```
cd cli
node herdtrack.js login juan@herdtrack.demo
node herdtrack.js dashboard
node herdtrack.js herd --species Cattle
node herdtrack.js animal C-101
node herdtrack.js weigh C-101 520 kg
node herdtrack.js health overdue
```

It talks to the live API by default. Set `HERDTRACK_API=http://localhost:3000` to use a local server. The login is saved in `~/.herdtrack.json`.

## Test and deploy pipeline

`.github/workflows/ci-deploy.yml` runs on every pull request and every push to `main`: it installs and tests the server, builds the website and checks the command line app. When `main` changes it also deploys the API to App Service and the website to Static Web Apps.

## Team

| Member | Area |
|---|---|
| Nathaniel Hickling | Backend base + authentication |
| Kevin Napoles Paneque | Frontend base + auth pages |
| Halvin Silva Mayes | Animals (API + pages) |
| Juan Felipe Montero Cortes | Azure + weights / growth |

## Folders

```
/client   React frontend (Vite, React Router, Bootstrap, Recharts)
/server   Express REST API (Node.js, Prisma, JWT)
```

## How we work

1. Never push straight to `main`.
2. Make a branch for each task: `feature/<short-name>` (example: `feature/auth-login`).
3. Open a pull request when the task is done.
4. **At least 1 other member must review and approve it before it is merged.**
5. Move your card on the GitHub Projects board: To do → In progress → In review → Done.
6. Never commit `.env` files or passwords. Use `.env.example` to show which variables are needed.

## Running the project

### API (`/server`)

Needs Node.js 20 or newer.

```bash
cd server
npm install
cp .env.example .env      # then fill in DATABASE_URL and JWT_SECRET
npx prisma generate
npm run dev               # starts the API on http://localhost:3000
npm test                  # runs the unit tests
```

Check it is running: `GET http://localhost:3000/api/health`.

### Frontend

Use Node.js 20.19+ (20.x) or 22.12+. From the repository root:

```sh
cd client
npm ci
npm run dev
```

Open the URL printed by Vite. The dev and preview servers forward `/api` to
`http://localhost:3000`. Run an API with the auth endpoints separately. To use
another API, copy `client/.env.example` to `client/.env.local` and set
`API_PROXY_TARGET`.

Run `npm run build` from `client` to produce `client/dist`. When serving the
built app, route `/api/*` to Express and serve `index.html` for client routes
such as `/herd/123`.

Login and registration verify the session through `GET /api/auth/me`. The
browser keeps the JWT for the current tab, including reloads. To call an
authenticated endpoint from a component, get `request` from `useAuth()` and
pass a path relative to `/api`, such as `request('/auth/me')`.

The navigation includes Dashboard, Herd, and Health. Animal detail pages use
`/herd/:animalId`. Herd, Animal detail, and Health are ready for their feature
implementations.
