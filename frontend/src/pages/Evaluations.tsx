
import { useEffect, useState } from 'react'
import {
  Search,
  ClipboardCheck,
  ShieldAlert,
  TrendingUp,
  Clock,
  Eye,
  CheckCircle2,
  AlertTriangle,
  MinusCircle,
  X,
  FileText,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

const API_BASE_URL = 'http://127.0.0.1:8000'
const ORGANIZATION_ID = 1
const DEMO_CONVERSATION_ID = 1
const PAGE_SIZE = 5

type PolicyEvidence = {
  chunk_id: number
  policy_section: string
  relevant_text: string
}

type PolicyViolation = {
  category: string
  severity: string
  description: string
  agent_statement: string
  policy_requirement: string
  suggested_correction: string
  evidence: PolicyEvidence[]
}

type Evaluation = {
  id: number
  organization_id: number
  conversation_id: number
  compliance_status: 'compliant' | 'violation' | 'insufficient_evidence'
  quality_score: number
  confidence: number
  summary: string
  violations: PolicyViolation[]
  evidence: PolicyEvidence[]
  improvement_suggestion: string
  created_at: string
}

function getStatus(status: Evaluation['compliance_status']) {
  if (status === 'compliant') return 'Passed'
  if (status === 'violation') return 'Failed'
  return 'Review Required'
}

function EvaluationStatus({ status }: { status: string }) {
  if (status === 'Passed') {
    return (
      <span className="evaluation-status passed">
        <CheckCircle2 size={14} />
        Passed
      </span>
    )
  }

  if (status === 'Failed') {
    return (
      <span className="evaluation-status failed">
        <AlertTriangle size={14} />
        Failed
      </span>
    )
  }

  return (
    <span className="evaluation-status review">
      <Clock size={14} />
      Review Required
    </span>
  )
}

export default function Evaluations() {
  const [evaluations, setEvaluations] = useState<Evaluation[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  const [selectedEvaluation, setSelectedEvaluation] =
    useState<Evaluation | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  async function fetchEvaluations() {
    try {
      setError('')

      const response = await fetch(
        `${API_BASE_URL}/api/v1/evaluations?organization_id=${ORGANIZATION_ID}`
      )

      if (!response.ok) {
        throw new Error('Unable to load evaluations.')
      }

      const data: Evaluation[] = await response.json()
      setEvaluations(data)
      setCurrentPage(1)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function openEvaluation(evaluationId: number) {
    try {
      setSelectedEvaluation(null)
      setDetailLoading(true)
      setError('')

      const response = await fetch(
        `${API_BASE_URL}/api/v1/evaluations/${evaluationId}?organization_id=${ORGANIZATION_ID}`
      )

      if (!response.ok) {
        throw new Error('Unable to load evaluation details.')
      }

      const data: Evaluation = await response.json()
      setSelectedEvaluation(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load evaluation details.'
      )
    } finally {
      setDetailLoading(false)
    }
  }

  async function handleNewEvaluation() {
    try {
      setCreating(true)
      setError('')

      const response = await fetch(
        `${API_BASE_URL}/api/v1/evaluations?organization_id=${ORGANIZATION_ID}&conversation_id=${DEMO_CONVERSATION_ID}`,
        { method: 'POST' }
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => null)
        throw new Error(
          errorData?.detail || 'Evaluation failed.'
        )
      }

      const newEvaluation: Evaluation = await response.json()

      setEvaluations((current) => [
        newEvaluation,
        ...current,
      ])

      setCurrentPage(1)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Evaluation failed.'
      )
    } finally {
      setCreating(false)
    }
  }

  function closeEvaluation() {
    setSelectedEvaluation(null)
    setDetailLoading(false)
  }

  useEffect(() => {
    fetchEvaluations()
  }, [])

  const filteredEvaluations = evaluations.filter((evaluation) => {
    const evaluationId = `EV-${evaluation.id}`

    const matchesSearch =
      evaluationId.toLowerCase().includes(search.toLowerCase()) ||
      evaluation.summary.toLowerCase().includes(search.toLowerCase()) ||
      String(evaluation.conversation_id).includes(search)

    const matchesStatus =
      statusFilter === 'All Statuses' ||
      getStatus(evaluation.compliance_status) === statusFilter

    return matchesSearch && matchesStatus
  })

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEvaluations.length / PAGE_SIZE)
  )

  const startIndex = (currentPage - 1) * PAGE_SIZE
  const endIndex = Math.min(
    startIndex + PAGE_SIZE,
    filteredEvaluations.length
  )

  const paginatedEvaluations = filteredEvaluations.slice(
    startIndex,
    endIndex
  )

  const totalEvaluations = evaluations.length

  const passedEvaluations = evaluations.filter(
    (evaluation) => evaluation.compliance_status === 'compliant'
  ).length

  const totalViolations = evaluations.reduce(
    (total, evaluation) => total + evaluation.violations.length,
    0
  )

  const averageScore =
    totalEvaluations > 0
      ? (
          evaluations.reduce(
            (total, evaluation) => total + evaluation.quality_score,
            0
          ) / totalEvaluations
        ).toFixed(1)
      : '0'

  return (
    <div className="evaluations-page">
      <div className="evaluations-header">
        <div>
          <h1>AI Evaluations</h1>
          <p>
            Review AI-powered quality assessments of customer conversations.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={handleNewEvaluation}
          disabled={creating}
        >
          <ClipboardCheck size={17} />
          {creating ? 'Evaluating...' : 'New Evaluation'}
        </button>
      </div>

      {error && (
        <div className="evaluations-error">
          {error}
        </div>
      )}

      <div className="evaluation-metrics">
        <div className="evaluation-metric-card">
          <div className="evaluation-metric-icon purple">
            <ClipboardCheck size={19} />
          </div>
          <span>Total Evaluations</span>
          <strong>{totalEvaluations}</strong>
          <small>Retrieved from backend</small>
        </div>

        <div className="evaluation-metric-card">
          <div className="evaluation-metric-icon green">
            <CheckCircle2 size={19} />
          </div>
          <span>Passed Evaluations</span>
          <strong>{passedEvaluations}</strong>
          <small>
            {totalEvaluations > 0
              ? `${((passedEvaluations / totalEvaluations) * 100).toFixed(1)}% pass rate`
              : 'No evaluations yet'}
          </small>
        </div>

        <div className="evaluation-metric-card">
          <div className="evaluation-metric-icon red">
            <ShieldAlert size={19} />
          </div>
          <span>Policy Violations</span>
          <strong>{totalViolations}</strong>
          <small>Across evaluated conversations</small>
        </div>

        <div className="evaluation-metric-card">
          <div className="evaluation-metric-icon blue">
            <TrendingUp size={19} />
          </div>
          <span>Average Quality Score</span>
          <strong>{averageScore}%</strong>
          <small>Calculated from saved evaluations</small>
        </div>
      </div>

      <div className="evaluations-panel">
        <div className="evaluations-panel-header">
          <div>
            <h2>Evaluation History</h2>
            <p>View and track the quality of evaluated conversations.</p>
          </div>

          <span className="evaluation-count">
            {filteredEvaluations.length} evaluations
          </span>
        </div>

        <div className="evaluations-toolbar">
          <div className="evaluations-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search by conversation or evaluation ID..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setCurrentPage(1)
              }}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value)
              setCurrentPage(1)
            }}
          >
            <option>All Statuses</option>
            <option>Passed</option>
            <option>Failed</option>
            <option>Review Required</option>
          </select>
        </div>

        <div className="evaluations-table-wrapper">
          <table className="evaluations-table">
            <thead>
              <tr>
                <th>EVALUATION ID</th>
                <th>CONVERSATION</th>
                <th>QUALITY SCORE</th>
                <th>VIOLATIONS</th>
                <th>DATE</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {paginatedEvaluations.map((evaluation) => {
                const status = getStatus(evaluation.compliance_status)

                return (
                  <tr key={evaluation.id}>
                    <td className="evaluation-id">
                      EV-{evaluation.id}
                    </td>

                    <td className="evaluation-conversation">
                      Conversation #{evaluation.conversation_id}
                    </td>

                    <td>
                      <div className="evaluation-score">
                        <strong>{evaluation.quality_score}%</strong>
                        <div className="score-track">
                          <div
                            className={`score-fill ${
                              evaluation.quality_score >= 85
                                ? 'high'
                                : evaluation.quality_score >= 70
                                  ? 'medium'
                                  : 'low'
                            }`}
                            style={{
                              width: `${evaluation.quality_score}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`violation-count ${
                          evaluation.violations.length > 0
                            ? 'has-violations'
                            : ''
                        }`}
                      >
                        {evaluation.violations.length > 0 ? (
                          <AlertTriangle size={13} />
                        ) : (
                          <MinusCircle size={13} />
                        )}
                        {evaluation.violations.length}
                      </span>
                    </td>

                    <td>
                      {new Date(evaluation.created_at).toLocaleDateString()}
                    </td>

                    <td>
                      <EvaluationStatus status={status} />
                    </td>

                    <td>
                      <button
                        className="evaluation-view-button"
                        title="View evaluation"
                        onClick={() => openEvaluation(evaluation.id)}
                      >
                        <Eye size={17} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {loading && (
            <div className="evaluations-empty">
              Loading evaluations...
            </div>
          )}

          {!loading && filteredEvaluations.length === 0 && (
            <div className="evaluations-empty">
              <Search size={28} />
              <h3>No evaluations found</h3>
              <p>Try a different search term or status filter.</p>
            </div>
          )}
        </div>

        {!loading && filteredEvaluations.length > 0 && (
          <div className="evaluations-pagination">
            <span className="evaluations-pagination-info">
              Showing {startIndex + 1}–{endIndex} of {filteredEvaluations.length}
            </span>

            <div className="evaluations-pagination-controls">
              <button
                type="button"
                className="pagination-button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft size={16} />
                Previous
              </button>

              <span className="pagination-page">
                Page {currentPage} of {totalPages}
              </span>

              <button
                type="button"
                className="pagination-button"
                onClick={() =>
                  setCurrentPage((page) => Math.min(totalPages, page + 1))
                }
                disabled={currentPage === totalPages}
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {(detailLoading || selectedEvaluation) && (
        <div
          className="evaluation-modal-backdrop"
          onClick={closeEvaluation}
        >
          <div
            className="evaluation-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="evaluation-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="evaluation-modal-header">
              <div>
                <span className="evaluation-modal-eyebrow">
                  Evaluation details
                </span>
                <h2 id="evaluation-modal-title">
                  {selectedEvaluation
                    ? `Evaluation EV-${selectedEvaluation.id}`
                    : 'Loading evaluation...'}
                </h2>
              </div>

              <button
                className="evaluation-modal-close"
                onClick={closeEvaluation}
                aria-label="Close evaluation details"
              >
                <X size={20} />
              </button>
            </div>

            {detailLoading && (
              <div className="evaluation-modal-loading">
                Loading saved evaluation details...
              </div>
            )}

            {selectedEvaluation && (
              <div className="evaluation-modal-body">
                <div className="evaluation-detail-overview">
                  <div className="evaluation-detail-score">
                    <span>Quality score</span>
                    <strong>{selectedEvaluation.quality_score}%</strong>
                  </div>

                  <div className="evaluation-detail-confidence">
                    <span>AI confidence</span>
                    <strong>
                      {(selectedEvaluation.confidence * 100).toFixed(0)}%
                    </strong>
                  </div>

                  <div className="evaluation-detail-status">
                    <span>Status</span>
                    <EvaluationStatus
                      status={getStatus(selectedEvaluation.compliance_status)}
                    />
                  </div>
                </div>

                <section className="evaluation-detail-section">
                  <h3>AI Evaluation Summary</h3>
                  <p>{selectedEvaluation.summary}</p>
                </section>

                <section className="evaluation-detail-section">
                  <h3>
                    <ShieldAlert size={17} />
                    Policy Violations ({selectedEvaluation.violations.length})
                  </h3>

                  {selectedEvaluation.violations.length === 0 ? (
                    <p>No policy violations were identified.</p>
                  ) : (
                    selectedEvaluation.violations.map((violation, index) => (
                      <div
                        className="evaluation-violation-card"
                        key={`${violation.category}-${index}`}
                      >
                        <div className="evaluation-violation-heading">
                          <h4>{violation.category}</h4>
                          <span
                            className={`severity-badge ${violation.severity.toLowerCase()}`}
                          >
                            {violation.severity}
                          </span>
                        </div>

                        <p>{violation.description}</p>

                        <div className="evaluation-comparison">
                          <div>
                            <span>Agent statement</span>
                            <p>{violation.agent_statement}</p>
                          </div>

                          <div>
                            <span>Official policy requirement</span>
                            <p>{violation.policy_requirement}</p>
                          </div>
                        </div>

                        <div className="evaluation-correction">
                          <strong>Suggested correction</strong>
                          <p>{violation.suggested_correction}</p>
                        </div>
                      </div>
                    ))
                  )}
                </section>

                <section className="evaluation-detail-section">
                  <h3>
                    <FileText size={17} />
                    Retrieved Policy Evidence
                  </h3>

                  {selectedEvaluation.evidence.length === 0 ? (
                    <p>No policy evidence was attached to this evaluation.</p>
                  ) : (
                    selectedEvaluation.evidence.map((item, index) => (
                      <div
                        className="evaluation-evidence-card"
                        key={`${item.chunk_id}-${index}`}
                      >
                        <strong>{item.policy_section}</strong>
                        <p>{item.relevant_text}</p>
                        <small>Policy chunk ID: {item.chunk_id}</small>
                      </div>
                    ))
                  )}
                </section>

                <section className="evaluation-detail-section">
                  <h3>Improvement Suggestion</h3>
                  <p>{selectedEvaluation.improvement_suggestion}</p>
                </section>

                <div className="evaluation-modal-footer">
                  <span>
                    Conversation #{selectedEvaluation.conversation_id}
                  </span>
                  <span>
                    {new Date(selectedEvaluation.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
