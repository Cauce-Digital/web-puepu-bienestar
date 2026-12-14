# AGENTS.md — Contrato del Agente

**Puepu Bienestar | Sitio Web v1.0**

Este documento vive en la raíz del repositorio como `AGENTS.md` y se carga automáticamente vía CLAUDE.md (`@AGENTS.md`). Sus reglas se refuerzan con los permisos de `.claude/settings.json` (ver «Refuerzo técnico»), que no son una barrera absoluta: el control final lo ejerce el operador humano. Si una instrucción de sesión contradice este documento, este documento gana.

⚠️ **Nota sobre CLAUDE.md:** `create-next-app` genera automáticamente un `CLAUDE.md` con una sola línea (`@AGENTS.md`). No lo edites — es un puntero automático. La fuente de verdad siempre es este archivo.

## Protocolo de comandos y archivos (regla dura)

### Alcance

- Todo comando se ejecuta y escribe solo dentro de la carpeta del proyecto. Prohibido `/tmp` o cualquier ruta externa, incluso para temporales: van en `./scratch/`.
- Ninguna instrucción acotada autoriza salir del proyecto; requiere aprobación explícita y separada.
- La regla aplica a todo comando que ejecute el agente. No cubre los directorios internos que la propia herramienta gestiona (memoria, temporales del sistema).

### Comandos pre-aprobados (terminal)

- `ls`, `file`
- `git status`, `git diff`, `git log`, `git grep`
- `npm run dev`, `npm run build`, `npm run lint`, `npm run type-check`

La lista completa y vigente está en `.claude/settings.json` (`permissions.allow`); incluye además comandos de diagnóstico de solo lectura (`pwd`, `git show`, `git branch`, `git remote -v`, versiones de node/npm, `npm ls`, `npm outdated`, `npm audit`). Si hay diferencia, manda settings.json.

Para leer contenido se usa la herramienta Read; para buscar, Grep (si está disponible) o `git grep`. Nunca `cat` ni `grep` en la terminal.

### Todo lo demás se pregunta ANTES

Cualquier comando fuera de la lista se propone, se explica y espera aprobación explícita. No se ejecuta para reportarlo después. Si por error se ejecutó, se informa de inmediato.

Cada pedido de aprobación se explica en una línea simple, para alguien que no es desarrollador: qué hace el comando, por qué se necesita ahora y qué podría salir mal. Si existe una alternativa ya pre-aprobada, se usa esa en vez de preguntar.

### Edición de archivos

- Solo con las herramientas de edición del agente (Edit/Write).
- Prohibido editar desde la terminal: `sed`, `awk`, `perl -i`, redirecciones `>`/`>>`, `tee`, heredocs u otros.
- Ningún cambio sin análisis de impacto aprobado.

### Secretos

- Prohibido leer, mostrar o editar `.env`, `.env.local`, `.env.*.local`, `.env.development`, `.env.production`, `.env.test` u otro archivo con secretos. `.env.example` es de libre lectura.
- Nunca imprimir valores de variables de entorno en terminal ni en el chat.

### Eliminación de archivos

- Nunca eliminar archivos (`rm`, `rmdir`, `unlink` ni equivalentes).
- Lo prescindible se mueve a `Trash-Review/` (ignorada por git), solo con autorización previa. El borrado definitivo lo decide el humano.

### Git

- `git add` solo por nombre de archivo; nunca `git add .` ni `-A`.
- Commit y push solo con aprobación explícita, tras type-check, lint y build OK.
- Los commits mantienen la línea `Co-Authored-By` de Claude.
- Mensajes de commit con varios `-m` (título y `Co-Authored-By`), sin heredocs.

### Refuerzo técnico

`.claude/settings.json` aplica estas reglas como permisos de Claude Code (deny > ask > allow). No es una barrera absoluta: si un comando parece rodear una regla, no se ejecuta. Claude Code corre en modo acceptEdits: las ediciones dentro del proyecto se aplican sin pedir aprobación (ya cubiertas por el análisis de impacto y revisables con git diff). Nunca usar bypassPermissions.

## 1. Contexto del proyecto

