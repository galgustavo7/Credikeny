# Créditos Pollos Keny

<div align="center">
  <img src="docs/credikeny-mobile-preview.png" alt="Vista previa de Créditos Pollos Keny" width="390">
</div>

**Créditos Pollos Keny** es una aplicación web progresiva para gestionar líneas de crédito destinadas a emprendedores avícolas y porcícolas. Permite administrar solicitudes de crédito, usuarios, pagos, facturación PDF, tesorería y seguimiento de las operaciones desde una interfaz moderna y adaptable.

## Funcionalidades

- Solicitud y administración de líneas de crédito para pollo y cerdo.
- Tres perfiles de usuario: emprendedor, administrador y superadministrador.
- Inicio de sesión con correo y contraseña o Google.
- Verificación de correo electrónico y recuperación de contraseña.
- Seguimiento de estados: en revisión, aprobado, pagado y rechazado.
- Registro de pagos por transferencia, efectivo, depósito o USDC.
- Generación y descarga de facturas y contratos en PDF.
- Panel administrativo con métricas, usuarios y movimientos de tesorería.
- Portal para emprendedores con información de créditos, cuotas y documentos.
- Tema claro y oscuro.
- Diseño adaptable para dispositivos móviles y de escritorio.
- Compatibilidad como aplicación instalable PWA y detección de modo sin conexión.

## Tecnologías utilizadas

### Frontend

| Tecnología | Uso |
| --- | --- |
| React 19 | Construcción de la interfaz y componentes interactivos |
| TypeScript | Tipado estático y mantenimiento del código |
| Vite 8 | Desarrollo local y empaquetado de producción |
| Tailwind CSS 4 | Sistema de estilos responsivos |
| Lucide React | Iconografía de la interfaz |
| Motion | Animaciones y transiciones |

### Backend y servicios

| Tecnología | Uso |
| --- | --- |
| Node.js | Entorno de ejecución del servidor |
| Express | API HTTP y entrega de la aplicación |
| Firebase Authentication | Inicio de sesión con Google |
| Firebase Firestore | Sincronización y almacenamiento de datos de usuarios |
| Firebase Admin | Validación de sesiones administrativas |
| JSON Web Tokens | Autenticación y sesiones de API |
| bcryptjs | Protección de contraseñas |
| PDFKit | Generación de facturas y documentos PDF |
| AES-256-GCM | Cifrado de datos personales sensibles |

### Aplicación web progresiva

| Tecnología | Uso |
| --- | --- |
| vite-plugin-pwa | Registro y configuración del Service Worker |
| Workbox | Caché de recursos y soporte offline |
| Web App Manifest | Instalación en Android y escritorio |

## Arquitectura

El proyecto usa una aplicación React como frontend y un servidor Express que ofrece la API bajo `/api`. Los datos de negocio se almacenan en la base de datos local de la aplicación y los usuarios pueden sincronizarse con Firebase Firestore. Firebase Authentication administra el acceso con Google, mientras que JWT protege las rutas privadas de la API.

```text
src/
├── components/       Interfaces de autenticación, portal y administración
├── context/          Estado de autenticación y tema
├── hooks/            Integraciones PWA y utilidades React
├── lib/              API, Firebase y funciones de formato
├── server/           Rutas, autenticación, base de datos y PDFs
├── types/            Definiciones compartidas de TypeScript
└── assets/           Recursos gráficos de la aplicación
```

## Requisitos

- Node.js 20 o superior
- npm o Bun
- Cuenta y proyecto de Firebase, si se utilizará autenticación con Google
- Llave segura para cifrado de datos y firma de JWT

## Instalación

```bash
git clone https://github.com/galgustavo7/Credikeny.git
cd Credikeny
npm install
```

Copia el archivo de ejemplo de variables de entorno:

```bash
cp .env.example .env
```

Define al menos los siguientes valores:

```env
JWT_SECRET="genera-un-secreto-largo-y-aleatorio"
KENY_DATA_ENCRYPTION_KEY="genera-una-clave-de-32-bytes"
```

Para habilitar Firebase, conserva la configuración del proyecto en `firebase-applet-config.json` y configura los dominios autorizados y proveedores de inicio de sesión en Firebase Console.

## Ejecución

### Desarrollo

```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:3000`.

### Producción

```bash
npm run build
NODE_ENV=production npm start
```

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor Express con Vite y recarga de desarrollo |
| `npm run build` | Genera el frontend optimizado en `dist/` |
| `npm start` | Ejecuta la aplicación con Node.js |
| `npm run preview` | Previsualiza el resultado generado por Vite |
| `npm run lint` | Ejecuta la comprobación de tipos de TypeScript |

## Roles y permisos

- **EMPRENDEDOR:** consulta sus créditos, pagos, documentos y estado de cuenta.
- **ADMIN:** administra solicitudes, usuarios, pagos y facturación.
- **SUPER_ADMIN:** dispone de las funciones administrativas con permisos globales.

## Seguridad

- Contraseñas cifradas con bcrypt.
- Tokens JWT con expiración.
- Validación de roles en los endpoints administrativos.
- Cifrado AES-256-GCM para datos personales sensibles.
- Índices ciegos y mecanismos de verificación para búsqueda segura de información protegida.
- Separación de rutas públicas y autenticadas.

> Utiliza secretos exclusivos en producción y nunca publiques claves privadas, tokens o contraseñas en el repositorio.

## API principal

El backend expone servicios bajo `/api`, incluyendo autenticación, registro de usuarios, créditos, pagos, facturas PDF y datos de tesorería. El estado básico del servidor puede consultarse en `GET /health`.
