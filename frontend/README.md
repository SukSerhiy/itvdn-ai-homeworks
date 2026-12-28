# Dev Radar

Для локального запуску з кореня репозиторію використовуйте Node.js 24 і npm 11.

```sh
cd frontend
npm ci
npm run dev
```

Відкрийте адресу, яку виведе Vite (зазвичай http://127.0.0.1:5173).

## Перевірки

Виконуйте у каталозі `frontend`.

- `npm run lint` — ESLint.
- `npm run typecheck` — TypeScript у строгому режимі.
- `npm test` — тести навігації у Vitest.
- `npm run build` — перевірка типів і збірка у `dist/`.

Для реєстрації та приватних сторінок запустіть [API і PostgreSQL](../backend/README.md). Каталог, порівняння й моніторинг поки містять заглушки. Для прямого переходу до scoped-пакета кодуйте назву як один сегмент URL, наприклад `/packages/%40tanstack%2Freact-query`. Для публікації налаштуйте сервер повертати `index.html` для клієнтських маршрутів.
