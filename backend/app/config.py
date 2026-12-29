from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    mongodb_url: str = "mongodb://localhost:27017"
    database_name: str = "marathon_portal"
    jwt_secret: str = "development-only-change-me"
    admin_username: str = "admin"
    admin_password: str = "change-me"
    volunteer_username: str = "volunteer"
    volunteer_password: str = "change-me"
    access_token_minutes: int = 720
    frontend_origin: str = "http://localhost:5173"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
