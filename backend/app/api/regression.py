from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.app.db.database import get_db
from backend.app.schemas.regression import (
    RegressionTestCaseCreate,
    RegressionTestCaseResponse,
    RegressionTestExecutionResponse,
    RegressionTestRunResponse,
    RegressionTestSuiteResponse,
)
from backend.app.services.regression_service import (
    create_regression_test_case,
    list_regression_test_cases,
    run_regression_test,
)


router = APIRouter(
    prefix="/api/v1/regression",
    tags=["Regression Testing"],
)


@router.post(
    "/test-cases",
    response_model=RegressionTestCaseResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_test_case(
    test_data: RegressionTestCaseCreate,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    try:
        return create_regression_test_case(
            db=db,
            organization_id=organization_id,
            test_data=test_data,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        )


@router.get(
    "/test-cases",
    response_model=list[RegressionTestCaseResponse],
)
def get_test_cases(
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    return list_regression_test_cases(
        db=db,
        organization_id=organization_id,
    )


@router.post(
    "/run-suite",
    response_model=RegressionTestSuiteResponse,
)
def run_test_suite(
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    test_cases = list_regression_test_cases(
        db=db,
        organization_id=organization_id,
    )

    active_cases = [
        test_case for test_case in test_cases
        if test_case.is_active
    ]

    results = []

    for test_case in active_cases:
        run = run_regression_test(
            db=db,
            organization_id=organization_id,
            test_case_id=test_case.id,
        )

        results.append(
            RegressionTestExecutionResponse(
                test_case=test_case,
                run=run,
            )
        )

    return RegressionTestSuiteResponse(
        total=len(results),
        passed=sum(item.run.status == "passed" for item in results),
        failed=sum(item.run.status == "failed" for item in results),
        errors=sum(item.run.status == "error" for item in results),
        results=results,
    )


@router.post(
    "/test-cases/{test_case_id}/run",
    response_model=RegressionTestRunResponse,
)
def execute_test_case(
    test_case_id: int,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    try:
        return run_regression_test(
            db=db,
            organization_id=organization_id,
            test_case_id=test_case_id,
        )

    except ValueError as error:
        message = str(error)

        error_status = (
            status.HTTP_404_NOT_FOUND
            if "not found" in message.lower()
            else status.HTTP_400_BAD_REQUEST
        )

        raise HTTPException(
            status_code=error_status,
            detail=message,
        )


@router.get(
    "/test-cases/{test_case_id}/runs",
    response_model=list[RegressionTestRunResponse],
)
def get_test_runs(
    test_case_id: int,
    organization_id: int = Query(gt=0),
    db: Session = Depends(get_db),
):
    from backend.app.models.regression import (
        RegressionTestCase,
        RegressionTestRun,
    )

    test_case = (
        db.query(RegressionTestCase)
        .filter(
            RegressionTestCase.id == test_case_id,
            RegressionTestCase.organization_id == organization_id,
        )
        .first()
    )

    if test_case is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Regression test case not found.",
        )

    return (
        db.query(RegressionTestRun)
        .filter(
            RegressionTestRun.test_case_id == test_case_id
        )
        .order_by(RegressionTestRun.executed_at.desc())
        .all()
    )
    
    