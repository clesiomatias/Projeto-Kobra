from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.db.models import (
    ClassTeacher,
    Classroom,
    School,
    StudentEnrollment,
    User,
    UserRole,
)
from app.db.session import get_db
from app.schemas.schemas import (
    AdminSummaryOut,
    AdminUserCreate,
    AdminUserOut,
    AdminUserPageOut,
    AdminUserUpdate,
    ClassroomCreate,
    ClassroomMembersOut,
    ClassroomOut,
    ClassroomUpdate,
    SchoolCreate,
    SchoolOut,
    SchoolUpdate,
)
from app.services.auth_service import require_admin

router = APIRouter(prefix="/admin", tags=["Administração"])
MANAGED_ROLES = (UserRole.aluno, UserRole.professor)


@router.get("/summary", response_model=AdminSummaryOut)
async def get_summary(
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    total = await db.scalar(
        select(func.count(User.id)).where(User.role.in_(MANAGED_ROLES))
    )
    students = await db.scalar(
        select(func.count(User.id)).where(User.role == UserRole.aluno)
    )
    teachers = await db.scalar(
        select(func.count(User.id)).where(User.role == UserRole.professor)
    )
    inactive = await db.scalar(
        select(func.count(User.id)).where(
            User.role.in_(MANAGED_ROLES),
            User.is_active.is_(False),
        )
    )
    return AdminSummaryOut(
        total_users=total or 0,
        students=students or 0,
        teachers=teachers or 0,
        inactive_users=inactive or 0,
    )


@router.get("/users", response_model=AdminUserPageOut)
async def list_users(
    search: str | None = Query(default=None, max_length=200),
    role: Literal["aluno", "professor"] | None = None,
    is_active: bool | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    filters = [User.role.in_(MANAGED_ROLES)]
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(or_(User.name.ilike(term), User.email.ilike(term)))
    if role:
        filters.append(User.role == UserRole(role))
    if is_active is not None:
        filters.append(User.is_active.is_(is_active))

    total = await db.scalar(select(func.count(User.id)).where(*filters))
    users = await db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.created_at.desc(), User.id)
        .offset(offset)
        .limit(limit)
    )
    return AdminUserPageOut(items=list(users.all()), total=total or 0)


