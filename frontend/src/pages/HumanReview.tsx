
import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  ShieldAlert,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  MessageSquare,
  ChevronRight,
} from 'lucide-react'

const API_BASE_URL = 'http://127.0.0.1:8000'
const ORGANIZATION_ID = 1

type ReviewStatus = 'pending' | 'approved' | 'rejected'
type ReviewFilter = 'Pending' | 'Approved' | 'Rejected' | 'All'

interface PolicyEvidence {
  chunk_id: number
  policy_section: string
  relevant_text: string
}

interface PolicyViolation {
  category: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  description: string
  agent_statement: string
  policy_requirement: string
  evidence: PolicyEvidence[]
  suggested_correction: string
}

interface Evaluation {
  id: number
  organization_id: number
  conversation_id: number
  compliance_status: string
  quality_score: number
  confidence: number
  summary: string
  violations: PolicyViolation[]
  evidence: PolicyEvidence[]
  improvement_suggestion: string
  review_status: ReviewStatus
  reviewer_comment: string | null
  reviewed_at: string | null
  created_at: string
}

interface Conversation {
  id: number
  title: string
}

function formatDate(value: string | null) {
  if (!value) return 'Not reviewed'

  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getSeverity(violations: PolicyViolation[]) {
  if (violations.some((item) => item.severity === 'critical')) {
    return 'Critical'
  }

  if (violations.some((item) => item.severity === 'high')) {
    return 'High'
  }

  if (violations.some((item) => item.severity === 'medium')) {
    return 'Medium'
  }

  if (violations.some((item) => item.severity === 'low')) {
    return 'Low'
  }

  return 'N/A'
}

function getStatusLabel(status: ReviewStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export default function HumanReview() {
  const [reviews, setReviews] = useState<Evaluation[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ReviewFilter>('Pending')
  const [reviewComment, setReviewComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const conversationMap = useMemo(
    () =>
      new Map(
        conversations.map((conversation) => [
          conversation.id,
          conversation.title,
        ]),
      ),
    [conversations],
  )

  const fetchReviews = async () => {
    setLoading(true)
    setError('')

    try {
      const evaluationsResponse = await fetch(
        `${API_BASE_URL}/api/v1/evaluations?organization_id=${ORGANIZATION_ID}`,
      )

      if (!evaluationsResponse.ok) {
        throw new Error('Unable to load evaluations.')
      }

      const evaluationData: Evaluation[] =
        await evaluationsResponse.json()

      setReviews(evaluationData)

      // Conversation titles are supplementary.
      // Evaluations remain available even if this request fails.
      try {
        const conversationsResponse = await fetch(
          `${API_BASE_URL}/api/v1/conversations?organization_id=${ORGANIZATION_ID}`,
        )

        if (conversationsResponse.ok) {
          const conversationData = await conversationsResponse.json()

          setConversations(
            Array.isArray(conversationData)
              ? conversationData
              : conversationData.conversations ?? [],
          )
        }
      } catch {
        console.warn('Could not load conversation titles.')
      }

      setSelectedId((current) => {
        if (
          current !== null &&
          evaluationData.some((review) => review.id === current)
        ) {
          return current
        }

        const firstPending = evaluationData.find(
          (review) =>
            review.compliance_status !== 'compliant' &&
            review.review_status === 'pending',
        )

        return firstPending?.id ?? evaluationData[0]?.id ?? null
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while loading reviews.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReviews()
  }, [])

  const pendingReviews = reviews.filter(
    (review) =>
      review.compliance_status !== 'compliant' &&
      review.review_status === 'pending',
  )

  const visibleReviews = reviews.filter((review) => {
    // Compliant evaluations do not enter the pending review queue.
    // Previously reviewed evaluations remain visible in their history.
    const isReviewable =
      review.compliance_status !== 'compliant' ||
      review.review_status !== 'pending'

    if (!isReviewable) return false

    if (filter !== 'All' && review.review_status !== filter.toLowerCase()) {
      return false
    }

    const conversationTitle =
      conversationMap.get(review.conversation_id) ??
      `Conversation #${review.conversation_id}`

    const violationText = review.violations
      .map((violation) => violation.description)
      .join(' ')

    const searchText = [
      String(review.id),
      conversationTitle,
      review.summary,
      violationText,
    ]
      .join(' ')
      .toLowerCase()

    return searchText.includes(search.toLowerCase())
  })

  const selectedReview =
    reviews.find((review) => review.id === selectedId) ?? null

  const selectedFinding = selectedReview?.violations?.[0] ?? null

  const selectedEvidence = selectedReview
    ? selectedReview.violations.flatMap(
        (violation) => violation.evidence ?? [],
      )
    : []

  const allEvidence = [
    ...(selectedReview?.evidence ?? []),
    ...selectedEvidence,
  ].filter(
    (item, index, array) =>
      array.findIndex(
        (other) =>
          other.chunk_id === item.chunk_id &&
          other.relevant_text === item.relevant_text,
      ) === index,
  )

  useEffect(() => {
    setReviewComment(selectedReview?.reviewer_comment ?? '')
  }, [selectedId, selectedReview?.reviewer_comment])

  const reviewedToday = reviews.filter((review) => {
    if (!review.reviewed_at) return false

    return (
      new Date(review.reviewed_at).toDateString() ===
      new Date().toDateString()
    )
  }).length

  const highSeverityCount = pendingReviews.filter((review) =>
    ['High', 'Critical'].includes(getSeverity(review.violations)),
  ).length

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    if (!selectedReview || saving) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/v1/evaluations/${selectedReview.id}/review?organization_id=${ORGANIZATION_ID}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            review_status: decision,
            reviewer_comment: reviewComment.trim() || null,
          }),
        },
      )

      const responseData = await response.json()

      if (!response.ok) {
        throw new Error(
          responseData.detail ?? 'Unable to save the review decision.',
        )
      }

      const updatedEvaluation = responseData as Evaluation

      setReviews((current) =>
        current.map((review) =>
          review.id === updatedEvaluation.id
            ? updatedEvaluation
            : review,
        ),
      )

      setMessage(
        `Evaluation #${updatedEvaluation.id} ${decision} successfully.`,
      )

      if (filter === 'Pending') {
        const nextPending = pendingReviews.find(
          (review) => review.id !== updatedEvaluation.id,
        )

        setSelectedId(nextPending?.id ?? null)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save the review decision.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="human-review-page">
      <div className="human-review-header">
        <div>
          <h1>Human Review</h1>
          <p>Review AI findings and make the final quality decision.</p>
        </div>
      </div>

      <div className="review-metrics">
        <div className="review-metric-card">
          <Clock size={19} />
          <span>Pending Reviews</span>
          <strong>{pendingReviews.length}</strong>
        </div>

        <div className="review-metric-card">
          <ShieldAlert size={19} />
          <span>High Severity</span>
          <strong>{highSeverityCount}</strong>
        </div>

        <div className="review-metric-card">
          <CheckCircle2 size={19} />
          <span>Reviewed Today</span>
          <strong>{reviewedToday}</strong>
        </div>
      </div>

      {error && (
        <div className="review-error">
          {error}
        </div>
      )}

      {message && (
        <div className="review-success">
          {message}
        </div>
      )}

      <div className="review-workspace">
        <section className="review-queue">
          <div className="review-queue-header">
            <div>
              <h2>Review Queue</h2>
              <p>{visibleReviews.length} items found</p>
            </div>
          </div>

          <div className="review-search">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search reviews..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            className="review-filter"
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as ReviewFilter)
            }
          >
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="All">All reviews</option>
          </select>

          <div className="review-queue-list">
            {loading ? (
              <div className="review-queue-empty">
                <Clock size={22} />
                <p>Loading evaluations...</p>
              </div>
            ) : (
              <>
                {visibleReviews.map((review) => {
                  const severity = getSeverity(review.violations)
                  const conversationTitle =
                    conversationMap.get(review.conversation_id) ??
                    `Conversation #${review.conversation_id}`

                  const findingTitle =
                    review.violations[0]?.description ??
                    (review.compliance_status === 'compliant'
                      ? 'Compliant evaluation'
                      : 'Insufficient policy evidence')

                  return (
                    <button
                      key={review.id}
                      className={`review-queue-item ${
                        selectedId === review.id ? 'active' : ''
                      }`}
                      onClick={() => setSelectedId(review.id)}
                    >
                      <div className="review-item-top">
                        <span>EV-{review.id}</span>
                        <span
                          className={`severity-badge ${
                            severity.toLowerCase()
                          }`}
                        >
                          {severity}
                        </span>
                      </div>

                      <strong>{findingTitle}</strong>
                      <p>{conversationTitle}</p>

                      <div className="review-item-bottom">
                        <span>
                          {getStatusLabel(review.review_status)}
                        </span>
                        <ChevronRight size={15} />
                      </div>
                    </button>
                  )
                })}

                {visibleReviews.length === 0 && (
                  <div className="review-queue-empty">
                    <Search size={22} />
                    <p>
                      {filter === 'Pending'
                        ? 'No pending reviews found.'
                        : 'No matching reviews found.'}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <section className="review-detail">
          {loading ? (
            <div className="review-no-selection">
              <Clock size={34} />
              <h3>Loading review details</h3>
            </div>
          ) : selectedReview ? (
            <>
              <div className="review-detail-header">
                <div>
                  <span className="eyebrow">EVALUATION DETAILS</span>
                  <h2>
                    {selectedFinding?.description ??
                      'Evaluation review'}
                  </h2>
                  <p>
                    EV-{selectedReview.id} ·{' '}
                    {formatDate(selectedReview.created_at)}
                  </p>
                  <p>
                    Conversation:{' '}
                    {conversationMap.get(selectedReview.conversation_id) ??
                      `#${selectedReview.conversation_id}`}
                  </p>
                </div>

                <span className="review-pending-badge">
                  {selectedReview.review_status === 'pending' ? (
                    <Clock size={13} />
                  ) : selectedReview.review_status === 'approved' ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <XCircle size={13} />
                  )}
                  {getStatusLabel(selectedReview.review_status)}
                </span>
              </div>

              <div className="review-context">
                <div>
                  <FileText size={16} />
                  <span>Quality Score</span>
                  <strong>{selectedReview.quality_score}%</strong>
                </div>

                <div>
                  <ShieldAlert size={16} />
                  <span>Compliance</span>
                  <strong>
                    {selectedReview.compliance_status.replace('_', ' ')}
                  </strong>
                </div>

                <div>
                  <AlertTriangle size={16} />
                  <span>Severity</span>
                  <strong>{getSeverity(selectedReview.violations)}</strong>
                </div>
              </div>

              <div className="review-finding">
                <div className="review-section-title">
                  <AlertTriangle size={17} />
                  <h3>AI-Detected Finding</h3>
                </div>

                <p>
                  {selectedFinding?.description ??
                    selectedReview.summary}
                </p>

                {selectedFinding && (
                  <>
                    <p>
                      <strong>Policy requirement:</strong>{' '}
                      {selectedFinding.policy_requirement}
                    </p>
                    <p>
                      <strong>Category:</strong>{' '}
                      {selectedFinding.category}
                    </p>
                    <p>
                      <strong>Suggested correction:</strong>{' '}
                      {selectedFinding.suggested_correction}
                    </p>
                  </>
                )}

                <div className="review-confidence">
                  AI confidence
                  <strong>
                    {Math.round(selectedReview.confidence * 100)}%
                  </strong>
                </div>
              </div>

              {allEvidence.length > 0 && (
                <div className="review-evidence">
                  <div className="review-section-title">
                    <FileText size={17} />
                    <h3>Policy Evidence</h3>
                  </div>

                  {allEvidence.map((item, index) => (
                    <blockquote key={`${item.chunk_id}-${index}`}>
                      <p>{item.relevant_text}</p>
                      <span>
                        Source: {item.policy_section} · Chunk #{item.chunk_id}
                      </span>
                    </blockquote>
                  ))}
                </div>
              )}

              {selectedFinding?.agent_statement && (
                <div className="review-agent-response">
                  <div className="review-section-title">
                    <MessageSquare size={17} />
                    <h3>Agent Statement</h3>
                  </div>
                  <p>"{selectedFinding.agent_statement}"</p>
                </div>
              )}

              <div className="review-finding">
                <div className="review-section-title">
                  <FileText size={17} />
                  <h3>Evaluation Summary</h3>
                </div>
                <p>{selectedReview.summary}</p>

                {selectedReview.improvement_suggestion && (
                  <p>
                    <strong>Improvement:</strong>{' '}
                    {selectedReview.improvement_suggestion}
                  </p>
                )}
              </div>

              {selectedReview.review_status !== 'pending' && (
                <div className="review-agent-response">
                  <div className="review-section-title">
                    <MessageSquare size={17} />
                    <h3>Saved Review Decision</h3>
                  </div>
                  <p>
                    <strong>
                      {getStatusLabel(selectedReview.review_status)}
                    </strong>
                  </p>
                  <p>
                    {selectedReview.reviewer_comment ||
                      'No reviewer comment provided.'}
                  </p>
                  <span>
                    Reviewed: {formatDate(selectedReview.reviewed_at)}
                  </span>
                </div>
              )}

              {selectedReview.review_status === 'pending' && (
                <div className="review-decision">
                  <p>Make your final decision on this evaluation.</p>

                  <textarea
                    className="review-comment-input"
                    placeholder="Add reviewer comments (optional)..."
                    value={reviewComment}
                    onChange={(event) =>
                      setReviewComment(event.target.value)
                    }
                    rows={3}
                    disabled={saving}
                  />

                  <div>
                    <button
                      className="reject-button"
                      onClick={() => handleDecision('rejected')}
                      disabled={saving}
                    >
                      <XCircle size={16} />
                      {saving ? 'Saving...' : 'Reject Finding'}
                    </button>

                    <button
                      className="approve-button"
                      onClick={() => handleDecision('approved')}
                      disabled={saving}
                    >
                      <CheckCircle2 size={16} />
                      {saving ? 'Saving...' : 'Approve Finding'}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="review-no-selection">
              <CheckCircle2 size={34} />
              <h3>No review selected</h3>
              <p>Select a review from the queue to see its details.</p>
            </div>
          )}
        </section>
      </div>

      <p className="human-review-note">
        Review decisions are saved to the Evalora database.
      </p>
    </div>
  )
}
