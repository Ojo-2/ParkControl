# Guía de Arquitectura y Reglas — ParkControl

## 1. Stack y Estructura Real del Proyecto
- **Backend (`backend/`):** Node.js + Express (ES Modules), sin dependencias externas innecesarias. Pruebas nativas con `node:test`.
- **Persistencia (`backend/src/data/`):** El sistema guarda y lee todo directamente en `backend/src/data/datosDemo.json` mediante `backend/src/data/almacenamiento.js`. No existe un `datos.json` separado.
- **Lógica de negocio (`backend/src/core/`):** Las reglas puras viven en `reglasNegocio.js` y `metricas.js` sin acoplarse a `req`/`res` ni a disco (principio de responsabilidad única).
- **Frontend (`frontend/`):** React + Vite + componentes propios de UI (`TextField`, `PasswordField`, `Button`, `Aviso`).

## 2. Comandos de Verificación
- Probar backend: `cd backend && npm test`
- Compilar frontend: `cd frontend && npm run build`

## 3. Reglas de Negocio Inquebrantables (Criterios de Evaluación)
1. **Integridad de espacios:** Prohibido registrar entrada si no hay cajones disponibles compatibles con el tipo de vehículo (`AUTOMOVIL`, `MOTOCICLETA`, `SUV`). Prohibido eliminar un cajón si tiene una estancia activa (`OCUPADO`).
2. **Integridad temporal y financiera:** Prohibido registrar fechas pasadas, salidas anteriores a la hora de entrada, cobros negativos o placas duplicadas con estancia activa simultánea.
3. **Seguridad (RNF-04) y Roles:** Roles válidos en mayúsculas: `ADMINISTRADOR`, `SUPERVISOR`, `CAJERO`. Las contraseñas deben almacenarse con hash seguro (`node:crypto` `scrypt` + salt), manteniendo compatibilidad migratoria si existen usuarios demo previos.
4. **Configuración Inicial (First-Run):** `POST /api/autenticacion/registro-inicial` solo permite crear un administrador cuando existen `0` usuarios activos con rol `ADMINISTRADOR`; de lo contrario responde HTTP `403`.

## 4. Protocolo de Trabajo para el Agente
- Antes de editar código, lista exactamente qué archivos vas a modificar y por qué.
- No modifiques estilos globales ni rompas las pantallas existentes de Caja, Tarifas, Administración o Reportes.
- Después de cualquier cambio, ejecuta las pruebas de backend y el build de frontend para confirmar que todo compila y pasa sin errores.