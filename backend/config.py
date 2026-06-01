from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    livekit_url: str
    livekit_api_key: str
    livekit_api_secret: str
    openai_api_key: str
    database_url: str = "sqlite+aiosqlite:///./meet.db"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
