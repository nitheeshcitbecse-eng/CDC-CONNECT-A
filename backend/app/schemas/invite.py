from datetime import datetime

from pydantic import BaseModel, ConfigDict


class InviteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    token: str
    created_at: datetime | None = None


class InviteCheck(BaseModel):
    valid: bool
