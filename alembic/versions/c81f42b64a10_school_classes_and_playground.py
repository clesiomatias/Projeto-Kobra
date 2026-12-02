"""Add school classes, memberships, and guest playground quota.

Revision ID: c81f42b64a10
Revises: a7421cf93d20
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c81f42b64a10"
down_revision: Union[str, None] = "a7421cf93d20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "schools",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"),
    )
    op.create_table(
        "classrooms",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("school_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("academic_year", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["school_id"], ["schools.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "school_id", "name", "academic_year", name="uq_classroom_school_name_year"
        ),
    )
    op.create_index("ix_classrooms_school_id", "classrooms", ["school_id"])
    op.create_index("ix_classrooms_academic_year", "classrooms", ["academic_year"])
    op.create_table(
        "student_enrollments",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("classroom_id", sa.Integer(), nullable=False),
        sa.Column("academic_year", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["classroom_id"], ["classrooms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["student_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "student_id", "classroom_id", "academic_year",
            name="uq_student_classroom_year",
        ),
    )
    op.create_index("ix_student_enrollments_student_id", "student_enrollments", ["student_id"])
    op.create_index("ix_student_enrollments_classroom_id", "student_enrollments", ["classroom_id"])
    op.create_index("ix_student_enrollments_academic_year", "student_enrollments", ["academic_year"])
    op.create_index(
        "uq_student_active_academic_year",
        "student_enrollments",
        ["student_id", "academic_year"],
        unique=True,
        postgresql_where=sa.text("is_active IS TRUE"),
        sqlite_where=sa.text("is_active = 1"),
    )
    op.create_table(
        "class_teachers",
        sa.Column("classroom_id", sa.Integer(), nullable=False),
        sa.Column("teacher_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["classroom_id"], ["classrooms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["teacher_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("classroom_id", "teacher_id"),
    )
    op.create_index("ix_class_teachers_teacher_id", "class_teachers", ["teacher_id"])
    op.create_table(
        "playground_rate_limits",
        sa.Column("session_id", sa.String(length=36), nullable=False),
        sa.Column("window_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("request_count", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("session_id", "window_start"),
    )
    op.create_index(
        "ix_playground_rate_limits_window_start",
        "playground_rate_limits",
        ["window_start"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_playground_rate_limits_window_start",
        table_name="playground_rate_limits",
    )
    op.drop_table("playground_rate_limits")
    op.drop_index("ix_class_teachers_teacher_id", table_name="class_teachers")
    op.drop_table("class_teachers")
    op.drop_index("uq_student_active_academic_year", table_name="student_enrollments")
    op.drop_index("ix_student_enrollments_academic_year", table_name="student_enrollments")
    op.drop_index("ix_student_enrollments_classroom_id", table_name="student_enrollments")
    op.drop_index("ix_student_enrollments_student_id", table_name="student_enrollments")
    op.drop_table("student_enrollments")
    op.drop_index("ix_classrooms_academic_year", table_name="classrooms")
    op.drop_index("ix_classrooms_school_id", table_name="classrooms")
    op.drop_table("classrooms")
    op.drop_table("schools")