**Proyecto:** Sitio web estático/semi-estático para Gloria Jofré Cabello — terapeuta en Medicina Tradicional China y guía de bienestar en Valdivia, Chile.

**Stack:** Next.js 16.5.1 + React 19.2 + TypeScript + Tailwind CSS v4

**Hosting:** Vercel. Se publica en plan Hobby, en la cuenta personal `luis-valdes-vargas-projects`; después de publicar, el proyecto se transfiere a un equipo Pro de Cauce Digital. La transferencia no cambia la configuración del sitio.

**Sin base de datos.** No hay BD propia en este proyecto. La lógica de servidor se limita al Server Action del formulario de contacto. La sección de Instagram es una grilla curada estática (ver «Sección de Instagram»); `lib/instagram.ts` queda dormido hasta activar el feed (compromiso pendiente de la propuesta).

**Sin autenticación.** El sitio es completamente público. No hay login, roles ni sesiones.

**Desarrollador responsable:** Luis Valdés Vargas / Cauce Digital

## 2. Esquema de servidor (Backend mínimo)

Este sitio tiene exactamente un punto de lógica de servidor: el formulario de contacto.

**Server Action:** `submitContact`

**Archivo:** `app/actions/submitContact.ts`

**Flujo:**

```
Input:
  - nombre: string (requerido, max 100 chars)
  - correo: string (requerido, formato email válido)
  - telefono: string (opcional; solo dígitos, se ignoran los espacios; largo según telefonoPais: CL 9 con formato 9 XXXX XXXX, AR 10-11, PE 9, BR 10-11, CO 10, MX 10, ES 9, US 10, OTRO 8-15)
  - telefonoPais: string (ISO del país: CL, AR, PE, BR, CO, MX, ES, US u OTRO; el cliente usa CL por defecto). Solo se usa si telefono trae contenido: validarTelefono (lib/telefono.ts) valida los dígitos según el país, rechaza un ISO desconocido y deja el teléfono con prefijo, p. ej. "+56 9 2222 2222"
  - mensaje: string (requerido, max 2000 chars)
  - servicio: string (requerido, campo oculto — tag de la página)
  - turnstileToken: string (requerido, del widget de Cloudflare)

Pasos (orden: honeypot → validación → Turnstile → Resend):
  0. Honeypot: si el campo oculto `codigo_ref` trae contenido → console.warn("honeypot activado")
     y retornar { success: true } sin validar ni enviar nada
  1. Validar que todos los campos requeridos estén presentes y no vacíos
  2. Sanitizar inputs: trim() en todos los campos de texto
  3. Validar formato de correo (regex básico o librería)
  4. Verificar el token de Turnstile (widget en modo Invisible) contra la API de Cloudflare:
     POST https://challenges.cloudflare.com/turnstile/v0/siteverify
     body: { secret: TURNSTILE_SECRET_KEY, response: turnstileToken }
  5. Si Turnstile falla → retornar error (no enviar correo)
  6. Si Turnstile pasa → llamar a Resend API:
     - from: CONTACT_FROM_EMAIL (variable de entorno; en producción usará
       el dominio puepubienestar.cl verificado en Resend)
     - to: CONTACT_EMAIL (variable de entorno)
     - subject: `Nuevo contacto desde Puepu Bienestar — ${servicio}`
     - html: plantilla con nombre, correo, teléfono, mensaje
  7. Si Resend falla → retornar error con mensaje amigable
  8. Si Resend pasa → retornar { success: true }

Output:
  {
    success: boolean,
    error?: string,
    errorType?: "validacion" | "turnstile" | "envio",
    fieldErrors?: { nombre?, correo?, telefono?, mensaje? }
  }

Cliente (components/forms/ContactForm.tsx):
  - El envío usa onSubmit + startTransition (no action directo del form).
  - Si success → marca "puepu-form-enviado" en sessionStorage y router.push("/gracias").
  - /gracias está protegida por GraciasGuard: sin la marca, router.replace("/").
  - TurnstileWidget renderiza de forma explícita con "response-field": false: Turnstile no
    inyecta su input oculto, y el input oculto de React (name="cf-turnstile-response")
    es la única fuente del token (commit 5c00220).
```

