"""Conexión y helpers de consulta MySQL (equivalente a php/conexion.php y helpers SQL de nucleo.php)."""

from contextlib import contextmanager
from typing import Any, Generator

import pymysql
from pymysql.cursors import DictCursor

from backend.config import settings


def get_connection() -> pymysql.connections.Connection:
    kwargs: dict[str, Any] = {
        "host": settings.db_host,
        "port": settings.db_port,
        "user": settings.db_usuario,
        "password": settings.db_password,
        "database": settings.db_nombre,
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": True,
        "connect_timeout": 10,
    }
    if settings.db_ssl:
        # Con DB_SSL_CA se verifica el certificado del servidor; sin él, la conexión va cifrada pero sin verificar.
        kwargs["ssl"] = {"ca": settings.db_ssl_ca} if settings.db_ssl_ca else {"check_hostname": False}
    conn = pymysql.connect(**kwargs)
    with conn.cursor() as cur:
        cur.execute("SET time_zone = '-05:00'")
    return conn


def get_db() -> Generator[pymysql.connections.Connection, None, None]:
    """Dependencia FastAPI para inyectar la conexión por petición."""
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()


@contextmanager
def transaction(conn: pymysql.connections.Connection):
    """Contexto transaccional seguro cuando una operación requiere atomicidad."""
    conn.autocommit(False)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.autocommit(True)


def fetch_all(conn: pymysql.connections.Connection, sql: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    with conn.cursor() as cur:
        cur.execute(sql, params)
        return list(cur.fetchall())


def fetch_one(conn: pymysql.connections.Connection, sql: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
    with conn.cursor() as cur:
        cur.execute(sql, params)
        return cur.fetchone()


def execute(conn: pymysql.connections.Connection, sql: str, params: tuple[Any, ...] = ()) -> tuple[int, int]:
    """Ejecuta INSERT/UPDATE/DELETE y retorna (affected_rows, lastrowid)."""
    with conn.cursor() as cur:
        affected = cur.execute(sql, params)
        return affected, cur.lastrowid
