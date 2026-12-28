# Перевірка npm Registry перед реалізацією 003

28 грудня 2026 року виконано GET-запити до https://registry.npmjs.org без авторизації.

| Шлях | HTTP | Спостереження |
| --- | --- | --- |
| `/-/v1/search?text=react&size=2&from=0` | 200 | objects містить react і react-is, total 583294 |
| `/react` | 200 | dist-tags.latest 19.3.1, time для цієї версії 2026-10-14T16:47:15.290Z |
| `/@reduxjs%2Ftoolkit` | 200 | @reduxjs/toolkit, latest 2.17.0, time 2026-12-22T23:04:49.942Z |
| `/dev-radar-absent-8df419c71` | 404 | error «Not found» |

Обидва записи versions[latest] містили description, license, homepage та repository.
Лише toolkit містив dependencies. Поле deprecated в обох версіях відсутнє.
Версії та кількість результатів можуть змінитися. Ліміти запитів не перевірялися.
