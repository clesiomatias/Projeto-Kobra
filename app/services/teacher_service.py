from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    ClassTeacher,
    Classroom,
    Challenge,
    ChallengeStatus,
    School,
    StudentEnrollment,
    User,
    UserProgress,
    UserRole,
)
from app.schemas.schemas import (
    ClassMetricsOut,
    StudentMetric,
    TeacherClassOut,
)


def _class_query(user: User):
    query = select(Classroom, School.name).join(School, School.id == Classroom.school_id)
    if user.role != UserRole.admin:
        query = query.join(ClassTeacher, ClassTeacher.classroom_id == Classroom.id).where(
            ClassTeacher.teacher_id == user.id
        )
    return query.where(Classroom.is_active.is_(True), School.is_active.is_(True))


async def get_available_classes(db: AsyncSession, user: User) -> list[TeacherClassOut]:
    rows = (
        await db.execute(
            _class_query(user).order_by(
                Classroom.academic_year.desc(), School.name, Classroom.name
            )
        )
    ).all()
    return [
        TeacherClassOut(
            id=classroom.id,
            name=classroom.name,
            school_id=classroom.school_id,
            school_name=school_name,
            academic_year=classroom.academic_year,
        )
        for classroom, school_name in rows
    ]


async def get_class_metrics(
    db: AsyncSession,
    user: User,
    school_id: int | None = None,
    class_id: int | None = None,
    academic_year: int | None = None,
) -> ClassMetricsOut:
    class_query = _class_query(user)
    if school_id is not None:
        class_query = class_query.where(Classroom.school_id == school_id)
    if class_id is not None:
        class_query = class_query.where(Classroom.id == class_id)
    if academic_year is not None:
        class_query = class_query.where(Classroom.academic_year == academic_year)

    classrooms = (await db.execute(class_query)).all()
    classroom_by_id = {classroom.id: classroom for classroom, _ in classrooms}

    if class_id is not None and not classroom_by_id:
        raise HTTPException(status_code=404, detail="Turma não encontrada no seu escopo.")

    if user.role == UserRole.admin and not any(
        value is not None for value in (school_id, class_id, academic_year)
    ):
        students_result = await db.scalars(
            select(User)
            .where(User.role == UserRole.aluno, User.is_active.is_(True))
            .order_by(User.name)
        )
        students = list(students_result.all())
    else:
        classroom_ids = list(classroom_by_id)
        if not classroom_ids:
            students = []
        else:
            student_ids = await db.scalars(
                select(StudentEnrollment.student_id)
                .join(Classroom, Classroom.id == StudentEnrollment.classroom_id)
                .where(
                    StudentEnrollment.classroom_id.in_(classroom_ids),
                    StudentEnrollment.academic_year == Classroom.academic_year,
                    StudentEnrollment.is_active.is_(True),
                )
                .distinct()
            )
            students_result = await db.scalars(
                select(User)
                .where(
                    User.id.in_(list(student_ids.all())),
                    User.role == UserRole.aluno,
                    User.is_active.is_(True),
                )
                .order_by(User.name)
            )
            students = list(students_result.all())

    total_challenges = await db.scalar(select(func.count(Challenge.id))) or 1
    metrics: list[StudentMetric] = []
    for student in students:
        completed = await db.scalar(
            select(func.count(UserProgress.id)).where(
                UserProgress.user_id == student.id,
                UserProgress.status == ChallengeStatus.concluido,
            )
        ) or 0
        total_attempts = await db.scalar(
            select(func.sum(UserProgress.attempts)).where(
                UserProgress.user_id == student.id
            )
        ) or 0
        metrics.append(
            StudentMetric(
                user_id=student.id,
                name=student.name,
                email=student.email,
                xp=student.xp,
                streak_days=student.streak_days,
                completed_challenges=completed,
                total_attempts=total_attempts,
                last_login=student.last_login,
                progress_pct=round((completed / total_challenges) * 100, 1),
            )
        )

    avg_completion = (
        round(sum(metric.progress_pct for metric in metrics) / len(metrics), 1)
        if metrics
        else 0.0
    )
    avg_xp = (
        round(sum(metric.xp for metric in metrics) / len(metrics), 1)
        if metrics
        else 0.0
    )
    return ClassMetricsOut(
        total_students=len(metrics),
        avg_completion_pct=avg_completion,
        avg_xp=avg_xp,
        students=metrics,
    )
