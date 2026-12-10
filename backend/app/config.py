from typing import Annotated, Literal

from pydantic import Field, StringConstraints
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=('data/models/team-food-search.env', '.env'),
        env_file_encoding='utf-8',
        extra='ignore',
    )
    database_url: str = 'sqlite:///./kfood-local.db'
    database_schema: Annotated[str, StringConstraints(pattern=r'^(?:[a-z_][a-z0-9_]{0,62})?$')] = ''
    cors_origins: list[str] = ['http://localhost:8081', 'http://127.0.0.1:8081']
    demo_data: bool = False
    allow_unreviewed_media: bool = False
    catalog_source_media: bool = False
    challenge_reference_archive: str = ''
    storage_dir: str = 'storage'
    outbox_dir: str = 'outbox'
    mail_mode: str = 'outbox'
    smtp_host: str = ''
    smtp_port: int = 587
    smtp_user: str = ''
    smtp_password: str = ''
    mail_from: str = 'K-Food Lens <noreply@example.invalid>'
    package_vision_model: str = ''
    ai_enabled: bool = True
    food_subject_model_path: str = ''
    ai_model: str = 'openai/clip-vit-base-patch32'
    ai_siglip_model: str = 'google/siglip-base-patch16-224'
    ai_photo_encoder: Literal['clip', 'siglip'] = 'siglip'
    food_classifier_path: str = ''
    food_classifier_robust_path: str = ''
    food_prototypes_path: str = ''
    food_prototype_weight: Annotated[float, Field(ge=0, le=4)] = 0
    food_prototype_exposure_mix: Annotated[float, Field(ge=0, le=1)] = 0
    food_prototype_daylight_factor: Annotated[float, Field(ge=0, le=1)] = 1
    food_prototype_margin_scale: Annotated[float, Field(ge=0, le=10)] = 0
    food_photo_exposure_mix: Annotated[float, Field(ge=0, le=1)] = 0
    food_classifier_exposure_mix: Annotated[float, Field(ge=0, le=1)] = 0
    food_classifier_probability_power: Annotated[float, Field(gt=0, le=1)] = .5
    food_classifier_primary_weight: Annotated[float, Field(ge=0, le=4)] = 2
    food_classifier_robust_weight: Annotated[float, Field(ge=0, le=4)] = 2
    food_auto_crop_mix: Annotated[float, Field(ge=0, le=1)] = 0
    ai_challenge_encoder: Literal['clip', 'siglip'] = 'clip'
    ai_cache_dir: str = 'data/models'
    app_url: str = 'http://localhost:8081'
    google_client_id: str = ''
    google_client_secret: str = ''
    google_redirect_uri: str = ''
    rate_limit_enabled: bool = True
    review_moderator_user_ids: list[int] = Field(default_factory=list)
    translation_url: str = 'http://127.0.0.1:11434'
    translation_model: str = 'qwen3:4b'
    translation_num_gpu: Annotated[int, Field(ge=-1)] = 0


settings = Settings()
