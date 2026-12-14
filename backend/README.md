# OrderSync — Backend FastAPI (Python)

Backend migrado desde `php/*.php` a **FastAPI**, manteniendo compatibilidad 1:1 con las rutas `/php/*_api.php`, sesiones por cookie, protección CSRF (`X-Requested-With: XMLHttpRequest`), roles (`usuario`, `empleado`, `admin`, `superadmin`) y la base de datos MySQL/MariaDB existente.

## Requisitos
- Python 3.11+
- MySQL / MariaDB con la base `ordersync` importada desde `SQL/`

## Instalación y ejecución local

```powershell
# 1. Crear entorno virtual e instalar dependencias
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

# 2. Configurar variables privadas
Copy-Item .env.example .env
# Edita .env con tus credenciales de MySQL, CODIGO_ADMIN, CODIGO_EMPLEADO y SECRET_KEY

# 3. Levantar el servidor (sirve tanto el frontend HTML/JS como las APIs)
uvicorn backend.main:app --reload --port 8000
```

Luego abre en tu navegador:
- Sitio principal: `http://localhost:8000/`
- Documentación interactiva Swagger (FastAPI): `http://localhost:8000/docs`
