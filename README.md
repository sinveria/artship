# ArtShip

ArtShip — веб-приложение для публикации и сохранения визуального контента.

Проект запускается через Docker Compose. Ручной запуск frontend и backend на хостовой машине не используется.

## Требования

- Docker
- Docker Compose v2 (`docker compose`)

Проверить установку:

```bash
docker --version
docker compose version
```

## Запуск проекта

Все команды выполняются из корневой директории проекта, где находится `docker-compose.yml`.

Сборка образов и запуск всех сервисов:

```bash
docker compose up --build
```

Для запуска в фоновом режиме:

```bash
docker compose up --build -d
```

После запуска frontend будет доступен по адресу:

- http://localhost:5173

Backend и Swagger UI:

- API: http://localhost:8090
- Swagger UI: http://localhost:8090/swagger-ui.html

PostgreSQL доступен на порту `5432`.

## Сервисы

| Сервис | Назначение | Порт на хосте |
|---|---|---:|
| `frontend` | React + Vite | `5173` |
| `backend` | Spring Boot API | `8090` |
| `postgres` | PostgreSQL 17 | `5432` |

Frontend отправляет запросы к `/api` и `/uploads` через Vite proxy. Внутри Docker-сети запросы перенаправляются на `http://backend:8090`.

Backend подключается к PostgreSQL по адресу `postgres:5432`. Контейнер backend ожидает, пока PostgreSQL пройдёт healthcheck.

## Полезные команды

Посмотреть состояние контейнеров:

```bash
docker compose ps
```

Посмотреть логи всех сервисов:

```bash
docker compose logs -f
```

Посмотреть логи отдельного сервиса:

```bash
docker compose logs -f frontend
docker compose logs -f backend
docker compose logs -f postgres
```

Пересобрать и перезапустить сервисы после изменений Dockerfile или зависимостей:

```bash
docker compose up --build -d
```

Остановить контейнеры:

```bash
docker compose down
```

Остановить контейнеры и удалить volumes (включая данные PostgreSQL):

```bash
docker compose down -v
```

> **Внимание:** `docker compose down -v` удаляет volume базы данных `postgres-data`. Все сохранённые в локальной базе данные будут потеряны. Для обычной остановки проекта используйте `docker compose down`.

## Разработка frontend

Исходный код frontend подключён к контейнеру через bind mount:

```yaml
- ./frontend:/app
```

Поэтому изменения файлов в `frontend` подхватываются Vite автоматически. Для этого в контейнере включён polling.

Если менялись зависимости (`package.json` или `package-lock.json`), пересоберите frontend:

```bash
docker compose up --build -d frontend
```

## Данные и volumes

Docker Compose использует именованные volumes:

- `postgres-data` — данные PostgreSQL;
- `frontend-node-modules` — зависимости frontend внутри контейнера.

Обычная команда `docker compose down` не удаляет эти volumes, поэтому данные базы и установленные зависимости сохраняются между запусками.

## Примечания

- Для работы приложения запускайте весь стек через Docker Compose из корня проекта.
- Если frontend не открывается, проверьте состояние контейнеров командой `docker compose ps` и логи командой `docker compose logs -f frontend`.
- Если запросы к API не проходят, проверьте логи backend и PostgreSQL: `docker compose logs -f backend postgres`.
- Локальные пароли и настройки из `docker-compose.yml` предназначены для разработки. Не используйте их в production.
