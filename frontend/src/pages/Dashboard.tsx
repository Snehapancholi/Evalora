
import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  ArrowDownRight,
  MessagesSquare,
  ShieldAlert,
  Target,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Eye,
} from 'lucide-react'

const API_BASE_URL = 'http://127.0.0.1:8000'
const ORGANIZATION_ID = 1

type Conversation = {
  id: number
  title: string
  created_at: string
}

type Evaluation = {
  id: number
  conversation_id: number
  compliance_status: 'compliant' | 'violation' | 'insufficient_evidence'
  quality_score: number
  violations: {
    category: string
    severity: string
  }[]
  created_at: string
}

function Dashboard() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [evaluations, setEvaluations] = useState<Evaluation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        const [conversationResponse, evaluationResponse] =
          await Promise.all([
            fetch(
              `${API_BASE_URL}/api/v1/conversations?organization_id=${ORGANIZATION_ID}`
            ),
            fetch(
              `${API_BASE_URL}/api/v1/evaluations?organization_id=${ORGANIZATION_ID}`
            ),
          ])

        if (!conversationResponse.ok || !evaluationResponse.ok) {
          throw new Error('Unable to load dashboard data.')
        }

        const conversationData: Conversation[] =
          await conversationResponse.json()

        const evaluationData: Evaluation[] =
          await evaluationResponse.json()

        setConversations(conversationData)
        setEvaluations(evaluationData)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Something went wrong.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [])

  const violationCount = evaluations.filter(
    (evaluation) => evaluation.compliance_status === 'violation'
  ).length

  const pendingReviews = evaluations.filter(
    (evaluation) =>
      evaluation.compliance_status === 'insufficient_evidence'
  ).length

  const averageScore = evaluations.length
    ? evaluations.reduce(
        (total, evaluation) => total + evaluation.quality_score,
        0
      ) / evaluations.length
    : 0

  const scoreCategories = [
    {
      label: 'Excellent (90–100)',
      count: evaluations.filter((e) => e.quality_score >= 90).length,
      className: 'excellent',
    },
    {
      label: 'Good (75–89)',
      count: evaluations.filter(
        (e) => e.quality_score >= 75 && e.quality_score < 90
      ).length,
      className: 'good',
    },
    {
      label: 'Average (60–74)',
      count: evaluations.filter(
        (e) => e.quality_score >= 60 && e.quality_score < 75
      ).length,
      className: 'average',
    },
    {
      label: 'Poor (below 60)',
      count: evaluations.filter((e) => e.quality_score < 60).length,
      className: 'poor',
    },
  ]

  const recentEvaluations = [...evaluations]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )
    .slice(0, 5)

  const conversationMap = new Map(
    conversations.map((conversation) => [
      conversation.id,
      conversation.title,
    ])
  )

  const recentActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (6 - index))

    const count = evaluations.filter((evaluation) => {
      const evaluationDate = new Date(evaluation.created_at)
      return evaluationDate.toDateString() === date.toDateString()
    }).length

    return {
      day: date.toLocaleDateString('en-US', { weekday: 'short' }),
      count,
    }
  })

  const maxActivity = Math.max(
    ...recentActivity.map((day) => day.count),
    1
  )

  const metrics = [
    {
      title: 'Conversations Evaluated',
      value: evaluations.length,
      description: 'Total completed evaluations',
      icon: MessagesSquare,
    },
    {
      title: 'Policy Violations',
      value: violationCount,
      description: 'Evaluations with violations',
      icon: ShieldAlert,
    },
    {
      title: 'Average Quality Score',
      value: `${averageScore.toFixed(1)}%`,
      description: 'Across all evaluations',
      icon: Target,
    },
    {
      title: 'Pending Reviews',
      value: pendingReviews,
      description: 'Insufficient evidence',
      icon: Clock,
    },
  ]

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <span className="eyebrow">OVERVIEW</span>
          <h1>Quality Dashboard</h1>
          <p>Monitor customer support quality and policy compliance.</p>
        </div>

        <div className="dashboard-date">
          <span>Reporting period</span>
          <strong>All recorded evaluations</strong>
        </div>
      </div>

      {error && <div className="evaluations-error">{error}</div>}

      {loading ? (
        <div className="evaluations-empty">Loading dashboard...</div>
      ) : (
        <>
          <div className="metrics-grid">
            {metrics.map((metric) => {
              const Icon = metric.icon

              return (
                <div className="metric-card" key={metric.title}>
                  <div className="metric-top">
                    <span>{metric.title}</span>
                    <div className="metric-icon">
                      <Icon size={19} />
                    </div>
                  </div>

                  <h2>{metric.value}</h2>

                  <div className="metric-footer">
                    <span className="neutral">{metric.description}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="dashboard-grid">
            <section className="dashboard-panel activity-panel">
              <div className="panel-header">
                <div>
                  <h3>Evaluation Activity</h3>
                  <p>Completed evaluations over the last 7 days</p>
                </div>
                <span className="panel-period">Last 7 days</span>
              </div>

              <div className="chart-placeholder">
                <div className="chart-y-labels">
                  <span>{maxActivity}</span>
                  <span>{Math.ceil(maxActivity * 0.75)}</span>
                  <span>{Math.ceil(maxActivity * 0.5)}</span>
                  <span>{Math.ceil(maxActivity * 0.25)}</span>
                  <span>0</span>
                </div>

                <div className="chart-area">
                  <div className="chart-grid-lines">
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>

                  <div className="chart-bars">
                    {recentActivity.map((day) => (
                      <div className="chart-column" key={day.day}>
                        <div
                          className="chart-bar"
                          style={{
                            height: `${(day.count / maxActivity) * 100}%`,
                            minHeight: day.count ? '4px' : '0',
                          }}
                          title={`${day.count} evaluations`}
                        />
                        <span>{day.day}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="dashboard-panel quality-panel">
              <div className="panel-header">
                <div>
                  <h3>Quality Distribution</h3>
                  <p>Evaluation score categories</p>
                </div>
              </div>

              <div className="quality-summary">
                <div className="quality-score">
                  {averageScore.toFixed(1)}%
                </div>
                <span>Average quality score</span>
              </div>

              <div className="quality-legend">
                {scoreCategories.map((category) => {
                  const percentage = evaluations.length
                    ? Math.round(
                        (category.count / evaluations.length) * 100
                      )
                    : 0

                  return (
                    <div key={category.label}>
                      <span className={`legend-dot ${category.className}`} />
                      <span>{category.label}</span>
                      <strong>{percentage}%</strong>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>

          <section className="dashboard-panel recent-panel">
            <div className="panel-header">
              <div>
                <h3>Recent Evaluations</h3>
                <p>Latest customer support quality assessments</p>
              </div>
              <span className="panel-period">
                {evaluations.length} total
              </span>
            </div>

            <div className="table-wrapper">
              <table className="evaluation-table">
                <thead>
                  <tr>
                    <th>Evaluation ID</th>
                    <th>Conversation</th>
                    <th>Quality Score</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {recentEvaluations.map((evaluation) => {
                    const status =
                      evaluation.compliance_status === 'compliant'
                        ? 'Passed'
                        : evaluation.compliance_status === 'violation'
                          ? 'Violation'
                          : 'Needs Review'

                    const type =
                      evaluation.compliance_status === 'compliant'
                        ? 'success'
                        : evaluation.compliance_status === 'violation'
                          ? 'danger'
                          : 'warning'

                    return (
                      <tr key={evaluation.id}>
                        <td className="evaluation-id">
                          EV-{evaluation.id}
                        </td>

                        <td>
                          {conversationMap.get(evaluation.conversation_id) ||
                            `Conversation #${evaluation.conversation_id}`}
                        </td>

                        <td className="score-cell">
                          {evaluation.quality_score}%
                        </td>

                        <td>
                          <span className={`status-badge ${type}`}>
                            {type === 'success' && (
                              <CheckCircle2 size={13} />
                            )}
                            {type === 'danger' && (
                              <AlertTriangle size={13} />
                            )}
                            {type === 'warning' && <Eye size={13} />}
                            {status}
                          </span>
                        </td>

                        <td>
                          {new Date(
                            evaluation.created_at
                          ).toLocaleDateString()}
                        </td>
                      </tr>
                    )
                  })}

                  {recentEvaluations.length === 0 && (
                    <tr>
                      <td colSpan={5} className="empty-conversations">
                        No evaluations available yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export default Dashboard
