"""Configuración central de OrderSync (equivalente a php/config.php + config.local.php)."""

import logging
import secrets
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY_POR_DEFECTO = "cambia-esta-clave-secreta-en-produccion"


class Settings(BaseSettings):
    # Base de datos MySQL / MariaDB
    db_host: str = "localhost"
    db_port: int = 3306
    db_usuario: str = "root"
    db_password: str = ""
    db_nombre: str = "ordersync"
    db_ssl: bool = False
    # Ruta opcional al certificado CA del proveedor (p. ej. ca.pem de Aiven) para verificar el servidor MySQL
    db_ssl_ca: str = ""

    # Códigos para registro/login de personal (definir en .env)
    codigo_admin: str = ""
    codigo_empleado: str = ""

    # Seguridad de sesión (cambiar en producción en .env)
    secret_key: str = SECRET_KEY_POR_DEFECTO
    session_cookie_name: str = "chamo_sesion"
    https: bool = False
    token_max_age_seconds: int = 60 * 60 * 24 * 30
    cors_origins: str = "https://localhost,http://localhost,capacitor://localhost,http://127.0.0.1:8000"

    # Rango permitido en calendarios
    fecha_min: str = "2026-01-01"
    fecha_max: str = "2070-12-31"

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()

# SECRET_KEY firma las cookies de sesión y los tokens del APK: con una clave conocida cualquiera podría falsificarlos.
_clave = settings.secret_key.strip()
if settings.https and (not _clave or _clave == SECRET_KEY_POR_DEFECTO or len(_clave) < 32):
    raise RuntimeError(
        "SECRET_KEY no es segura. Define en el servidor una clave aleatoria de al menos 32 caracteres "
        '(por ejemplo: python -c "import secrets; print(secrets.token_urlsafe(48))").'
    )
if not _clave or _clave == SECRET_KEY_POR_DEFECTO:
    # Desarrollo sin clave propia: se genera una aleatoria (las sesiones se reinician al reiniciar el servidor)
    settings.secret_key = secrets.token_urlsafe(48)
    logging.getLogger("ordersync").warning(
        "SECRET_KEY no definida en .env: se usa una clave temporal. Define una propia para conservar las sesiones."
    )
