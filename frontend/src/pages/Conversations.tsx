
import { useEffect, useState } from 'react'
import {
  Search,
  Filter,
  MessageSquare,
  Upload,
  ClipboardCheck,
  Clock,
} from 'lucide-react'

const API_BASE_URL = 'http://127.0.0.1:8000'
const ORGANIZATION_ID = 1

type Conversation = {
  id: number
  organization_id: number
  title: string
  source: 'chat' | 'email' | 'call_transcript'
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

type Speaker = 'customer' | 'agent' | 'system'

function getConversationStatus(evaluation?: Evaluation) {
  if (!evaluation) return 'Not Evaluated'
  if (evaluation.compliance_status === 'compliant') return 'Evaluated'
  if (evaluation.compliance_status === 'violation') return 'Violation'
  return 'Review Required'
}

function getChannel(source: Conversation['source']) {
  if (source === 'chat') return 'Live Chat'
  if (source === 'email') return 'Email'
  return 'Call Transcript'
}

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

function Conversations() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [evaluations, setEvaluations] = useState<Evaluation[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [loading, setLoading] = useState(true)
  const [evaluatingId, setEvaluatingId] = useState<number | null>(null)
  const [error, setError] = useState('')

  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadSource, setUploadSource] =
    useState<Conversation['source']>('chat')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadError, setUploadError] = useState('')

  async function fetchConversations() {
    const [conversationResponse, evaluationResponse] = await Promise.all([
      fetch(
        `${API_BASE_URL}/api/v1/conversations?organization_id=${ORGANIZATION_ID}`
      ),
      fetch(
        `${API_BASE_URL}/api/v1/evaluations?organization_id=${ORGANIZATION_ID}`
      ),
    ])

    if (!conversationResponse.ok) {
      throw new Error(
        await getErrorMessage(
          conversationResponse,
          'Unable to load conversations.'
        )
      )
    }

    if (!evaluationResponse.ok) {
      throw new Error(
        await getErrorMessage(
          evaluationResponse,
          'Unable to load evaluation history.'
        )
      )
    }

    const conversationData: Conversation[] =
      await conversationResponse.json()

    const evaluationData: Evaluation[] =
      await evaluationResponse.json()

    setConversations(conversationData)
    setEvaluations(evaluationData)
  }

  useEffect(() => {
    async function loadData() {
      try {
        await fetchConversations()
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to load data.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  async function handleEvaluate(conversationId: number) {
    try {
      setEvaluatingId(conversationId)
      setError('')

      const response = await fetch(
        `${API_BASE_URL}/api/v1/evaluations?organization_id=${ORGANIZATION_ID}&conversation_id=${conversationId}`,
        { method: 'POST' }
      )

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            'Conversation evaluation failed.'
          )
        )
      }

      await fetchConversations()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Conversation evaluation failed.'
      )
    } finally {
      setEvaluatingId(null)
    }
  }

  async function handleUploadConversation() {
    setUploadError('')
    setError('')

    if (!uploadTitle.trim()) {
      setUploadError('Please enter a conversation title.')
      return
    }

    if (!selectedFile) {
      setUploadError('Please select a transcript file.')
      return
    }

    if (!selectedFile.name.toLowerCase().endsWith('.txt')) {
      setUploadError('Please select a .txt transcript file.')
      return
    }

    try {
      setUploading(true)

      const fileContent = await selectedFile.text()

      const lines = fileContent
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)

      if (lines.length === 0) {
        throw new Error('The transcript file is empty.')
      }

      const messages = lines.map((line, index) => {
        const separatorIndex = line.indexOf(':')

        if (separatorIndex === -1) {
          throw new Error(
            `Invalid transcript format on line ${index + 1}. Expected Customer:, Agent:, or System:.`
          )
        }

        const speakerText = line
          .slice(0, separatorIndex)
          .trim()
          .toLowerCase()

        const content = line.slice(separatorIndex + 1).trim()

        if (
          !['customer', 'agent', 'system'].includes(speakerText) ||
          !content
        ) {
          throw new Error(
            `Invalid speaker or empty message on line ${index + 1}.`
          )
        }

        return {
          speaker: speakerText as Speaker,
          content,
          message_order: index,
        }
      })

      const response = await fetch(
        `${API_BASE_URL}/api/v1/conversations`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            organization_id: ORGANIZATION_ID,
            title: uploadTitle.trim(),
            source: uploadSource,
            messages,
          }),
        }
      )

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(
            response,
            'Unable to upload conversation.'
          )
        )
      }

      const createdConversation: Conversation = await response.json()

      // Show the newly created conversation immediately.
      setConversations((current) => [
        createdConversation,
        ...current.filter(
          (conversation) => conversation.id !== createdConversation.id
        ),
      ])

      // Clear the form and close the modal after successful creation.
      setUploadTitle('')
      setUploadSource('chat')
      setSelectedFile(null)
      setShowUploadModal(false)

      // Refresh the list and evaluation history from the backend.
      try {
        await fetchConversations()
      } catch {
        setError(
          'Conversation uploaded successfully, but the list could not be refreshed. Please reload the page.'
        )
      }
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Conversation upload failed.'
      )
    } finally {
      setUploading(false)
    }
  }

  function getLatestEvaluation(conversationId: number) {
    return evaluations
      .filter((evaluation) => evaluation.conversation_id === conversationId)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      )[0]
  }

  const filteredConversations = conversations.filter((conversation) => {
    const latestEvaluation = getLatestEvaluation(conversation.id)
    const status = getConversationStatus(latestEvaluation)

    const matchesSearch = [
      `CONV-${conversation.id}`,
      conversation.title,
      getChannel(conversation.source),
    ]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesStatus =
      statusFilter === 'All' || status === statusFilter

    return matchesSearch && matchesStatus
  })

  const evaluatedCount = conversations.filter(
    (conversation) => getLatestEvaluation(conversation.id)
  ).length

  const violationCount = conversations.filter(
    (conversation) =>
      getLatestEvaluation(conversation.id)?.compliance_status === 'violation'
  ).length

  const notEvaluatedCount = conversations.length - evaluatedCount

  return (
    <div className="conversations-page">
      <div className="conversations-header">
        <div>
          <span className="eyebrow">QUALITY MANAGEMENT</span>
          <h1>Conversations</h1>
          <p>Manage and monitor customer support interactions.</p>
        </div>

        <button
          className="primary-button"
          type="button"
          onClick={() => {
            setUploadError('')
            setShowUploadModal(true)
          }}
        >
          <Upload size={17} />
          Upload Conversation
        </button>
      </div>

      {showUploadModal && (
        <div className="upload-modal-overlay">
          <div className="upload-modal">
            <div className="upload-modal-header">
              <h2>Upload Conversation</h2>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                disabled={uploading}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault()
                handleUploadConversation()
              }}
            >
              <label>Conversation Title</label>
              <input
                type="text"
                value={uploadTitle}
                onChange={(event) => setUploadTitle(event.target.value)}
                placeholder="Enter conversation title"
                required
                disabled={uploading}
              />

              <label>Conversation Channel</label>
              <select
                value={uploadSource}
                onChange={(event) =>
                  setUploadSource(
                    event.target.value as Conversation['source']
                  )
                }
                disabled={uploading}
              >
                <option value="chat">Live Chat</option>
                <option value="email">Email</option>
                <option value="call_transcript">Call Transcript</option>
              </select>

              <label>Transcript File (.txt)</label>
              <input
                type="file"
                accept=".txt,text/plain"
                required
                disabled={uploading}
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] || null)
                }
              />

              {uploadError && (
                <div className="evaluations-error">
                  {uploadError}
                </div>
              )}

              <div className="upload-modal-actions">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  disabled={uploading}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={uploading}
                >
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {error && <div className="evaluations-error">{error}</div>}

      <div className="conversation-stats">
        <div className="conversation-stat">
          <span>Total Conversations</span>
          <strong>{conversations.length}</strong>
        </div>

        <div className="conversation-stat">
          <span>Evaluated</span>
          <strong>{evaluatedCount}</strong>
        </div>

        <div className="conversation-stat">
          <span>Violations</span>
          <strong>{violationCount}</strong>
        </div>

        <div className="conversation-stat">
          <span>Not Evaluated</span>
          <strong>{notEvaluatedCount}</strong>
        </div>
      </div>

      <section className="dashboard-panel conversations-panel">
        <div className="conversation-toolbar">
          <div className="conversation-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search conversations or IDs..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="conversation-filter">
            <Filter size={16} />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="All">All statuses</option>
              <option value="Evaluated">Evaluated</option>
              <option value="Violation">Violation</option>
              <option value="Review Required">Review Required</option>
              <option value="Not Evaluated">Not Evaluated</option>
            </select>
          </div>
        </div>

        <div className="conversation-table-wrapper">
          <table className="evaluation-table">
            <thead>
              <tr>
                <th>CONVERSATION ID</th>
                <th>CONVERSATION</th>
                <th>CHANNEL</th>
                <th>DATE</th>
                <th>QUALITY SCORE</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {filteredConversations.map((conversation) => {
                const latestEvaluation = getLatestEvaluation(conversation.id)
                const status = getConversationStatus(latestEvaluation)
                const isEvaluating = evaluatingId === conversation.id

                return (
                  <tr key={conversation.id}>
                    <td className="evaluation-id">
                      CONV-{conversation.id}
                    </td>

                    <td>{conversation.title}</td>

                    <td>{getChannel(conversation.source)}</td>

                    <td>
                      {new Date(
                        conversation.created_at
                      ).toLocaleDateString()}
                    </td>

                    <td className="score-cell">
                      {latestEvaluation
                        ? `${latestEvaluation.quality_score}%`
                        : '—'}
                    </td>

                    <td>
                      <span
                        className={`status-badge ${
                          status === 'Evaluated'
                            ? 'success'
                            : status === 'Violation'
                              ? 'danger'
                              : 'warning'
                        }`}
                      >
                        {status}
                      </span>
                    </td>

                    <td>
                      <div className="conversation-actions">
                        <button
                          className="primary-button"
                          type="button"
                          onClick={() => handleEvaluate(conversation.id)}
                          disabled={isEvaluating || evaluatingId !== null}
                        >
                          {isEvaluating ? (
                            <>
                              <Clock size={16} />
                              Evaluating...
                            </>
                          ) : (
                            <>
                              <ClipboardCheck size={16} />
                              Evaluate
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {!loading && filteredConversations.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-conversations">
                    <MessageSquare size={25} />
                    <span>No conversations found.</span>
                    <small>
                      Try changing your search or status filter.
                    </small>
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {loading && (
            <div className="evaluations-empty">
              Loading conversations...
            </div>
          )}
        </div>

        <div className="conversation-footer">
          Showing {filteredConversations.length} of {conversations.length}{' '}
          conversations
        </div>
      </section>
    </div>
  )
}

export default Conversations
