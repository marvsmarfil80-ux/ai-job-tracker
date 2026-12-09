from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.applications import MAX_ID
from app.schemas.score import CapInfo

EmailClass = Literal[
    "confirmation",
    "interview",
    "assessment",
    "info_request",
    "rejection",
    "offer",
]
EmailKind = Literal["job_alert", "application"]
EmailStatus = Literal["unprocessed", "processed", "error"]


class LinkedApplication(BaseModel):
    id: int
    status: str
    job_title: str
    company: str | None


class AlertJob(BaseModel):
    id: int
    title: str
    company: str | None
    url: str


class EmailOut(BaseModel):
    id: int
    kind: str
    status: str
    email_class: str | None = Field(default=None, serialization_alias="class")
    received_at: datetime
    sender: str
    subject: str | None
    snippet: str | None
    match_reason: str | None
    application: LinkedApplication | None
    jobs: list[AlertJob]


class EmailList(BaseModel):
    items: list[EmailOut]
    total: int
    limit: int
    offset: int


class EmailUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    application_id: int | None = Field(default=None, strict=True, ge=1, le=MAX_ID)

    @model_validator(mode="after")
    def check_body(self) -> "EmailUpdate":
        if "application_id" not in self.model_fields_set:
            raise ValueError("application_id must be provided")
        return self


class EmailProcessResponse(BaseModel):
    requested: int
    processed: int
    jobs_created: int
    jobs_duplicate: int
    classified: int
    auto_status_changed: int
    needs_review: int
    errored: int
    skipped_by_cap: int
    stopped_reason: str | None
    cap: CapInfo



class EmailPreviewOut(BaseModel):
    allowed_sender: int
    company: int
    keyword: int
    total_unique: int
    capped: bool
    since: str
    query_length: int
    broad_filter_enabled: bool



class EmailArchiveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ids: list[Annotated[int, Field(strict=True, ge=1, le=MAX_ID)]] = Field(
        min_length=1, max_length=100
    )
    archived: bool = Field(strict=True)


class EmailArchiveResponse(BaseModel):
    updated: list[int]
    not_found: list[int]