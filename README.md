# Puepu Bienestar — Sitio web

Sitio web de Puepu Bienestar (Gloria Jofré Cabello), desarrollado por Cauce Digital.

## Stack

- Next.js 16 + React 19 + TypeScript
- Tailwind CSS v4
- Resend (envío del formulario de contacto)
- Cloudflare Turnstile (protección antispam del formulario)
- Vercel (cuenta Cauce Digital)

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # luego completar los valores
npm run dev                  # http://localhost:3000
```

## Scripts

| Comando              | Qué hace                         |
| -------------------- | -------------------------------- |
| `npm run dev`        | Servidor de desarrollo           |
| `npm run build`      | Build de producción              |
| `npm run lint`       | ESLint                           |
| `npm run type-check` | Verificación de tipos TypeScript |

## Variables de entorno

La lista completa está en `.env.example`. Nunca commitear `.env.local`.

## Sección de Instagram

En v1.0 la sección «Sígueme en Instagram» del inicio es una grilla curada estática: `components/sections/InstagramFeed.tsx` muestra `homeContent.galeria` (`lib/content/home.ts`). Cada imagen puede llevar un `href` opcional con el permalink de una publicación de @puepu_bienestar (sin parámetros utm/fqnt/avpt); sin `href`, enlaza al perfil. No hay llamadas a la API ni variables de entorno asociadas.

`lib/instagram.ts` (feed vía API de Instagram con `INSTAGRAM_ACCESS_TOKEN`) queda dormido en el código para una mejora futura; requiere acceso de la clienta a su cuenta de Instagram.

### Renovación manual del token (aplica solo a la mejora futura)

Solo corresponde si se reactiva el feed vía API. El token de larga duración vence a los 60 días. En cada mantención:

1. Renovar el token vigente (debe tener más de 24 h y no estar vencido):

   ```
   GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=<TOKEN_ACTUAL>
   ```

   La respuesta trae el nuevo `access_token` y `expires_in` (segundos).
2. Reemplazar `INSTAGRAM_ACCESS_TOKEN` en Vercel → Settings → Environment Variables (Production y, si se usa, Preview).
3. Hacer redeploy de producción para que tome el nuevo valor.
4. Anotar la fecha de la próxima renovación.

Si el token vence, el sitio no se rompe: vuelve a la galería estática hasta renovarlo. Un token vencido no se puede renovar; hay que generar uno nuevo desde la app de Meta.

## Ramas

- `develop` → preview en Vercel
- `main` → producción

## Agentes de IA

Las reglas de trabajo para agentes viven en `AGENTS.md` y se refuerzan con `.claude/settings.json`.
