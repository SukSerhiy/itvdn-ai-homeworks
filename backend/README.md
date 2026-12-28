# Dev Radar API

## Локальний запуск

Потрібні Node.js 24, npm 11, Docker Compose та OpenSSL. У каталозі backend/ створіть .env лише під час першого запуску. Збережіть пароль для наступних запусків з тим самим томом PostgreSQL.

```bash
if [ ! -e .env ]; then
  (umask 077
   password=$(openssl rand -hex 24) || exit 1
   printf 'POSTGRES_PASSWORD=%s\nDATABASE_URL=postgresql://postgres:%s@127.0.0.1:55432/radar\nAPP_ORIGIN=http://127.0.0.1:5173\nSMTP_HOST=127.0.0.1\nSMTP_PORT=1025\nMAIL_FROM=Dev Radar <no-reply@devradar.test>\n' "$password" "$password" > .env)
fi
docker compose -p dev-radar up -d --wait
npm ci
npm run generate
npm run migrate
npm run build
npm start
```

В іншому терміналі запустіть [frontend](../frontend/README.md). Vite передає запити /api до 127.0.0.1:3000. Відкривайте http://127.0.0.1:5173, оскільки сервер перевіряє точний Origin. Зупинити БД можна командою `docker compose -p dev-radar stop`.

## Сесії

POST-запити потребують application/json і дозволеного Origin. Сесія діє 24 години. У production задайте NODE_ENV=production та APP_ORIGIN з HTTPS без кінцевого слеша. Вебсервер має проксіювати /api до локального процесу NestJS. Ліміти входу й реєстрації діють окремо в пам’яті одного процесу (10 запитів на хвилину на IP для кожного маршруту). За проксі без налаштування довірених адрес клієнти ділять ліміт проксі.

| Метод | Шлях | Дані | Успіх |
|---|---|---|---|
| POST | /api/auth/register | name, email, password, confirmPassword | 201 |
| POST | /api/auth/confirm | token | 204 |
| POST | /api/auth/login | email, password | 204 і cookie |
| GET | /api/auth/me | Cookie сесії | 200 з name, email, expiresAt |
| POST | /api/auth/logout | Порожній JSON-об’єкт | 204 |

## Перевірки 002-authentication

На Node 24 і PostgreSQL 17 обидва застосунки пройшли npm run lint, npm run typecheck і npm run build. Команда npm test у frontend/ виконала 32 тести. У backend/ вона зібрала сервер і виконала тест політики пароля й інтеграційний тест із реальною БД. Для нього використовуйте локальну БД з міграціями. Тест створює користувача з випадковою адресою та видаляє його після перевірки.

Перевірено реєстрацію, валідацію, дубль email, хешування, невірний пароль, відхилення стороннього Origin, ліміт входу, доступ без сесії, повторний доступ, вихід і прострочення. У Chrome перевірено форми, перезавантаження, профіль, вихід у двох вкладках та гостьовий доступ до каталогу.


## Підтвердження реєстрації

Локально Mailpit перехоплює SMTP-листи. Відкрийте http://127.0.0.1:8025, виберіть лист Dev Radar і перейдіть за посиланням. Натисніть Confirm registration, потім увійдіть у застосунок. Посилання діє 24 години. Після завершення цього строку або помилки SMTP повторіть реєстрацію.

Для зовнішньої доставки в backend/.env налаштуйте SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM та доступний отримувачам HTTPS APP_ORIGIN. Для порту 465 використовується TLS, для 587 з обліковими даними — STARTTLS. Перезапустіть API. Не додавайте .env у Git.

Тест API підміняє поштову службу. Окремо в Chrome перевірено отримання листа в Mailpit, відмову у вході до підтвердження, активацію через посилання та успішний вхід.
