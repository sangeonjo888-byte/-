from typing import Annotated, Literal

from pydantic import StringConstraints
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', extra='ignore')
    database_url: str = 'sqlite:///./kfood-local.db'
    database_schema: Annotated[str, StringConstraints(pattern=r'^(?:[a-z_][a-z0-9_]{0,62})?$')] = ''
    cors_origins: list[str] = ['http://localhost:8081', 'http://127.0.0.1:8081']
    demo_data: bool = False
    storage_dir: str = 'storage'
    outbox_dir: str = 'outbox'
    mail_mode: str = 'outbox'
    smtp_host: str = ''
    smtp_port: int = 587
    smtp_user: str = ''
    smtp_password: str = ''
    mail_from: str = 'K-Food Lens <noreply@example.invalid>'
    ai_enabled: bool = True
    ai_model: str = 'openai/clip-vit-base-patch32'
    ai_siglip_model: str = 'google/siglip-base-patch16-224'
    ai_photo_encoder: Literal['clip', 'siglip'] = 'siglip'
    ai_challenge_encoder: Literal['clip', 'siglip'] = 'clip'
    ai_cache_dir: str = 'data/models'
    translation_url: str = 'http://127.0.0.1:11434'
    translation_model: str = 'qwen3:4b'
    app_url: str = 'http://localhost:8081'
    google_client_id: str = ''
    google_client_secret: str = ''
    google_redirect_uri: str = ''
    rate_limit_enabled: bool = True


settings = Settings()
