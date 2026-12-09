from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from backend.app.schemas.evaluation import EvaluationResult


class RegressionTestCaseCreate(BaseModel):
    conversation_id: int = Field(gt=0)
    name: str = Field(min_length=1, max_length=200)
    description: str | None = None

    expected_compliance_status: Literal[
        "compliant",
        "violation",
        "insufficient_evidence",
    ]

    minimum_quality_score: int | None = Field(
        default=None,
        ge=0,
        le=100,
    )

    expected_violation_keyword: str | None = Field(
        default=None,
        max_length=200,
    )


class RegressionTestCaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    conversation_id: int
    name: str
    description: str | None
    expected_compliance_status: str
    minimum_quality_score: int | None
    expected_violation_keyword: str | None
    is_active: bool
    created_at: datetime


class RegressionTestRunResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    test_case_id: int
    status: Literal["passed", "failed", "error"]
    actual_result: EvaluationResult | None
    execution_time: float | None
    error_message: str | None
    executed_at: datetime


class RegressionTestExecutionResponse(BaseModel):
    test_case: RegressionTestCaseResponse
    run: RegressionTestRunResponse


class RegressionTestSuiteResponse(BaseModel):
    total: int
    passed: int
    failed: int
    errors: int
    results: list[RegressionTestExecutionResponse]
    