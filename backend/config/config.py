from pathlib import Path
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from backend.config.exception_descriptions import (
    ServerExceptionDescription,
    ClientExceptionDescription,
    GeneralExceptionDescription,
)

BASE_DIR = Path(__file__).resolve().parents[2]


class RunConfig(BaseModel):
    host: str
    port: int


class CORSConfig(BaseSettings):
    origins: str
    credentials: bool
    methods: list = ["*"]
    headers: list = ["*"]


class BaseDatabaseConfig(BaseModel):
    user: str
    host: str
    port: int
    password: str
    sid: str

    @property
    def url(self) -> str:
        return f"oracle+oracledb://{self.user}:{self.password}@{self.host}:{self.port}/{self.sid}"


class DatabaseConfig(BaseDatabaseConfig):
    debug: bool
    user_test: str
    password_test: str
    echo: bool = False
    echo_pool: bool = False

    naming_convention: dict[str, str] = {
        "ix": "ix_%(column_0_label)s",
        "uq": "uq_%(table_name)s_%(column_0_N_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "pk": "pk_%(table_name)s",
    }


class LdapConfig(BaseModel):
    server: str
    user_ldap_auchan: str = "cn=SVCVTM,ou=servicesaccounts,dc=auchan,dc=corp"
    password: str
    # user_ldap_project: str = "uid=%s,ou=users,ou=VTM,ou=localapps,dc=auchan,dc=corp"
    user_ldap_project: str = "uid=%s,ou=users,ou=Bitlog,ou=localapps,dc=auchan,dc=corp"
    search_base: str = "dc=auchan,dc=corp"
    search_filter: str = "(&(objectclass=person)(uid=%s))"
    attributes: list = ["*", "+"]


class LogConfig(BaseModel):
    debug: bool


class AuthJWT(BaseModel):
    private_key_path: Path = BASE_DIR / "backend/auth/keys/jwt-private.pem"
    public_key_path: Path = BASE_DIR / "backend/auth/keys/jwt-public.pem"
    algorithm: str
    expire_minutes: int
    max_cookies_age: int  # second


class ApiPrefix(BaseModel):
    auth: str = "/auth"
    rosters: str = "/rosters"
    documents: str = "/documents"
    reports: str = "/reports"


class ExceptionDescription(BaseModel):
    general: GeneralExceptionDescription = GeneralExceptionDescription()
    server: ServerExceptionDescription = ServerExceptionDescription()
    client: ClientExceptionDescription = ClientExceptionDescription()


class MetiCentralConfig(BaseDatabaseConfig):
    pass


class SSHTunnelConfig(BaseModel):
    host: str
    user: str
    password: str


class FileStorageConfig(BaseModel):
    path: Path


class EmailConfig(BaseModel):
    host: str
    login: str
    password: str
    sender: str


class BaseServiceConfig(BaseModel):
    url: str


class MedocConfig(BaseServiceConfig):
    pass


class AuthServiceConfig(BaseServiceConfig):
    login: str | None = None
    password: str | None = None


class EdinConfig(AuthServiceConfig):
    pass


class VchasnoConfig(AuthServiceConfig):
    pass


class CeleryBeatConfig(BaseModel):
    sync_hour: str = "7"
    sync_minute: str = "0"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        case_sensitive=False,
        env_nested_delimiter="__",
        env_prefix="APP_CONFIG__",
        extra="ignore",
    )

    run: RunConfig
    db: DatabaseConfig
    db_meti_central: MetiCentralConfig
    cors: CORSConfig
    ldap: LdapConfig
    log_config: LogConfig
    auth_jwt: AuthJWT
    api_prefix: ApiPrefix = ApiPrefix()
    exc_desc: ExceptionDescription = ExceptionDescription()
    ssh_tunnel: SSHTunnelConfig | None = None
    file_storage: FileStorageConfig
    email: EmailConfig
    medoc: MedocConfig
    edin: EdinConfig
    vchasno: VchasnoConfig
    celery_beat: CeleryBeatConfig = Field(default_factory=CeleryBeatConfig)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self._adjust_db_user_based_on_debug()

    def _adjust_db_user_based_on_debug(self):
        if self.db.debug:
            self.db.user = self.db.user_test
            self.db.password = self.db.password_test


settings = Settings()
