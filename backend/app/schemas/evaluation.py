
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class PolicyEvidence(BaseModel):
    chunk_id: int
    policy_section: str
    relevant_text: str


class PolicyViolation(BaseModel):
    category: str
    severity: Literal["low", "medium", "high", "critical"]
    description: str
    agent_statement: str
    policy_requirement: str
    evidence: list[PolicyEvidence] = Field(default_factory=list)
    suggested_correction: str


class EvaluationResult(BaseModel):
    compliance_status: Literal[
        "compliant",
        "violation",
        "insufficient_evidence",
    ]

    quality_score: int = Field(ge=0, le=100)
    confidence: float = Field(ge=0.0, le=1.0)
    summary: str
    violations: list[PolicyViolation] = Field(default_factory=list)
    evidence: list[PolicyEvidence] = Field(default_factory=list)
    improvement_suggestion: str


class EvaluationReviewUpdate(BaseModel):
    review_status: Literal["approved", "rejected"]
    reviewer_comment: str | None = None


class EvaluationResponse(EvaluationResult):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    conversation_id: int
    review_status: Literal["pending", "approved", "rejected"]
    reviewer_comment: str | None = None
    reviewed_at: datetime | None = None
    created_at: datetime
    
    

class ModelComparisonRequest(BaseModel):
    conversation_id: int = Field(gt=0)
    model_a: Literal["qwen3:4b", "llama3.2:3b"]
    model_b: Literal["qwen3:4b", "llama3.2:3b"]


class ModelComparisonResult(BaseModel):
    model_name: str
    evaluation: EvaluationResult


class ModelComparisonResponse(BaseModel):
    conversation_id: int
    model_a: ModelComparisonResult
    model_b: ModelComparisonResult
    quality_score_difference: int
    confidence_difference: float
    compliance_status_match: bool
    violation_count_difference: int

