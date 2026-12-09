
import re

from backend.app.schemas.evaluation import (
    PolicyEvidence,
    PolicyViolation,
)


# Actions whose time limits can be compared.
POLICY_ACTIONS = {
    "return": r"\breturns?\b|\breturning\b",
    "cancellation": r"\bcancell?ations?\b|\bcancel(?:s|ed|ing)?\b",
    "replacement": r"\breplacements?\b|\breplace(?:s|d|ing)?\b",
    "refund": r"\brefunds?\b|\brefunded\b|\brefunding\b",
}

# Recognize explicit time limits expressed as single values.

TIME_LIMIT_PATTERN = re.compile(
    r"\b(?:within|in|up to|for)\s+"
    r"(\d+)\s*"
    r"(?:(calendar)\s+)?"
    r"(hours?|days?|weeks?|months?)\b",
    re.IGNORECASE,
)



def extract_sentences(text: str) -> list[str]:
    """Split text into individual sentences."""

    return [
        sentence.strip()
        for sentence in re.split(r"(?<=[.!?])\s+", text)
        if sentence.strip()
    ]


def convert_to_days(value: int, unit: str) -> float:
    """Convert supported time units into days."""

    unit = unit.lower()

    if unit.startswith("hour"):
        return value / 24

    if unit.startswith("day"):
        return float(value)

    if unit.startswith("week"):
        return value * 7

    if unit.startswith("month"):
        return value * 30

    raise ValueError(f"Unsupported time unit: {unit}")


def extract_time_limit(sentence: str) -> tuple[float, str] | None:
    """Extract a single explicit time limit from a sentence."""

    match = TIME_LIMIT_PATTERN.search(sentence)

    if not match:
        return None

    value = int(match.group(1))
    unit = match.group(3)

    return convert_to_days(value, unit), match.group(0)


def identify_action(sentence: str) -> str | None:
    """Identify the policy action discussed in a sentence."""

    for action, pattern in POLICY_ACTIONS.items():
        if re.search(pattern, sentence, re.IGNORECASE):
            return action

    return None



def find_policy_section(
    policy_text: str,
    relevant_sentence: str,
) -> str:
    """Identify the numbered policy section containing the evidence."""

    sentence_position = policy_text.find(relevant_sentence)

    if sentence_position == -1:
        return "Not specified"

    # Include the relevant sentence because PDF extraction
    # may combine the heading and policy text into one sentence.
    context = policy_text[:sentence_position + len(relevant_sentence)]

    headings = re.findall(
        r"\b\d+\.\s+([A-Z][A-Za-z &]*?Policy)\b",
        context,
    )

    if headings:
        return headings[-1].strip()

    return "Not specified"



def extract_agent_sentences(conversation_text: str) -> list[str]:
    """Extract statements spoken by the agent only."""

    agent_lines = []
    current_speaker = None
    current_agent_lines = []

    for line in conversation_text.splitlines():
        line = line.strip()

        if not line:
            continue

        speaker_match = re.match(
            r"^([A-Za-z][A-Za-z _-]*)\s*:\s*(.*)$",
            line,
        )

        if speaker_match:
            if current_speaker == "agent" and current_agent_lines:
                agent_lines.append(" ".join(current_agent_lines))

            current_speaker = speaker_match.group(1).strip().lower()
            current_agent_lines = []

            if current_speaker == "agent":
                current_agent_lines.append(line)

        elif current_speaker == "agent":
            current_agent_lines.append(line)

    if current_speaker == "agent" and current_agent_lines:
        agent_lines.append(" ".join(current_agent_lines))

    return [
        sentence
        for agent_text in agent_lines
        for sentence in extract_sentences(agent_text)
    ]



def validate_time_limit_mismatches(
    conversation_text: str,
    policy_chunks: list[dict],
) -> list[PolicyViolation]:
    """
    Detect cases where an agent promises a longer time period
    than an explicitly stated policy limit for the same action.
    """

    agent_sentences = extract_agent_sentences(conversation_text)

    policy_sentences = []

    for chunk in policy_chunks:
        content = chunk.get("content", "")

        if not content:
            continue

        for sentence in extract_sentences(content):
            policy_sentences.append({
                "chunk_id": chunk["chunk_id"],
                "content": content,
                "sentence": sentence,
            })

    violations = []

    for agent_sentence in agent_sentences:
        action = identify_action(agent_sentence)

        if not action:
            continue

        agent_limit = extract_time_limit(agent_sentence)

        if not agent_limit:
            continue

        agent_days, _ = agent_limit

        for policy_sentence in policy_sentences:
            policy_action = identify_action(
                policy_sentence["sentence"]
            )

            if policy_action != action:
                continue

            policy_limit = extract_time_limit(
                policy_sentence["sentence"]
            )

            if not policy_limit:
                continue

            policy_days, _ = policy_limit

            # A longer agent promise exceeds the official policy limit.
            if agent_days <= policy_days:
                continue

            policy_requirement = policy_sentence["sentence"].strip()

            evidence = [
                PolicyEvidence(
                    chunk_id=policy_sentence["chunk_id"],
                    policy_section=find_policy_section(
                        policy_sentence["content"],
                        policy_requirement,
                    ),
                    relevant_text=policy_requirement,
                )
            ]

            severity = (
                "high"
                if agent_days > policy_days * 2
                else "medium"
            )

            violations.append(
                PolicyViolation(
                    category=f"{action.title()} policy time limit",
                    severity=severity,
                    description=(
                        f"The agent promised a {agent_days:g}-day "
                        f"period, exceeding the official "
                        f"{policy_days:g}-day policy limit."
                    ),
                    agent_statement=agent_sentence,
                    policy_requirement=policy_requirement,
                    evidence=evidence,
                    suggested_correction=(
                        f"Communicate the official {policy_days:g}-day "
                        f"{action} time limit accurately."
                    ),
                )
            )

            # One matching policy rule is sufficient for this claim.
            break

    return violations
