import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, EmailStr, Field, ConfigDict


# ─── Auth ─────────────────────────────────────────────────────────────────────

class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class BadgeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    description: str
    icon_slug: str
    xp_required: int
    unlocked_at: datetime


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    email: str
    role: str
    is_active: bool
    xp: int
    streak_days: int
    created_at: datetime
    badges: list[BadgeOut] = []


class AdminUserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    role: Literal["aluno", "professor"]
    password: str = Field(min_length=12, max_length=72)


class AdminUserUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    role: Literal["aluno", "professor"] | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=12, max_length=72)


class AdminUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    role: Literal["aluno", "professor"]
    is_active: bool
    created_at: datetime
    last_login: datetime | None


class AdminUserPageOut(BaseModel):
    items: list[AdminUserOut]
    total: int


class AdminSummaryOut(BaseModel):
    total_users: int
    students: int
    teachers: int
    inactive_users: int


# ─── Runner ───────────────────────────────────────────────────────────────────

class RunIn(BaseModel):
    code: str = Field(min_length=1, max_length=8192)
    language: str = Field(default="kobra", pattern="^kobra$")


class PlaygroundRunIn(BaseModel):
    code: str = Field(min_length=1, max_length=8192)


class RunOut(BaseModel):
    success: bool
    # Campos de sucesso
    output: str = ""
    elapsed_ms: int = 0
    # Campos de erro (spec §15.3)
    error: str | None = None
    code: str | None = None
    message: str | None = None
    line: int | None = None
    column: int | None = None


class TranspileIn(BaseModel):
    code: str = Field(min_length=1, max_length=8192)


class TranspileOut(BaseModel):
    python_code: str


class SubmitIn(BaseModel):
    code: str = Field(min_length=1, max_length=8192)
    language: str = Field(default="kobra", pattern="^kobra$")


class TestCaseResult(BaseModel):
    passed: bool
    expected: str
    got: str


class SubmitOut(BaseModel):
    all_passed: bool
    xp_earned: int
    test_results: list[TestCaseResult]
    message: str


# ─── Modules ──────────────────────────────────────────────────────────────────

class ChallengeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    initial_code: str | None
    xp_reward: int
    status: str = "pendente"


class LessonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    theory_markdown: str
    kobra_example: str | None
    order: int
    challenges: list[ChallengeOut] = []


class ModuleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    order: int
    is_active: bool
    lessons: list[LessonOut] = []


# ─── Progress ─────────────────────────────────────────────────────────────────

class ProgressOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    challenge_id: int
    status: str
    attempts: int
    completed_at: datetime | None
    xp_earned: int = 0


# ─── Docs ─────────────────────────────────────────────────────────────────────

class DictionaryEntry(BaseModel):
    kobra: str
    python: str
    category: str
    description: str


class DictionaryOut(BaseModel):
    entries: list[DictionaryEntry]
    total: int


# ─── Teacher ──────────────────────────────────────────────────────────────────

class StudentMetric(BaseModel):
    user_id: uuid.UUID
    name: str
    email: str
    xp: int
    streak_days: int
    completed_challenges: int
    total_attempts: int
    last_login: datetime | None
    progress_pct: float


class ClassMetricsOut(BaseModel):
    total_students: int
    avg_completion_pct: float
    avg_xp: float
    students: list[StudentMetric]


class SchoolCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)


class SchoolUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=160)
    is_active: bool | None = None


class SchoolOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    is_active: bool
    created_at: datetime


class ClassroomCreate(BaseModel):
    school_id: int = Field(gt=0)
    name: str = Field(min_length=1, max_length=120)
    academic_year: int = Field(ge=2000, le=2100)


class ClassroomUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    is_active: bool | None = None


class ClassroomOut(BaseModel):
    id: int
    school_id: int
    school_name: str
    name: str
    academic_year: int
    is_active: bool
    created_at: datetime


class ClassroomMembersOut(BaseModel):
    classroom: ClassroomOut
    students: list[AdminUserOut]
    teachers: list[AdminUserOut]


class TeacherClassOut(BaseModel):
    id: int
    name: str
    school_id: int
    school_name: str
    academic_year: int