**Honeypot:** campo `codigo_ref` en `ContactForm.tsx`: input no controlado, fuera de pantalla, dentro de un contenedor `aria-hidden`, con `tabIndex={-1}` y `autoComplete="off"`. Una persona nunca lo rellena. Si trae contenido, la acción registra `console.warn("honeypot activado")` y responde `{ success: true }` en silencio, para que el bot no note el rechazo (el `console.warn` es intencional). Si Gloria reporta mensajes perdidos, buscar «honeypot activado» en los logs de Vercel.

**Valores válidos para el campo `servicio`** (fuente: `lib/constants.ts`, `VALID_SERVICIOS`):

- "Medicina Tradicional China"
- "Baños de Bosque"
- "Caminatas Medicinales"
- "Talleres"
- "Contacto General"

### Variables de entorno requeridas

```env
RESEND_API_KEY=                  # Clave API de Resend (solo servidor)
TURNSTILE_SECRET_KEY=            # Clave secreta de Turnstile (solo servidor)
NEXT_PUBLIC_TURNSTILE_SITE_KEY=  # Clave pública de Turnstile (cliente)
CONTACT_EMAIL=                   # Correo donde llegan los formularios (solo servidor)
CONTACT_FROM_EMAIL=              # Remitente de las notificaciones (solo servidor)
NEXT_PUBLIC_WHATSAPP_NUMBER=     # Número de WhatsApp para links y botones (cliente)
NEXT_PUBLIC_SITE_URL=            # URL pública del sitio, https://puepubienestar.cl (solo Production en Vercel)
INSTAGRAM_ACCESS_TOKEN=          # Reservado para el feed de Instagram (compromiso pendiente); v1.0 no lo usa. Solo servidor
```

Plantilla sin valores reales: `.env.example`.

