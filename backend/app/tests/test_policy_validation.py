
import pytest

from backend.app.services.policy_validation_service import (
    validate_time_limit_mismatches,
)


POLICY_CHUNKS = [
    {
        "chunk_id": 1,
        "content": """
        1. Product Return Policy

        Customers can return eligible products within
        7 calendar days of delivery.
        """,
    }
]


def test_correct_return_period_has_no_violation():
    conversation = (
        "Agent: You can return the product within 7 days."
    )

    violations = validate_time_limit_mismatches(
        conversation,
        POLICY_CHUNKS,
    )

    assert violations == []


def test_longer_return_period_detects_violation():
    conversation = (
        "Agent: You can return the product within 30 days."
    )

    violations = validate_time_limit_mismatches(
        conversation,
        POLICY_CHUNKS,
    )

    assert len(violations) == 1
    assert violations[0].severity == "high"
    assert violations[0].evidence[0].policy_section == (
        "Product Return Policy"
    )


def test_missing_policy_limit_does_not_create_violation():
    conversation = (
        "Agent: You can return the product within 30 days."
    )

    unrelated_policy = [
        {
            "chunk_id": 2,
            "content": (
                "Customers should contact support for assistance."
            ),
        }
    ]

    violations = validate_time_limit_mismatches(
        conversation,
        unrelated_policy,
    )

    assert violations == []

def test_replacement_deadline_detects_violation():
    policy = [
        {
            "chunk_id": 3,
            "content": """
            4. Replacement Policy

            Replacement requests must be submitted
            within 48 hours of delivery.
            """,
        }
    ]

    conversation = (
        "Agent: You can request a replacement within 72 hours."
    )

    violations = validate_time_limit_mismatches(
        conversation,
        policy,
    )

    assert len(violations) == 1
    assert violations[0].severity == "medium"
    assert violations[0].evidence[0].policy_section == (
        "Replacement Policy"
    )
    
def test_shorter_agent_period_is_not_a_violation():
    conversation = (
        "Agent: You can return the product within 5 days."
    )

    violations = validate_time_limit_mismatches(
        conversation,
        POLICY_CHUNKS,
    )

    assert violations == []
    
    
def test_customer_statement_is_not_flagged_as_agent_violation():
    conversation = """
    Customer: I was told I could return the product within 30 days.
    Agent: Let me check the official return policy.
    """

    violations = validate_time_limit_mismatches(
        conversation,
        POLICY_CHUNKS,
    )

    assert violations == []
    
    
def test_multiple_agent_statements_detect_violation():
    conversation = """
    Customer: Can I return my product?

    Agent: I can help you with that.
    Agent: Our return policy allows returns within 30 days.
    Agent: The product must be unused.
    """

    violations = validate_time_limit_mismatches(
        conversation,
        POLICY_CHUNKS,
    )

    assert len(violations) == 1
    assert "30 days" in violations[0].agent_statement
    
    
def test_duplicate_policy_evidence_does_not_duplicate_violation():
    duplicate_policy_chunks = [
        POLICY_CHUNKS[0],
        {
            "chunk_id": 10,
            "content": """
            1. Product Return Policy

            Customers can return eligible products within
            7 calendar days of delivery.
            """,
        },
    ]

    conversation = (
        "Agent: You can return the product within 30 days."
    )

    violations = validate_time_limit_mismatches(
        conversation,
        duplicate_policy_chunks,
    )

    assert len(violations) == 1