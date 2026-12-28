# Деплой CITY TYCOON 3D на проверенные бесплатные сервисы

## 1. Сервер комнат (`server/relay.mjs`) → Render.com
1. Залейте проект в свой репозиторий на **GitHub** (`git remote add origin ...` и `git push -u origin main`).
2. Зайдите на **https://render.com** (вход через GitHub, карта не нужна).
3. Нажмите **New → Blueprint** (или **New → Web Service**) и выберите свой репозиторий.
   - Render автоматически подхватит файл `render.yaml`:
     - Build Command: `npm install ws`
     - Start Command: `node server/relay.mjs`
     - Plan: `Free`
4. После запуска скопируйте адрес сервиса вида `https://city-tycoon-3d-relay.onrender.com`.
5. Для игры он используется как WebSocket:
   `wss://city-tycoon-3d-relay.onrender.com`

## 2. Сайт игры (`dist/`) → Vercel.com
1. Зайдите на **https://vercel.com** (вход через GitHub, бесплатно).
2. Нажмите **Add New → Project** и выберите тот же репозиторий.
3. Vercel автоматически подхватит `vercel.json` (`npm run build`, папка `dist`).
4. Нажмите **Deploy** — через ~1 минуту получите готовый сайт вида `https://city-tycoon-3d.vercel.app`.

## 3. Подключение сайта к серверу комнат
1. Либо просто откройте игру и вставьте `wss://city-tycoon-3d-relay.onrender.com` в поле **«Адрес сервера»** (оно автоматически подставится во все ссылки-приглашения для друзей).
2. Либо замените `DEFAULT_RELAY_URL` в `src/multiplayer/p2pSession.ts` на ваш `wss://...` адрес, сделайте коммит и `git push` — Vercel сам пересоберёт сайт.

## Совет по трафику и сну бесплатного сервера
- Бесплатный тариф Render «засыпает» после 15 минут простоя и просыпается за ~20–30 секунд при первом заходе.
- Игровой трафик минимальный: передаются только маленькие JSON-сообщения ходов (несколько КБ за партию).