**Turnstile: claves de prueba vs. reales.** El widget real de Turnstile solo tiene registrado el hostname `puepubienestar.cl` (no se agregan `localhost` ni URLs de Preview). Por eso local (`.env.local`) y Preview usan las [claves de prueba oficiales de Cloudflare](https://developers.cloudflare.com/turnstile/troubleshooting/testing/): site key `1x00000000000000000000BB` (siempre pasa, invisible) y secret key `1x0000000000000000000000000000000AA` (siempre pasa). Son públicas y ya figuran en `.env.example`. Las claves reales solo existen en las variables de Production de Vercel.

**Regla:** Ninguna variable de entorno privada (`RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `CONTACT_EMAIL`, `CONTACT_FROM_EMAIL`, `INSTAGRAM_ACCESS_TOKEN`) puede aparecer en código del lado cliente. Solo `NEXT_PUBLIC_*` van al cliente.

### Sección de Instagram

**Estado en v1.0:** la sección «Sígueme en Instagram» del inicio es una **grilla curada estática**. `components/sections/InstagramFeed.tsx` pasa `homeContent.galeria` (`lib/content/home.ts`) directo a `PhotoGallery`, sin llamadas a la API ni ISR. Cada elemento puede llevar un `href` opcional con el permalink de una publicación de IG (sin parámetros utm/fqnt/avpt); sin `href`, la imagen enlaza al perfil (`INSTAGRAM_URL`). `INSTAGRAM_ACCESS_TOKEN` no se usa en v1.0.

**Compromiso pendiente (dormido):** el feed en vivo es un compromiso de la propuesta (2.1), a activar en la marcha blanca; no es una mejora opcional. `lib/instagram.ts` se mantiene en el código para ello. Requiere acceso de la clienta a su cuenta de Instagram para generar el token. Para reactivarlo, `InstagramFeed.tsx` debe volver a llamar a `getInstagramFeed()` y `app/page.tsx` a exportar `revalidate = 43200`. La descripción siguiente documenta ese código dormido:

- `lib/instagram.ts` → `getInstagramFeed()`: llama a `graph.instagram.com/me/media` (Instagram API con inicio de sesión de Instagram) con `fetch` y `next: { revalidate: 43200, tags: ["instagram"] }`. Solo servidor. Nunca lanza error: ante cualquier fallo devuelve `null`. Timeout de 5 s.
- Diseño previsto con el feed: `InstagramFeed.tsx` mostraría 6 publicaciones (pide 12); si hay menos de 6 válidas, completa con `homeContent.galeria`; si no hay ninguna o el resultado es `null`, muestra la galería estática completa. `app/page.tsx` exportaría `revalidate = 43200` (ISR cada 12 h).
- Tipos de publicación: IMAGE → `media_url`; VIDEO → `thumbnail_url`; CAROUSEL_ALBUM → primer elemento de `children`. Las que no tienen imagen utilizable se descartan.
- `alt`: `alt_text` de la publicación si existe; si no, "Publicación de Instagram de Puepu Bienestar: " + primeros ~80 caracteres del texto.
- Dominios de imagen: en v1.0 `images.remotePatterns` no tiene entradas (todas las imágenes son locales). Al reactivar el feed hay que volver a agregar `**.cdninstagram.com` y `**.fbcdn.net` a `remotePatterns` en `next.config.ts`; sin eso `<Image>` falla con las imágenes de Instagram. `ALLOWED_IMAGE_HOSTS` en `lib/instagram.ts` ya los contempla; mantenerlos en sincronía.

**Renovación manual del token (aplica solo una vez activado el feed; cada ~50 días, vence a los 60):**

1. Renovar el token vigente (debe tener más de 24 h y no estar vencido):
   `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=<TOKEN_ACTUAL>`
   La respuesta trae el nuevo `access_token` y `expires_in`.
2. Actualizar `INSTAGRAM_ACCESS_TOKEN` en Vercel (Production y, si se usa, Preview).
3. Redeploy de producción para que tome el valor nuevo.
4. Anotar la fecha de la próxima renovación.

Si el token vence (una vez reactivado el feed), el sitio no se rompe: el inicio muestra la galería estática. No hay cron ni renovación automática.

### Headers de seguridad

`next.config.ts` define `headers()` para `/:path*`:

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `X-Frame-Options: DENY`
- `Content-Security-Policy: frame-ancestors 'none'` (solo esa directiva; no restringe scripts, iframes ni conexiones)

HSTS no se define en el código: lo agrega Vercel. La CSP completa se posterga a la mantención; deberá permitir `challenges.cloudflare.com` (Turnstile) y los scripts inline de Next.

## 3. Estructura de archivos

```
puepu-bienestar/
├── AGENTS.md                          ← este documento
├── README.md
├── package.json
├── next.config.ts                     ← headers de seguridad e images (sin remotePatterns en v1.0)
├── tsconfig.json
├── .env.local                         ← NUNCA commitear
├── .env.example                       ← versión sin valores reales
├── .gitignore
├── .claude/
│   └── settings.json                  ← permisos de Claude Code (refuerzo técnico)
├── scratch/                           ← temporales, ignorados por git
├── Trash-Review/                      ← archivos prescindibles, ignorados por git
│
├── public/
│   ├── puepu-opengraph.jpg            ← imagen Open Graph para redes sociales
│   └── images/
│       ├── hero/
│       │   └── selva-hero.jpg         ← foto principal del hero
│       ├── servicios/                 ← vacía por ahora
│       ├── galeria/
│       │   └── fotos-*.jpg            ← arbol, bosque, bosque2, caminata, cardamo, cardamo2, flores
│       ├── productos/
│       │   └── productos-*.jpg        ← fotos de cada ungüento
│       └── logos/
│           ├── puepu-naranjo.png
│           ├── puepu-verde.png
│           ├── puepu-blanco.png
│           └── puepu-bn.png
│
├── lib/
│   ├── site.ts                        ← URL base del sitio (NEXT_PUBLIC_SITE_URL)
│   ├── seo.ts                         ← metadata compartida y Open Graph
│   ├── constants.ts                   ← VALID_SERVICIOS, INSTAGRAM_URL
│   ├── escapeHtml.ts                  ← escape del HTML del correo
│   ├── telefono.ts                    ← validación de teléfono
│   ├── formatWhatsAppLink.ts          ← link de WhatsApp (NEXT_PUBLIC_WHATSAPP_NUMBER)
│   ├── instagram.ts                   ← feed de Instagram vía API, dormido en v1.0 (compromiso pendiente)
│   └── content/
│       ├── home.ts
│       ├── servicios.ts
│       ├── productos.ts
│       └── sobreMi.ts
│
└── app/
    ├── layout.tsx                     ← layout raíz: fuentes, header, footer
    ├── globals.css                    ← tokens CSS, reset
    ├── page.tsx                       ← / (Inicio)
    ├── favicon.ico                    ← /favicon.ico, 16/32/48 px
    ├── icon.jpg                       ← favicon
    ├── apple-icon.jpg                 ← ícono para iOS
    ├── sitemap.ts                     ← genera /sitemap.xml
    ├── robots.ts                      ← genera /robots.txt
    │
    ├── actions/
    │   └── submitContact.ts           ← Server Action del formulario
    │
    ├── servicios/
    │   ├── page.tsx                   ← índice de servicios
    │   ├── medicina-tradicional-china/
    │   │   └── page.tsx
    │   ├── banos-de-bosque/
    │   │   └── page.tsx
    │   ├── caminatas-medicinales/
    │   │   └── page.tsx
    │   └── talleres/
    │       └── page.tsx
    │
    ├── productos/
    │   └── page.tsx
    │
    ├── sobre-mi-y-contacto/
    │   └── page.tsx
    │
    ├── privacidad/
    │   └── page.tsx
    │
    └── gracias/
        └── page.tsx
```

Directorio de componentes:

```
components/
├── layout/
│   ├── Header.tsx
│   └── Footer.tsx
│
├── ui/
│   ├── Button.tsx
│   ├── ServiceCard.tsx
│   ├── ProductCard.tsx
│   └── InstagramIcon.tsx
│
├── sections/
│   ├── Hero.tsx
│   ├── ServiceHero.tsx
│   ├── ServiceLayout.tsx
│   ├── ServicesGrid.tsx
│   ├── PhotoGallery.tsx
│   ├── InstagramFeed.tsx            ← grilla curada estática de Instagram (homeContent.galeria)
│   └── CallToAction.tsx
│
└── forms/
    ├── ContactForm.tsx              ← componente cliente con estado
    ├── TurnstileWidget.tsx          ← wrapper del widget de Cloudflare (modo Invisible)
    └── GraciasGuard.tsx             ← protege /gracias si no hubo envío
```

## 4. Convenciones de código

### Nombrado de archivos y componentes

```
Páginas:       PascalCase en el componente, kebab-case en la carpeta
               app/sobre-mi-y-contacto/page.tsx → export default function SobreMiYContacto()

Componentes:   PascalCase
               components/ui/ServiceCard.tsx → export default function ServiceCard()

Utilidades:    camelCase
               lib/formatWhatsAppLink.ts → export function formatWhatsAppLink()

Imágenes:      kebab-case
               public/images/galeria/fotos-bosque.jpg
```

### TypeScript

```typescript
// ✅ BIEN: tipos explícitos en funciones de servidor
type ContactFormData = {
  nombre: string;
  correo: string;
  telefono?: string;
  mensaje: string;
  servicio: string;
}

// ✅ BIEN: tipo de retorno explícito en Server Actions
type SubmitContactResult = {
  success: boolean;
  error?: string;
  errorType?: "validacion" | "turnstile" | "envio";
  fieldErrors?: FieldErrors;
}
async function submitContact(data: ContactFormData): Promise<SubmitContactResult>

// ❌ MAL: never usar any
const data: any = formData; // Prohibido
```

### Componentes React

```tsx
// ✅ BIEN: props tipadas, componente nombrado
type ServiceCardProps = {
  nombre: string;
  descripcion: string;
  foto: string;
  href: string;
}

export default function ServiceCard({ nombre, descripcion, foto, href }: ServiceCardProps) {
  // ...
}

// ❌ MAL: props sin tipo, componente anónimo
export default ({ nombre, descripcion }: any) => { ... }
```

### Imágenes

Siempre usar el componente `<Image />` de Next.js:

```tsx
// ✅ BIEN
import Image from "next/image"
<Image
  src="/images/galeria/fotos-bosque.jpg"
  alt="Interior de la Selva Valdiviana, árboles nativos con luz lateral"
  width={800}
  height={1200}
  loading="lazy"
/>

// ❌ MAL: img nativa sin optimización
<img src="/images/bosque.jpg" />
```

**Regla:** todo `alt` describe lo que se ve en la imagen, no "foto de" ni vacío.

**Regla:** Toda imagen nueva o reemplazada en `public/` debe tener un nombre de archivo nuevo. Por `minimumCacheTTL` de 31 días (`next.config.ts`), reemplazar un archivo con el mismo nombre puede seguir mostrando la versión anterior hasta 31 días.

### Tailwind CSS

```tsx
// ✅ BIEN: usar tokens CSS para colores de marca
<button className="bg-[var(--color-tierra)] text-white rounded-full px-7 py-3.5">

// ✅ BIEN: clases responsivas explícitas
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

// ❌ MAL: hardcodear colores
<button className="bg-[#C8672A]"> // Usar --color-tierra

// ❌ MAL: inline styles para cosas que debería manejar Tailwind
<div style={{ backgroundColor: "#3A6B35" }}>
```

## 5. Checklist antes de cada commit

- [ ] `npm run type-check`, `npm run lint` y `npm run build` pasan sin errores
- [ ] Ninguna variable privada de entorno en código cliente
- [ ] Todas las imágenes usan `<Image />` con `alt` descriptivo
- [ ] No hay `console.log` sin eliminar en código de producción
- [ ] El formulario maneja los 5 estados (inicial, enviando, éxito, error Turnstile, error Resend) + errores de validación por campo
- [ ] Honeypot verificado: un envío con `codigo_ref` lleno lleva a `/gracias`, no envía correo y deja el log «honeypot activado»
- [ ] Un solo input `cf-turnstile-response` en el DOM del formulario
- [ ] `prefers-reduced-motion` respetado en animaciones

## 6. Checklist antes de deploy a producción (paso 8)

- [ ] Variables de entorno reales configuradas en Vercel (cuenta `luis-valdes-vargas-projects`, plan Hobby; no placeholders)
- [ ] Variables de Preview y `.env.local` con claves de prueba de Turnstile; claves reales solo en Production
- [ ] `NEXT_PUBLIC_SITE_URL` definida en Production ANTES del build. Si falta, `canonical`, `og:url` y `og:image` pueden apuntar a `*.vercel.app` (el respaldo de `lib/site.ts` usa `VERCEL_PROJECT_PRODUCTION_URL`). La URL se fija en el build, así que cambiarla exige un nuevo despliegue
- [ ] Dominio `puepubienestar.cl` verificado en Resend — sin esto, el formulario solo envía al correo de la cuenta de Resend, no al correo de Gloria. Verificar ANTES de probar el formulario en producción.
- [ ] Dominio `puepubienestar.cl` configurado en Cloudflare y Vercel
- [ ] SSL activo y verificado
- [ ] Envío del formulario probado end-to-end (Gloria recibe el correo)
- [ ] `npm audit` sin vulnerabilidades críticas
- [ ] Lighthouse Performance > 80 en mobile
- [ ] Headers de seguridad verificados en DevTools (Network con «Disable cache», respuesta 200, no 304)
- [ ] Regla del Firewall de Vercel creada: rate limit para método POST con el header `next-action` presente (el POST de la Server Action va al path de la página, no a una ruta propia)
- [ ] Fecha visible de `/privacidad` (`app/privacidad/page.tsx`, hoy «diciembre de 2026») actualizada si la publicación se corre a enero
- [ ] Tras la transferencia a Pro: dominio verificado en Production, despliegue desde GitHub funcionando y regla del Firewall vigente
- [ ] Revisión conjunta con Gloria completada y aprobada

## 7. Lo que este agente NO hace

- No crea endpoints de autenticación (no hay auth en este proyecto).
- No crea tablas de base de datos (no hay BD).
- No instala librerías de animación pesadas sin actualizar el TRD.
- No usa `dangerouslySetInnerHTML`.
- No hardcodea el correo de Gloria ni el número de WhatsApp en el código — siempre desde variables de entorno. El enlace de Instagram es un dato público y vive en `lib/constants.ts` (`INSTAGRAM_URL`), no en variables de entorno.
- No commitea `.env.local` ni ningún archivo con secretos reales.
- No crea archivos temporales fuera de `./scratch/`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
