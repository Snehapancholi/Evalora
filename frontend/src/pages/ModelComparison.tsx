
import { useEffect, useState } from 'react'
import {
  GitCompareArrows,
  BrainCircuit,
  ShieldAlert,
  AlertTriangle,
  FileText,
  TrendingUp,
  Clock,
} from 'lucide-react'

const API_BASE_URL = 'http://127.0.0.1:8000'
const ORGANIZATION_ID = 1

type Conversation = {
  id: number
  title: string
  source: 'chat' | 'email' | 'call_transcript'
  created_at: string
}

type PolicyEvidence = {
  chunk_id: number
  policy_section: string
  relevant_text: string
}

type PolicyViolation = {
  category: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  description: string
  agent_statement: string
  policy_requirement: string
  evidence: PolicyEvidence[]
  suggested_correction: string
}

type EvaluationResult = {
  compliance_status: 'compliant' | 'violation' | 'insufficient_evidence'
  quality_score: number
  confidence: number
  summary: string
  violations: PolicyViolation[]
  evidence: PolicyEvidence[]
  improvement_suggestion: string
}

type ModelComparisonResult = {
  model_name: string
  evaluation: EvaluationResult
}

type ComparisonResponse = {
  conversation_id: number
  model_a: ModelComparisonResult
  model_b: ModelComparisonResult
  quality_score_difference: number
  confidence_difference: number
  compliance_status_match: boolean
  violation_count_difference: number
}

type ModelName = 'qwen3:4b' | 'llama3.2:3b'

async function getErrorMessage(response: Response, fallback: string) {
  const data = await response.json().catch(() => null)

  if (typeof data?.detail === 'string') return data.detail

  if (Array.isArray(data?.detail)) {
    return data.detail
      .map((item: { msg?: string }) => item.msg || 'Invalid request')
      .join(', ')
  }

  if (typeof data?.message === 'string') return data.message

  return fallback
}

function getModelLabel(model: ModelName) {
  return model === 'qwen3:4b' ? 'Qwen 3:4B' : 'Llama 3.2:3B'
}

function getComplianceLabel(status: EvaluationResult['compliance_status']) {
  if (status === 'compliant') return 'Compliant'
  if (status === 'violation') return 'Policy Violation'
  return 'Insufficient Evidence'
}

function getSeverityClass(severity: PolicyViolation['severity']) {
  return `severity-${severity}`
}

