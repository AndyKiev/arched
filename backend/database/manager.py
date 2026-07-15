import socket
from typing import Optional, AsyncIterator
from contextlib import asynccontextmanager

import asyncssh
import oracledb

from backend.config import settings

from backend.config import MetiCentralConfig


class MetiDatabaseHelper:
    """Асинхронний помічник для з'єднання з Oracle через SSH-тунель (password-only)."""
    HOSTNAME = socket.gethostname()

    def __init__(
        self,
        user: str,
        password: str,
        hostname: str,
        sid: str,
        port: int = 1521,
        log: Optional["Logger"] = None,
    ):
        self.user = user
        self.password = password
        self.hostname = hostname
        self.sid = sid
        self.port = port
        self.log = log

        self.tunnel_needed = self._need_tunnel()

        self._ssh_conn: Optional[asyncssh.SSHClientConnection] = None
        self._listener: Optional[asyncssh.SSHListener] = None
        self._local_port: Optional[int] = None

        self._conn: Optional[oracledb.Connection] = None
        self._cursor: Optional[oracledb.AsyncCursor] = None

    def _need_tunnel(self) -> bool:
        """Визначає, чи потрібен SSH-тунель (просте правило за hostname)."""

        if self.HOSTNAME == "lnvuadc0191":
            return False
        return True

    async def _open_ssh_tunnel(self) -> None:
        """Відкрити SSH-тунель (по паролю)."""
        if not self.tunnel_needed:
            return

        ssh_conf = settings.ssh_tunnel
        self._ssh_conn = await asyncssh.connect(
            host=ssh_conf.host,
            port=getattr(ssh_conf, "port", 22),
            username=ssh_conf.user,
            password=getattr(ssh_conf, "password", None),
            known_hosts=None,  # опціонально: вимкнено перевірку known_hosts у корпоративному середовищі
        )

        self._listener = await self._ssh_conn.forward_local_port(
            "127.0.0.1",
            0,
            self.hostname,
            self.port,
        )
        self._local_port = self._listener.get_port()

        if self.log:
            self.log.info(
                "SSH tunnel open: 127.0.0.1:%s ➜ %s:%s",
                self._local_port, self.hostname, self.port
            )

    async def _close_ssh_tunnel(self) -> None:
        """Закрити SSH-тунель (listener + SSH-з’єднання)."""
        if self._listener:
            self._listener.close()
            await self._listener.wait_closed()
            self._listener = None

        if self._ssh_conn:
            self._ssh_conn.close()
            await self._ssh_conn.wait_closed()
            self._ssh_conn = None

        if self.log:
            self.log.info("SSH tunnel closed")

    async def _connect_db(self) -> oracledb.Connection:
        """Асинхронне підключення до Oracle."""
        connect_host = "127.0.0.1" if self.tunnel_needed else self.hostname
        connect_port = self._local_port if self.tunnel_needed else self.port

        dsn = oracledb.makedsn(host=connect_host, port=connect_port, sid=self.sid)

        conn = await oracledb.connect_async(
            user=self.user,
            password=self.password,
            dsn=dsn,
        )
        if self.log:
            self.log.info("DB connected to %s:%s (tunnel=%s)", connect_host, connect_port, self.tunnel_needed)
        return conn

    @asynccontextmanager
    async def session(self) -> AsyncIterator[oracledb.AsyncCursor]:
        """Асинхронний контекст-менеджер для курсора Oracle."""
        try:
            await self._open_ssh_tunnel()
            self._conn = await self._connect_db()

            self._cursor = self._conn.cursor()

            yield self._cursor

            await self._conn.commit()

        except Exception:
            if self._conn:
                await self._conn.rollback()
            raise
        finally:
            if self._cursor:
                self._cursor.close()
                self._cursor = None
            if self._conn:
                await self._conn.close()
                self._conn = None
            await self._close_ssh_tunnel()


@asynccontextmanager
async def get_async_meti_cursor(
    db_conf: "MetiCentralConfig",
    log: Optional["Logger"] = None,
) -> AsyncIterator[oracledb.AsyncCursor]:
    """Контекстний менеджер для доступу до курсора Meti Central DB."""
    helper = MetiDatabaseHelper(
        user=db_conf.user,
        password=db_conf.password,
        hostname=db_conf.host,
        sid=db_conf.sid,      # або service_name=db_conf.service_name
        port=db_conf.port,
        log=log,
    )
    async with helper.session() as cursor:
        yield cursor
