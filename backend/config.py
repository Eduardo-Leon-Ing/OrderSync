"""Configuración central de OrderSync (equivalente a php/config.php + config.local.php)."""

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    # Base de datos MySQL / MariaDB
    db_host: str = "localhost"
    db_port: int = 3306
    db_usuario: str = "root"
    db_password: str = ""
    db_nombre: str = "ordersync"
    db_ssl: bool = False

    # Códigos para registro/login de personal (definir en .env)
    codigo_admin: str = ""
    codigo_empleado: str = ""

    # Seguridad de sesión (cambiar en producción en .env)
    secret_key: str = "cambia-esta-clave-secreta-en-produccion"
    session_cookie_name: str = "chamo_sesion"
    https: bool = False

    # Rango permitido en calendarios
    fecha_min: str = "2026-01-01"
    fecha_max: str = "2070-12-31"

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