function ModelResultCard({
  result,
  modelLabel,
}: {
  result: ModelComparisonResult
  modelLabel: string
}) {
  const evaluation = result.evaluation
  const confidence = Math.round(evaluation.confidence * 100)

  return (
    <div className="model-result-card">
      <div className="model-result-header">
        <div className="model-result-icon">
          <BrainCircuit size={19} />
        </div>
        <div>
          <span>MODEL</span>
          <h3>{modelLabel}</h3>
        </div>
      </div>

      <div className="model-quality-score">
        <span>Quality Score</span>
        <strong>{evaluation.quality_score}%</strong>
      </div>

      <div className="model-score-track">
        <div style={{ width: `${evaluation.quality_score}%` }} />
      </div>

      <div className="model-result-stat">
        <span>Violations detected</span>
        <strong>{evaluation.violations.length}</strong>
      </div>

      <div className="model-result-stat">
        <span>AI confidence</span>
        <strong>{confidence}%</strong>
      </div>

      <div className="model-result-verdict">
        {evaluation.compliance_status === 'compliant' ? (
          <>Compliant</>
        ) : (
          <>
            <ShieldAlert size={15} />
            {getComplianceLabel(evaluation.compliance_status)}
          </>
        )}
      </div>

      <div className="model-evaluation-summary">
        <strong>Evaluation Summary</strong>
        <p>{evaluation.summary}</p>
      </div>

      {evaluation.violations.length > 0 ? (
        <div className="model-violations">
          <h4>
            <AlertTriangle size={16} />
            Detected Violations
          </h4>

          {evaluation.violations.map((violation, index) => (
            <div className="model-detection" key={index}>
              <div>
                <strong>{violation.category}</strong>

                <span className={getSeverityClass(violation.severity)}>
                  {violation.severity.toUpperCase()}
                </span>

                <p>{violation.description}</p>

                <div className="violation-detail">
                  <strong>Agent statement</strong>
                  <p>{violation.agent_statement}</p>
                </div>

                <div className="violation-detail">
                  <strong>Policy requirement</strong>
                  <p>{violation.policy_requirement}</p>
                </div>

                {violation.evidence.map((evidence, evidenceIndex) => (
                  <div className="violation-detail" key={evidenceIndex}>
                    <strong>
                      Policy evidence: {evidence.policy_section}
                    </strong>
                    <p>{evidence.relevant_text}</p>
                  </div>
                ))}

                <div className="violation-detail">
                  <strong>Suggested correction</strong>
                  <p>{violation.suggested_correction}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="comparison-no-violations">
          No policy violations detected.
        </p>
      )}

      <div className="model-evaluation-summary">
        <strong>Improvement Suggestion</strong>
        <p>{evaluation.improvement_suggestion}</p>
      </div>
    </div>
  )
}

export default function ModelComparison() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [conversationId, setConversationId] = useState('')

  const [modelA, setModelA] = useState<ModelName>('qwen3:4b')
  const [modelB, setModelB] = useState<ModelName>('llama3.2:3b')

  const [comparison, setComparison] =
    useState<ComparisonResponse | null>(null)

  const [loading, setLoading] = useState(true)
  const [comparing, setComparing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadConversations() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/v1/conversations?organization_id=${ORGANIZATION_ID}`
        )

        if (!response.ok) {
          throw new Error(
            await getErrorMessage(
              response,
              'Unable to load conversations.'
            )
          )
        }

        const data: Conversation[] = await response.json()

        setConversations(data)

        if (data.length > 0) {
          setConversationId(String(data[0].id))
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load conversations.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadConversations()
  }, [])

  async function handleCompare() {
    if (!conversationId) {
      setError('Please select a conversation.')
      return
    }

    if (modelA === modelB) {
      setError('Please select two different models.')
      return
    }

    try {
      setComparing(true)
      setError('')
      setComparison(null)

      const response = await fetch(
        `${API_BASE_URL}/api/v1/evaluations/compare?organization_id=${ORGANIZATION_ID}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            conversation_id: Number(conversationId),
            model_a: modelA,
            model_b: modelB,
          }),
        }
      )

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            'Model comparison failed.'
          )
        )
      }

      const result: ComparisonResponse = await response.json()
      setComparison(result)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Model comparison failed.'
      )
    } finally {
      setComparing(false)
    }
  }

  const selectedConversation = conversations.find(
    (conversation) => conversation.id === Number(conversationId)
  )

  return (
    <div className="comparison-page">
      <div className="comparison-header">
        <div>
          <h1>Model Comparison</h1>
          <p>
            Compare AI models using the same customer support conversation.
          </p>
        </div>

        <button
          className="primary-button"
          type="button"
          onClick={handleCompare}
          disabled={
            loading ||
            comparing ||
            !conversationId ||
            modelA === modelB
          }
        >
          {comparing ? (
            <>
              <Clock size={17} />
              Comparing Models...
            </>
          ) : (
            <>
              <GitCompareArrows size={17} />
              Run Comparison
            </>
          )}
        </button>
      </div>

      {error && <div className="evaluations-error">{error}</div>}

      <section className="comparison-config">
        <div className="comparison-config-heading">
          <div>
            <h2>Comparison Configuration</h2>
            <p>Select a conversation and the two models to compare.</p>
          </div>
          <span className="comparison-config-icon">
            <BrainCircuit size={20} />
          </span>
        </div>

        <div className="model-selectors">
          <div className="model-selector">
            <label htmlFor="model-a">MODEL A</label>
            <select
              id="model-a"
              value={modelA}
              onChange={(event) => {
                setModelA(event.target.value as ModelName)
                setComparison(null)
              }}
              disabled={comparing}
            >
              <option value="qwen3:4b">Qwen 3:4B</option>
              <option value="llama3.2:3b">Llama 3.2:3B</option>
            </select>
            <span className="model-description">
              First model configuration
            </span>
          </div>

          <div className="comparison-vs">VS</div>

          <div className="model-selector">
            <label htmlFor="model-b">MODEL B</label>
            <select
              id="model-b"
              value={modelB}
              onChange={(event) => {
                setModelB(event.target.value as ModelName)
                setComparison(null)
              }}
              disabled={comparing}
            >
              <option value="qwen3:4b">Qwen 3:4B</option>
              <option value="llama3.2:3b">Llama 3.2:3B</option>
            </select>
            <span className="model-description">
              Second model configuration
            </span>
          </div>
        </div>

        <div className="comparison-conversation">
          <div className="comparison-conversation-heading">
            <FileText size={17} />
            <h3>Test Conversation</h3>
          </div>

          {loading ? (
            <p>Loading conversations...</p>
          ) : conversations.length === 0 ? (
            <p>No conversations available. Upload a conversation first.</p>
          ) : (
            <>
              <label htmlFor="conversation-select">
                Select Conversation
              </label>

              <select
                id="conversation-select"
                value={conversationId}
                onChange={(event) => {
                  setConversationId(event.target.value)
                  setComparison(null)
                }}
                disabled={comparing}
              >
                {conversations.map((conversation) => (
                  <option
                    key={conversation.id}
                    value={conversation.id}
                  >
                    CONV-{conversation.id} — {conversation.title}
                  </option>
                ))}
              </select>

              {selectedConversation && (
                <div className="selected-comparison-conversation">
                  <strong>{selectedConversation.title}</strong>
                  <p>Conversation ID: CONV-{selectedConversation.id}</p>
                  <p>
                    Channel: {selectedConversation.source.replace('_', ' ')}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {comparing && (
        <div className="comparison-loading">
          <Clock size={20} />
          <div>
            <strong>Running AI model comparison...</strong>
            <p>
              Both models are evaluating the same conversation and policy
              evidence. This may take a few minutes.
            </p>
          </div>
        </div>
      )}

      {comparison && (
        <>
          <div className="comparison-results-heading">
            <div>
              <h2>Comparison Results</h2>
              <p>
                Actual evaluation results from the selected AI models.
              </p>
            </div>
            <span className="comparison-result-label">
              Live API Results
            </span>
          </div>

          <div className="comparison-result-grid">
            <ModelResultCard
              result={comparison.model_a}
              modelLabel={getModelLabel(modelA)}
            />

            <ModelResultCard
              result={comparison.model_b}
              modelLabel={getModelLabel(modelB)}
            />
          </div>

          <section className="comparison-summary">
            <div className="comparison-summary-heading">
              <TrendingUp size={18} />
              <h2>Comparison Summary</h2>
            </div>

            <div className="comparison-summary-row">
              <span>Quality score difference</span>
              <strong>
                {comparison.quality_score_difference} percentage points
              </strong>
            </div>

            <div className="comparison-summary-row">
              <span>Violation count difference</span>
              <strong>
                {comparison.violation_count_difference}
              </strong>
            </div>

            <div className="comparison-summary-row">
              <span>Confidence difference</span>
              <strong>
                {Math.round(comparison.confidence_difference * 100)}
                percentage points
              </strong>
            </div>

            <div className="comparison-summary-row">
              <span>Compliance decision</span>
              <strong>
                {comparison.compliance_status_match
                  ? 'Both models agree'
                  : 'Models disagree'}
              </strong>
            </div>

            <div className="comparison-winner">
              <GitCompareArrows size={17} />
              {comparison.model_a.evaluation.quality_score >
              comparison.model_b.evaluation.quality_score
                ? `${getModelLabel(modelA)} returned the higher quality score.`
                : comparison.model_b.evaluation.quality_score >
                    comparison.model_a.evaluation.quality_score
                  ? `${getModelLabel(modelB)} returned the higher quality score.`
                  : 'Both models returned the same quality score.'}
            </div>
          </section>
        </>
      )}

      {!comparison && !comparing && (
        <p className="comparison-note">
          Select a conversation and two different models, then run a
          comparison to see actual AI evaluation results.
        </p>
      )}
    </div>
  )
}
