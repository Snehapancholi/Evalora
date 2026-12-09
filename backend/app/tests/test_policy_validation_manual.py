
from backend.app.services.policy_validation_service import (
    validate_time_limit_mismatches,
)


policy_chunks = [
    {
        "chunk_id": 1,
        "content": """
        Evalora Customer Support Policy

        1. Product Return Policy

        Customers can return eligible products within
        7 calendar days of delivery.

        Products must be unused and returned in their
        original packaging.
        """,
    }
]

conversation = """
Customer: My product was delivered 10 days ago.
Can I still return it?

Agent: Yes, you can return the product within 30 days.
"""


violations = validate_time_limit_mismatches(
    conversation_text=conversation,
    policy_chunks=policy_chunks,
)

print("\nVALIDATION RESULTS:")

if not violations:
    print("No policy violations detected.")

for violation in violations:
    print("\nCategory:", violation.category)
    print("Severity:", violation.severity)
    print("Description:", violation.description)
    print("Agent statement:", violation.agent_statement)
    print("Policy requirement:", violation.policy_requirement)

    print("\nEvidence:")

    for evidence in violation.evidence:
        print("Chunk ID:", evidence.chunk_id)
        print("Section:", evidence.policy_section)
        print("Text:", evidence.relevant_text)
