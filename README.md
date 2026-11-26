# Asiatruk — Backend de la página web

API en NestJS + Prisma + PostgreSQL de la tienda de repuestos de Asiatruk: catálogo (repuestos, categorías, marcas,
modelos), usuarios con verificación por correo y acceso con Google, panel de administración y sincronización
con el sistema de proformas.

El frontend está en el repositorio `pagina_asiatruck_Frontend`.

## Requisitos

- Node.js 20 o superior
- PostgreSQL

## Instalación

```bash
npm install                 # también genera el cliente de Prisma
cp .env.example .env        # y completa los valores
npx prisma migrate deploy   # crea o actualiza las tablas
npm run seed:admin          # crea el admin con ADMIN_EMAIL / ADMIN_PASSWORD
```

## Ejecución

```bash
npm run start:dev           # desarrollo (http://localhost:3000)
npm run build && npm run start:prod   # producción
```

> `nest start --watch` no recarga el `.env`: después de cambiarlo, reinicia el backend.

## Variables de entorno

Todas están documentadas en `.env.example`. Las principales:

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL |
| `JWT_SECRET` | Firma de las sesiones (obligatoria, larga y aleatoria) |
| `FRONTEND_URL` | Dirección del frontend permitida por CORS |
| `SMTP_*` | Correo para el código de verificación |
| `GOOGLE_CLIENT_ID` | Acceso con Google |
| `SYNC_API_KEY` / `PROFORMAS_SYNC_URL` | Sincronización con el sistema de proformas |

## Sincronización con el sistema de proformas

- Proformas → web: `POST /sincronizacion/repuestos`, protegido con el encabezado `x-clave-sincronizacion`
  (= `SYNC_API_KEY`).
- Web → proformas: al crear o editar un repuesto en el panel se envía a `PROFORMAS_SYNC_URL`. El stock solo lo
  cambia el kárdex del sistema de proformas.

## Pruebas

```bash
npm test
npm run test:e2e
```
