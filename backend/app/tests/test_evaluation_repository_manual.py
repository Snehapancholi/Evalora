
from backend.app.db.database import SessionLocal
from backend.app.schemas.evaluation import (
    EvaluationResult,
    PolicyEvidence,
    PolicyViolation,
)
from backend.app.repositories.evaluation_repository import (
    save_evaluation,
    get_organization_evaluation,
    get_organization_evaluations,
    get_conversation_evaluations,
)


def main():
    db = SessionLocal()
    saved_evaluation = None

    try:
        # Create sample policy evidence.
        evidence = PolicyEvidence(
            chunk_id=1,
            policy_section="Product Return Policy",
            relevant_text=(
                "Customers can return eligible products "
                "within 7 calendar days of delivery."
            ),
        )

        # Create a sample violation.
        violation = PolicyViolation(
            category="Return Policy",
            severity="high",
            description="Agent promised a 30-day return period.",
            agent_statement=(
                "Yes, you can return the product within 30 days."
            ),
            policy_requirement=(
                "Customers can return eligible products "
                "within 7 calendar days of delivery."
            ),
            evidence=[evidence],
            suggested_correction=(
                "Communicate the official 7-day return period."
            ),
        )

        # Build the complete evaluation result.
        result = EvaluationResult(
            compliance_status="violation",
            quality_score=50,
            confidence=0.95,
            summary="The agent provided an incorrect return period.",
            violations=[violation],
            evidence=[evidence],
            improvement_suggestion=(
                "Follow the official 7-day return policy."
            ),
        )

        # Save the evaluation.
        saved_evaluation = save_evaluation(
            db=db,
            organization_id=1,
            conversation_id=1,
            evaluation_result=result,
        )

        print("Evaluation saved:", saved_evaluation.id)

        # Retrieve the saved evaluation.
        retrieved = get_organization_evaluation(
            db=db,
            organization_id=1,
            evaluation_id=saved_evaluation.id,
        )

        print("Retrieved evaluation:", retrieved.id)
        print("Compliance status:", retrieved.compliance_status)
        print("Quality score:", retrieved.quality_score)
        print("Violations stored:", len(retrieved.violations))
        print("Evidence stored:", len(retrieved.evidence))

        # Retrieve organization evaluations.
        evaluations = get_organization_evaluations(
            db=db,
            organization_id=1,
        )

        print("Organization evaluations:", len(evaluations))

        # Retrieve conversation evaluation history.
        history = get_conversation_evaluations(
            db=db,
            organization_id=1,
            conversation_id=1,
        )

        print("Conversation evaluation history:", len(history))

    except Exception:
        db.rollback()
        raise

    finally:
        # Remove the temporary test record.
        if saved_evaluation is not None:
            db.delete(saved_evaluation)
            db.commit()
            print("Temporary test evaluation removed.")

        db.close()


if __name__ == "__main__":
    main()
