from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AiTutorConfigRead(BaseModel):
    enabled: bool
    provider: str
    model: str | None = None


class AiTutorCodeContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    language: Literal["c", "cpp", "python", "java", "javascript"]
    code: str = Field(min_length=1, max_length=30000)
    diagnostic: str | None = Field(default=None, max_length=4000)

    @field_validator("code")
    @classmethod
    def non_blank_code(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("代码不能为空")
        return value


class AiTutorChatCreate(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    context: dict[str, str] | None = None
    code_context: AiTutorCodeContext | None = None

    @field_validator("message")
    @classmethod
    def non_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("问题不能为空")
        return value


class AiTutorChatRead(BaseModel):
    answer: str
    provider: str
    model: str
