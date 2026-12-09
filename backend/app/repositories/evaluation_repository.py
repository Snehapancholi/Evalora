
from sqlalchemy.orm import Session

from backend.app.models import Evaluation
from backend.app.schemas.evaluation import EvaluationResult


def save_evaluation(
    db: Session,
    organization_id: int,
    conversation_id: int,
    evaluation_result: EvaluationResult,
) -> Evaluation:
    """Save an evaluation result in the database."""

    result_data = evaluation_result.model_dump(mode="json")

    evaluation = Evaluation(
        organization_id=organization_id,
        conversation_id=conversation_id,
        compliance_status=result_data["compliance_status"],
        quality_score=result_data["quality_score"],
        confidence=result_data["confidence"],
        summary=result_data["summary"],
        violations=result_data["violations"],
        evidence=result_data["evidence"],
        improvement_suggestion=result_data["improvement_suggestion"],
    )

    try:
        db.add(evaluation)
        db.commit()
        db.refresh(evaluation)

        return evaluation

    except Exception:
        db.rollback()
        raise


def get_organization_evaluation(
    db: Session,
    organization_id: int,
    evaluation_id: int,
) -> Evaluation | None:
    """Retrieve one evaluation belonging to an organization."""

    return (
        db.query(Evaluation)
        .filter(
            Evaluation.id == evaluation_id,
            Evaluation.organization_id == organization_id,
        )
        .first()
    )


def get_organization_evaluations(
    db: Session,
    organization_id: int,
) -> list[Evaluation]:
    """Retrieve all evaluations belonging to an organization."""

    return (
        db.query(Evaluation)
        .filter(
            Evaluation.organization_id == organization_id,
        )
        .order_by(Evaluation.created_at.desc())
        .all()
    )


def get_conversation_evaluations(
    db: Session,
    organization_id: int,
    conversation_id: int,
) -> list[Evaluation]:
    """Retrieve evaluation history for a conversation."""

    return (
        db.query(Evaluation)
        .filter(
            Evaluation.organization_id == organization_id,
            Evaluation.conversation_id == conversation_id,
        )
        .order_by(Evaluation.created_at.desc())
        .all()
    )
