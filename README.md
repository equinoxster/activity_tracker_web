# Training Calculator for the web

Review workouts from the [Android app](https://github.com/equinoxster/acticity_tracker_android) in a browser. The dashboard connects to your [Training Calculator server](https://github.com/equinoxster/activity_tracker_backend) using the same account as your phone.

- Browse workout history, inspect routes, and compare weekly training totals.
- Manage exercises and templates, record measurements, and browse progress photos.
- Review personal records and heart-rate data when available.
- With an admin account, manage users and review login attempts.

## Run locally

Use Node.js 22 with npm. First follow the server's [Docker Compose setup](https://github.com/equinoxster/activity_tracker_backend#deploying-with-docker-compose). You can skip the optional web build during server setup.

```bash
git clone https://github.com/equinoxster/activity_tracker_web.git
cd activity_tracker_web
npm ci
npm run dev
```

Open [localhost:9000](http://localhost:9000) and sign in with a server account. The development server forwards `/api` requests to `https://localhost:8443`. If login fails, check the server with `curl https://localhost:8443/api/health` from a machine that trusts its certificate.

If you started the Go server directly with its default HTTP settings, change the proxy target in [vite.config.js](vite.config.js) to `http://localhost:8080` for local development.

## How edits sync

The Vue 3 and Quasar interface keeps your dataset in a Pinia store. After two seconds without further edits, the store sends the dataset to `POST /api/sync` and reloads the merged result. Each record carries an update time, and deletion markers let other devices remove deleted records. Keep device clocks accurate and wait for **Synced** before closing the page.

See the [dataset store](src/stores/dataset.ts) and the [server's sync contract](https://github.com/equinoxster/activity_tracker_backend/blob/main/docs/sync-contract.md) for implementation details.

## Check and build

```bash
npm run typecheck
npm test
npm run build
```

Vite writes the production site to `dist/`. To serve it alongside the API, copy the contents into the backend's `webapp-dist/` directory. With both repositories cloned side by side under their GitHub names, run the following from the web repository.

```bash
mkdir -p ../activity_tracker_backend/webapp-dist
cp -R dist/. ../activity_tracker_backend/webapp-dist/
```

The default Compose setup mounts this directory into the Go server. Open `https://<server-host>:8443/` in a browser that trusts the server certificate. Production requests use the same origin as the page.

## License

[MIT](LICENSE)
