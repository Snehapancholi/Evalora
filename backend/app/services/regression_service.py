import time

from sqlalchemy.orm import Session

from backend.app.models.regression import (
    RegressionTestCase,
    RegressionTestRun,
)
from backend.app.repositories.conversation_repository import (
    get_organization_conversation,
)
from backend.app.schemas.regression import RegressionTestCaseCreate
from backend.app.services.evaluation_service import (
    evaluate_conversation_without_saving,
)


def create_regression_test_case(
    db: Session,
    organization_id: int,
    test_data: RegressionTestCaseCreate,
):
    """Create a regression test case for an organization's conversation."""

    conversation = get_organization_conversation(
        db=db,
        organization_id=organization_id,
        conversation_id=test_data.conversation_id,
    )

    if conversation is None:
        raise ValueError("Conversation not found.")

    test_case = RegressionTestCase(
        organization_id=organization_id,
        conversation_id=test_data.conversation_id,
        name=test_data.name,
        description=test_data.description,
        expected_compliance_status=test_data.expected_compliance_status,
        minimum_quality_score=test_data.minimum_quality_score,
        expected_violation_keyword=test_data.expected_violation_keyword,
    )

    db.add(test_case)
    db.commit()
    db.refresh(test_case)

    return test_case


def list_regression_test_cases(
    db: Session,
    organization_id: int,
):
    """List regression test cases belonging to an organization."""

    return (
        db.query(RegressionTestCase)
        .filter(
            RegressionTestCase.organization_id == organization_id
        )
        .order_by(RegressionTestCase.created_at.desc())
        .all()
    )


def run_regression_test(
    db: Session,
    organization_id: int,
    test_case_id: int,
):
    """Execute one regression test and save its result."""

    test_case = (
        db.query(RegressionTestCase)
        .filter(
            RegressionTestCase.id == test_case_id,
            RegressionTestCase.organization_id == organization_id,
        )
        .first()
    )

    if test_case is None:
        raise ValueError("Regression test case not found.")

    if not test_case.is_active:
        raise ValueError("Regression test case is inactive.")

    start_time = time.perf_counter()

    try:
        # Run the actual AI evaluation without saving a normal evaluation.
        result = evaluate_conversation_without_saving(
            db=db,
            organization_id=organization_id,
            conversation_id=test_case.conversation_id,
        )

        # Check expected compliance status.
        passed = (
            result.compliance_status
            == test_case.expected_compliance_status
        )

        # Check minimum quality score when configured.
        if test_case.minimum_quality_score is not None:
            passed = passed and (
                result.quality_score >= test_case.minimum_quality_score
            )

        # Check expected violation keyword when configured.
        if test_case.expected_violation_keyword:
            keyword = test_case.expected_violation_keyword.casefold()

            violation_text = " ".join(
                " ".join([
                    violation.category,
                    violation.description,
                    violation.agent_statement,
                    violation.policy_requirement,
                    violation.suggested_correction,
                ])
                for violation in result.violations
            ).casefold()

            passed = passed and keyword in violation_text

        actual_result = result.model_dump(mode="json")
        run_status = "passed" if passed else "failed"
        error_message = None

    except Exception as error:
        db.rollback()

        actual_result = None
        run_status = "error"
        error_message = str(error)

    execution_time = round(
        time.perf_counter() - start_time,
        3,
    )

    test_run = RegressionTestRun(
        test_case_id=test_case.id,
        status=run_status,
        actual_result=actual_result,
        execution_time=execution_time,
        error_message=error_message,
    )

    db.add(test_run)
    db.commit()
    db.refresh(test_run)

    return test_run