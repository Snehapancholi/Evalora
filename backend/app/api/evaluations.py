from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.app.db.database import get_db
from backend.app.models.evaluation import Evaluation

from backend.app.repositories.evaluation_repository import (
    get_organization_evaluation,
    get_organization_evaluations,
)

from backend.app.schemas.evaluation import (
    EvaluationResponse,
    EvaluationReviewUpdate,
    ModelComparisonRequest,
    ModelComparisonResponse,
)

from backend.app.services.evaluation_service import (
    evaluate_saved_conversation,
    compare_saved_conversation,
)


router = APIRouter(
    prefix="/api/v1/evaluations",
    tags=["Evaluations"],
)


@router.post(
    "",
    response_model=EvaluationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_evaluation(
    organization_id: int = Query(gt=0),
    conversation_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    """Evaluate a conversation and save its result."""

    try:
        return evaluate_saved_conversation(
            db=db,
            organization_id=organization_id,
            conversation_id=conversation_id,
        )

    except ValueError as error:
        message = str(error)

        if message == "Conversation not found.":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=message,
            )

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message,
        )

    except RuntimeError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(error),
        )


@router.get(
    "",
    response_model=list[EvaluationResponse],
)
def list_evaluations(
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    """List evaluations belonging to an organization."""

    return get_organization_evaluations(
        db=db,
        organization_id=organization_id,
    )


@router.post(
    "/compare",
    response_model=ModelComparisonResponse,
)
def compare_models(
    comparison_data: ModelComparisonRequest,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    """Compare two AI models on the same conversation."""

    try:
        return compare_saved_conversation(
            db=db,
            organization_id=organization_id,
            comparison_data=comparison_data,
        )

    except ValueError as error:
        message = str(error)

        if message == "Conversation not found.":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=message,
            )

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message,
        )

    except RuntimeError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(error),
        )


@router.get(
    "/{evaluation_id}",
    response_model=EvaluationResponse,
)
def get_evaluation(
    evaluation_id: int,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    """Retrieve one evaluation belonging to an organization."""

    evaluation = get_organization_evaluation(
        db=db,
        organization_id=organization_id,
        evaluation_id=evaluation_id,
    )

    if evaluation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Evaluation not found.",
        )

    return evaluation


@router.patch(
    "/{evaluation_id}/review",
    response_model=EvaluationResponse,
)
def review_evaluation(
    evaluation_id: int,
    review_data: EvaluationReviewUpdate,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    """Save a human review decision for an evaluation."""

    evaluation = (
        db.query(Evaluation)
        .filter(
            Evaluation.id == evaluation_id,
            Evaluation.organization_id == organization_id,
        )
        .first()
    )

    if evaluation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Evaluation not found.",
        )

    evaluation.review_status = review_data.review_status
    evaluation.reviewer_comment = review_data.reviewer_comment
    evaluation.reviewed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(evaluation)

    return evaluation