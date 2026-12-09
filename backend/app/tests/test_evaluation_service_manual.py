
import json

from backend.app.db.database import SessionLocal
from backend.app.repositories.evaluation_repository import (
    get_organization_evaluation,
)
from backend.app.services.evaluation_service import (
    evaluate_saved_conversation,
)


def main():
    db = SessionLocal()

    try:
        saved_evaluation = evaluate_saved_conversation(
            db=db,
            organization_id=1,
            conversation_id=1,
        )

        print("Evaluation saved successfully!")
        print("Evaluation ID:", saved_evaluation.id)
        print("Conversation ID:", saved_evaluation.conversation_id)
        print("Compliance status:", saved_evaluation.compliance_status)
        print("Quality score:", saved_evaluation.quality_score)

        print("\nComplete evaluation:")
        print(
            json.dumps(
                {
                    "compliance_status": saved_evaluation.compliance_status,
                    "quality_score": saved_evaluation.quality_score,
                    "confidence": saved_evaluation.confidence,
                    "summary": saved_evaluation.summary,
                    "violations": saved_evaluation.violations,
                    "evidence": saved_evaluation.evidence,
                    "improvement_suggestion": (
                        saved_evaluation.improvement_suggestion
                    ),
                },
                indent=4,
                ensure_ascii=False,
            )
        )

        retrieved_evaluation = get_organization_evaluation(
            db=db,
            organization_id=1,
            evaluation_id=saved_evaluation.id,
        )

        print("\nRetrieved evaluation:")

        if retrieved_evaluation:
            print("Evaluation ID:", retrieved_evaluation.id)
            print("Compliance status:", retrieved_evaluation.compliance_status)
            print("Quality score:", retrieved_evaluation.quality_score)
        else:
            print("Evaluation not found!")

    finally:
        db.close()


if __name__ == "__main__":
    main()