@router.post("/users", response_model=AdminUserOut, status_code=201)
async def create_user(
    data: AdminUserCreate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    email = str(data.email).lower()
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="O nome não pode ficar vazio.")
    existing = await db.scalar(
        select(User.id).where(func.lower(User.email) == email).limit(1)
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado.")

    user = User(
        name=name,
        email=email,
        hashed_password=hash_password(data.password),
        role=UserRole(data.role),
        is_active=True,
    )
    db.add(user)
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(status_code=409, detail="E-mail já cadastrado.") from error
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=AdminUserOut)
async def update_user(
    user_id: UUID,
    data: AdminUserUpdate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await db.scalar(
        select(User)
        .where(User.id == user_id, User.role.in_(MANAGED_ROLES))
        .limit(1)
    )
    if user is None:
        raise HTTPException(status_code=404, detail="Conta não encontrada.")

    changes = data.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Informe ao menos um campo para atualizar.")
    if any(value is None for value in changes.values()):
        raise HTTPException(status_code=422, detail="Os campos enviados não podem ser nulos.")

    if "name" in changes:
        name = changes["name"].strip()
        if not name:
            raise HTTPException(status_code=422, detail="O nome não pode ficar vazio.")
        user.name = name
    if "email" in changes:
        email = str(changes["email"]).lower()
        duplicate = await db.scalar(
            select(User.id)
            .where(func.lower(User.email) == email, User.id != user.id)
            .limit(1)
        )
        if duplicate is not None:
            raise HTTPException(status_code=409, detail="E-mail já cadastrado.")
        user.email = email
    if "role" in changes:
        user.role = UserRole(changes["role"])
    if "is_active" in changes:
        user.is_active = changes["is_active"]
    if "password" in changes:
        user.hashed_password = hash_password(changes["password"])

    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(status_code=409, detail="E-mail já cadastrado.") from error
    await db.refresh(user)
    return user


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: UUID,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    user = await db.scalar(
        select(User)
        .where(User.id == user_id, User.role.in_(MANAGED_ROLES))
        .limit(1)
    )
    if user is None:
        raise HTTPException(status_code=404, detail="Conta não encontrada.")

    await db.delete(user)
    await db.commit()
    return {"message": "Conta excluída permanentemente."}


@router.get("/schools", response_model=list[SchoolOut])
async def list_schools(
    include_inactive: bool = False,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    query = select(School)
    if not include_inactive:
        query = query.where(School.is_active.is_(True))
    schools = await db.scalars(query.order_by(School.name))
    return list(schools.all())


@router.post("/schools", response_model=SchoolOut, status_code=201)
async def create_school(
    data: SchoolCreate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="O nome da escola não pode ficar vazio.")
    duplicate = await db.scalar(
        select(School.id).where(func.lower(School.name) == name.lower()).limit(1)
    )
    if duplicate is not None:
        raise HTTPException(status_code=409, detail="Já existe uma escola com esse nome.")

    school = School(name=name)
    db.add(school)
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Já existe uma escola com esse nome.") from error
    await db.refresh(school)
    return school


@router.patch("/schools/{school_id}", response_model=SchoolOut)
async def update_school(
    school_id: int,
    data: SchoolUpdate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    school = await db.get(School, school_id)
    if school is None:
        raise HTTPException(status_code=404, detail="Escola não encontrada.")
    changes = data.model_dump(exclude_unset=True)
    if not changes or any(value is None for value in changes.values()):
        raise HTTPException(status_code=422, detail="Informe campos válidos para atualizar.")
    if "name" in changes:
        name = changes["name"].strip()
        if not name:
            raise HTTPException(status_code=422, detail="O nome da escola não pode ficar vazio.")
        duplicate = await db.scalar(
            select(School.id)
            .where(func.lower(School.name) == name.lower(), School.id != school_id)
            .limit(1)
        )
        if duplicate is not None:
            raise HTTPException(status_code=409, detail="Já existe uma escola com esse nome.")
        school.name = name
    if "is_active" in changes:
        school.is_active = changes["is_active"]
    await db.commit()
    await db.refresh(school)
    return school


@router.get("/classes", response_model=list[ClassroomOut])
async def list_classrooms(
    school_id: int | None = Query(default=None, gt=0),
    academic_year: int | None = Query(default=None, ge=2000, le=2100),
    include_inactive: bool = False,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    query = select(Classroom, School.name).join(School, School.id == Classroom.school_id)
    if not include_inactive:
        query = query.where(Classroom.is_active.is_(True), School.is_active.is_(True))
    if school_id is not None:
        query = query.where(Classroom.school_id == school_id)
    if academic_year is not None:
        query = query.where(Classroom.academic_year == academic_year)
    rows = (await db.execute(query.order_by(School.name, Classroom.academic_year, Classroom.name))).all()
    return [
        ClassroomOut(
            id=classroom.id,
            school_id=classroom.school_id,
            school_name=school_name,
            name=classroom.name,
            academic_year=classroom.academic_year,
            is_active=classroom.is_active,
            created_at=classroom.created_at,
        )
        for classroom, school_name in rows
    ]


@router.post("/classes", response_model=ClassroomOut, status_code=201)
async def create_classroom(
    data: ClassroomCreate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    school = await db.get(School, data.school_id)
    if school is None or not school.is_active:
        raise HTTPException(status_code=404, detail="Escola ativa não encontrada.")
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="O nome da turma não pode ficar vazio.")
    classroom = Classroom(
        school_id=school.id,
        name=name,
        academic_year=data.academic_year,
    )
    db.add(classroom)
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Já existe uma turma com esse nome, escola e ano letivo.",
        ) from error
    await db.refresh(classroom)
    return ClassroomOut(
        id=classroom.id,
        school_id=school.id,
        school_name=school.name,
        name=classroom.name,
        academic_year=classroom.academic_year,
        is_active=classroom.is_active,
        created_at=classroom.created_at,
    )


@router.patch("/classes/{classroom_id}", response_model=ClassroomOut)
async def update_classroom(
    classroom_id: int,
    data: ClassroomUpdate,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    classroom = await db.get(Classroom, classroom_id)
    if classroom is None:
        raise HTTPException(status_code=404, detail="Turma não encontrada.")
    changes = data.model_dump(exclude_unset=True)
    if not changes or any(value is None for value in changes.values()):
        raise HTTPException(status_code=422, detail="Informe campos válidos para atualizar.")
    if "name" in changes:
        name = changes["name"].strip()
        if not name:
            raise HTTPException(status_code=422, detail="O nome da turma não pode ficar vazio.")
        classroom.name = name
    if "is_active" in changes:
        classroom.is_active = changes["is_active"]
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Já existe uma turma com esse nome, escola e ano letivo.",
        ) from error
    await db.refresh(classroom)
    school = await db.get(School, classroom.school_id)
    return ClassroomOut(
        id=classroom.id,
        school_id=classroom.school_id,
        school_name=school.name,
        name=classroom.name,
        academic_year=classroom.academic_year,
        is_active=classroom.is_active,
        created_at=classroom.created_at,
    )


async def _get_active_classroom(db: AsyncSession, classroom_id: int) -> Classroom:
    classroom = await db.scalar(
        select(Classroom)
        .join(School, School.id == Classroom.school_id)
        .where(
            Classroom.id == classroom_id,
            Classroom.is_active.is_(True),
            School.is_active.is_(True),
        )
    )
    if classroom is None:
        raise HTTPException(status_code=404, detail="Turma ativa não encontrada.")
    return classroom


@router.get("/classes/{classroom_id}/members", response_model=ClassroomMembersOut)
async def get_classroom_members(
    classroom_id: int,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    row = await db.execute(
        select(Classroom, School.name)
        .join(School, School.id == Classroom.school_id)
        .where(Classroom.id == classroom_id)
    )
    result = row.one_or_none()
    if result is None:
        raise HTTPException(status_code=404, detail="Turma não encontrada.")
    classroom, school_name = result
    students = await db.scalars(
        select(User)
        .join(StudentEnrollment, StudentEnrollment.student_id == User.id)
        .where(
            StudentEnrollment.classroom_id == classroom_id,
            StudentEnrollment.academic_year == classroom.academic_year,
            StudentEnrollment.is_active.is_(True),
            User.role == UserRole.aluno,
            User.is_active.is_(True),
        )
        .order_by(User.name)
    )
    teachers = await db.scalars(
        select(User)
        .join(ClassTeacher, ClassTeacher.teacher_id == User.id)
        .where(
            ClassTeacher.classroom_id == classroom_id,
            User.role == UserRole.professor,
            User.is_active.is_(True),
        )
        .order_by(User.name)
    )
    return ClassroomMembersOut(
        classroom=ClassroomOut(
            id=classroom.id,
            school_id=classroom.school_id,
            school_name=school_name,
            name=classroom.name,
            academic_year=classroom.academic_year,
            is_active=classroom.is_active,
            created_at=classroom.created_at,
        ),
        students=list(students.all()),
        teachers=list(teachers.all()),
    )


@router.put(
    "/classes/{classroom_id}/students/{student_id}",
    status_code=204,
    response_class=Response,
)
async def enroll_student(
    classroom_id: int,
    student_id: UUID,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    classroom = await _get_active_classroom(db, classroom_id)
    student = await db.scalar(
        select(User).where(
            User.id == student_id,
            User.role == UserRole.aluno,
            User.is_active.is_(True),
        )
    )
    if student is None:
        raise HTTPException(status_code=404, detail="Aluno ativo não encontrado.")

    existing = await db.scalar(
        select(StudentEnrollment).where(
            StudentEnrollment.student_id == student_id,
            StudentEnrollment.classroom_id == classroom_id,
            StudentEnrollment.academic_year == classroom.academic_year,
        )
    )
    active_enrollments = list(await db.scalars(
        select(StudentEnrollment).where(
            StudentEnrollment.student_id == student_id,
            StudentEnrollment.academic_year == classroom.academic_year,
            StudentEnrollment.is_active.is_(True),
        )
    ))
    if any(enrollment.classroom_id != classroom_id for enrollment in active_enrollments):
        raise HTTPException(
            status_code=409,
            detail="O aluno já está matriculado em outra turma neste ano letivo. Remova a matrícula atual antes de transferi-lo.",
        )
    if existing is None:
        db.add(
            StudentEnrollment(
                student_id=student_id,
                classroom_id=classroom_id,
                academic_year=classroom.academic_year,
                is_active=True,
            )
        )
    else:
        existing.is_active = True
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Não foi possível registrar a matrícula.") from error


@router.delete(
    "/classes/{classroom_id}/students/{student_id}",
    status_code=204,
    response_class=Response,
)
async def unenroll_student(
    classroom_id: int,
    student_id: UUID,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    enrollment = await db.scalar(
        select(StudentEnrollment).where(
            StudentEnrollment.student_id == student_id,
            StudentEnrollment.classroom_id == classroom_id,
            StudentEnrollment.is_active.is_(True),
        )
    )
    if enrollment is None:
        raise HTTPException(status_code=404, detail="Matrícula ativa não encontrada.")
    enrollment.is_active = False
    await db.commit()


@router.put(
    "/classes/{classroom_id}/teachers/{teacher_id}",
    status_code=204,
    response_class=Response,
)
async def assign_teacher(
    classroom_id: int,
    teacher_id: UUID,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    await _get_active_classroom(db, classroom_id)
    teacher = await db.scalar(
        select(User).where(
            User.id == teacher_id,
            User.role == UserRole.professor,
            User.is_active.is_(True),
        )
    )
    if teacher is None:
        raise HTTPException(status_code=404, detail="Professor ativo não encontrado.")
    assignment = await db.get(ClassTeacher, (classroom_id, teacher_id))
    if assignment is None:
        db.add(ClassTeacher(classroom_id=classroom_id, teacher_id=teacher_id))
        await db.commit()


@router.delete(
    "/classes/{classroom_id}/teachers/{teacher_id}",
    status_code=204,
    response_class=Response,
)
async def unassign_teacher(
    classroom_id: int,
    teacher_id: UUID,
    _: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    assignment = await db.get(ClassTeacher, (classroom_id, teacher_id))
    if assignment is None:
        raise HTTPException(status_code=404, detail="Atribuição não encontrada.")
    await db.delete(assignment)
    await db.commit()
