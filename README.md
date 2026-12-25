# Pulse Messenger

Стартовый проект Pulse: адаптивный интерфейс React + TypeScript, заготовка авторизации и сообщений через Supabase, PWA-манифест, service worker и конфигурация Capacitor для будущей Android-сборки.

## 1. Что нужно установить

- Node.js 20 или новее
- npm
- Для Android APK: Android Studio и Android SDK

## 2. Запуск проекта

```bash
npm install
cp .env.example .env
npm run dev
```

Открой адрес, который покажет Vite.

## 3. Подключение Supabase

1. Создай проект Supabase или используй свой существующий проект.
2. В панели Supabase открой **Project Settings → API**.
3. Скопируй Project URL и anon/public key в `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

4. Открой **SQL Editor** и выполни `supabase/schema.sql`, затем `supabase/002_security.sql`.
5. Перезапусти dev-сервер.

Никогда не помещай `service_role` key в браузерный `.env`, frontend или APK. Используй только anon/public key вместе с RLS-политиками.

## 4. Android

Когда веб-версия готова и Supabase настроен:

```bash
npm run android:add
npm run android:sync
npm run android:open
```

В Android Studio можно запустить приложение на эмуляторе или подключённом устройстве. Для сборки APK/AAB используй меню **Build → Generate Signed Bundle / APK**.

## 5. Важное о текущем состоянии

- Интерфейс и адаптивная раскладка уже работают в демонстрационном режиме.
- Реальная регистрация/вход включаются после настройки Supabase.
- SQL задаёт базовые таблицы и RLS-политики.
- Полноценные личные диалоги, создание групп, загрузка вложений, звонки, push-уведомления и управление контактами — следующие этапы разработки, не готовые функции текущего стартового пакета.
- Не используй реальные личные данные в тестовых чатах.

## Структура

- `src/App.tsx` — интерфейс и базовая логика
- `src/styles.css` — темы и адаптивный дизайн
- `src/lib/supabase.ts` — клиент Supabase
- `supabase/schema.sql` — схема БД и политики доступа
- `capacitor.config.ts` — конфигурация Android через Capacitor

## Деплой на Vercel
1. Загрузите проект в GitHub и импортируйте репозиторий в Vercel (или выполните `npx vercel --prod`).
2. Settings → Environment Variables: `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY`. Затем Redeploy.
3. Supabase → Authentication → URL Configuration: адрес Vercel в Site URL и Redirect URLs.
