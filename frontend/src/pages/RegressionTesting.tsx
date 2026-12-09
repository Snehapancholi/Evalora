
import { useEffect, useMemo, useState } from 'react'
import {
  Play,
  Plus,
  Search,
  FlaskConical,
  CheckCircle2,
  XCircle,
  Clock3,
  ChevronRight,
  RotateCcw,
} from 'lucide-react'

const API_BASE_URL = 'http://127.0.0.1:8000'
const ORGANIZATION_ID = 1

type ComplianceStatus =
  | 'compliant'
  | 'violation'
  | 'insufficient_evidence'

type TestStatus = 'Passed' | 'Failed' | 'Error' | 'Not Run'

interface TestCase {
  id: number
  organization_id: number
  conversation_id: number
  name: string
  description: string | null
  expected_compliance_status: ComplianceStatus
  minimum_quality_score: number | null
  expected_violation_keyword: string | null
  is_active: boolean
  created_at: string
  lastResult: TestStatus
  lastRun: string
  latestRun: RegressionRun | null
}

interface EvaluationResult {
  compliance_status: ComplianceStatus
  quality_score: number
  confidence: number
  summary: string
  violations: {
    category: string
    severity: string
    description: string
    agent_statement: string
    policy_requirement: string
    suggested_correction: string
  }[]
}

interface RegressionRun {
  id: number
  test_case_id: number
  status: 'passed' | 'failed' | 'error'
  actual_result: EvaluationResult | null
  execution_time: number | null
  error_message: string | null
  executed_at: string
}

interface TestExecution {
  test_case: Omit<TestCase, 'lastResult' | 'lastRun' | 'latestRun'>
  run: RegressionRun
}

interface SuiteResponse {
  total: number
  passed: number
  failed: number
  errors: number
  results: TestExecution[]
}

function formatRunDate(date: string | null) {
  if (!date) return 'Never'

  return new Date(date).toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatComplianceStatus(status: ComplianceStatus) {
  if (status === 'compliant') return 'Compliant'
  if (status === 'violation') return 'Violation'
  return 'Insufficient Evidence'
}

function mapRunStatus(status: RegressionRun['status']): TestStatus {
  if (status === 'passed') return 'Passed'
  if (status === 'failed') return 'Failed'
  return 'Error'
}

function RegressionStatus({ status }: { status: TestStatus }) {
  if (status === 'Passed') {
    return (
      <span className="regression-status passed">
        <CheckCircle2 size={12} />
        Passed
      </span>
    )
  }

  if (status === 'Failed') {
    return (
      <span className="regression-status failed">
        <XCircle size={12} />
        Failed
      </span>
    )
  }

  if (status === 'Error') {
    return (
      <span className="regression-status failed">
        <XCircle size={12} />
        Error
      </span>
    )
  }

  return (
    <span className="regression-status not-run">
      <Clock3 size={12} />
      Not Run
    </span>
  )
}

function RegressionTesting() {
  const [tests, setTests] = useState<TestCase[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [isRunning, setIsRunning] = useState(false)
  const [runningTestId, setRunningTestId] = useState<number | null>(null)
  const [selectedTest, setSelectedTest] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [conversationId, setConversationId] = useState('2')
  const [testName, setTestName] = useState('')
  const [description, setDescription] = useState('')
  const [expectedStatus, setExpectedStatus] =
    useState<ComplianceStatus>('violation')
  const [minimumScore, setMinimumScore] = useState('')
  const [expectedKeyword, setExpectedKeyword] = useState('')

  async function getErrorMessage(response: Response, fallback: string) {
    const data = await response.json().catch(() => null)
    return data?.detail || fallback
  }

  async function fetchTestCases() {
    try {
      setError('')

      const response = await fetch(
        `${API_BASE_URL}/api/v1/regression/test-cases?organization_id=${ORGANIZATION_ID}`
      )

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, 'Unable to load test cases.')
        )
      }

      const data: Omit<TestCase, 'lastResult' | 'lastRun' | 'latestRun'>[] =
        await response.json()

      const casesWithHistory = await Promise.all(
        data.map(async (testCase) => {
          try {
            const historyResponse = await fetch(
              `${API_BASE_URL}/api/v1/regression/test-cases/${testCase.id}/runs?organization_id=${ORGANIZATION_ID}`
            )

            if (!historyResponse.ok) {
              throw new Error('Unable to load test history.')
            }

            const history: RegressionRun[] = await historyResponse.json()

            const latestRun = [...history].sort(
              (a, b) =>
                new Date(b.executed_at).getTime() -
                new Date(a.executed_at).getTime()
            )[0] ?? null

            return {
              ...testCase,
              lastResult: latestRun
                ? mapRunStatus(latestRun.status)
                : 'Not Run' as TestStatus,
              lastRun: latestRun
                ? formatRunDate(latestRun.executed_at)
                : 'Never',
              latestRun,
            }
          } catch {
            return {
              ...testCase,
              lastResult: 'Not Run' as TestStatus,
              lastRun: 'History unavailable',
              latestRun: null,
            }
          }
        })
      )

      setTests(casesWithHistory)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTestCases()
  }, [])

  async function handleCreateTest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    try {
      setCreating(true)
      setError('')
      setMessage('')

      const response = await fetch(
        `${API_BASE_URL}/api/v1/regression/test-cases?organization_id=${ORGANIZATION_ID}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            conversation_id: Number(conversationId),
            name: testName,
            description: description || null,
            expected_compliance_status: expectedStatus,
            minimum_quality_score:
              minimumScore.trim() === '' ? null : Number(minimumScore),
            expected_violation_keyword: expectedKeyword || null,
          }),
        }
      )

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, 'Unable to create test case.')
        )
      }

      setMessage('Test case created successfully.')
      setTestName('')
      setDescription('')
      setMinimumScore('')
      setExpectedKeyword('')
      setConversationId('2')
      setExpectedStatus('violation')
      setShowCreateForm(false)

      await fetchTestCases()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Test case creation failed.'
      )
    } finally {
      setCreating(false)
    }
  }

  function updateTestResult(execution: TestExecution) {
    const run = execution.run

    setTests((current) =>
      current.map((test) =>
        test.id === execution.test_case.id
          ? {
              ...test,
              lastResult: mapRunStatus(run.status),
              lastRun: formatRunDate(run.executed_at),
              latestRun: run,
            }
          : test
      )
    )
  }

  async function runTestSuite() {
    try {
      setIsRunning(true)
      setError('')
      setMessage('')

      const response = await fetch(
        `${API_BASE_URL}/api/v1/regression/run-suite?organization_id=${ORGANIZATION_ID}`,
        { method: 'POST' }
      )

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, 'Test suite execution failed.')
        )
      }

      const data: SuiteResponse = await response.json()

      data.results.forEach(updateTestResult)

      setMessage(
        `Suite completed: ${data.passed} passed, ${data.failed} failed, ${data.errors} errors.`
      )
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Test suite execution failed.'
      )
    } finally {
      setIsRunning(false)
    }
  }

  async function runSingleTest(testId: number) {
    try {
      setRunningTestId(testId)
      setError('')
      setMessage('')

      const response = await fetch(
        `${API_BASE_URL}/api/v1/regression/test-cases/${testId}/run?organization_id=${ORGANIZATION_ID}`,
        { method: 'POST' }
      )

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, 'Test execution failed.')
        )
      }

      const data: TestExecution = await response.json()

      updateTestResult(data)
      setMessage(`Test "${data.test_case.name}" executed successfully.`)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Test execution failed.'
      )
    } finally {
      setRunningTestId(null)
    }
  }

  const filteredTests = useMemo(() => {
    return tests.filter((test) => {
      const matchesSearch =
        test.name.toLowerCase().includes(search.toLowerCase()) ||
        `REG-${String(test.id).padStart(3, '0')}`
          .toLowerCase()
          .includes(search.toLowerCase()) ||
        String(test.conversation_id).includes(search)

      const matchesStatus =
        statusFilter === 'All' || test.lastResult === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [tests, search, statusFilter])

  const passedCount = tests.filter(
    (test) => test.lastResult === 'Passed'
  ).length

  const failedCount = tests.filter(
    (test) => test.lastResult === 'Failed' || test.lastResult === 'Error'
  ).length

  const notRunCount = tests.filter(
    (test) => test.lastResult === 'Not Run'
  ).length

  const selectedTestData = tests.find(
    (test) => test.id === selectedTest
  )

  return (
    <div className="regression-page">
      <div className="regression-header">
        <div>
          <div className="eyebrow">QUALITY ASSURANCE</div>
          <h1>Regression Testing</h1>
          <p>
            Make sure model or policy changes don't break existing evaluations.
          </p>
        </div>

        <button
          className="regression-run-button"
          onClick={runTestSuite}
          disabled={isRunning || loading || tests.length === 0}
        >
          {isRunning ? (
            <RotateCcw size={15} className="regression-spin" />
          ) : (
            <Play size={15} />
          )}
          {isRunning ? 'Running Tests...' : 'Run Test Suite'}
        </button>
      </div>

      {error && <p className="regression-error">{error}</p>}
      {message && <p className="regression-success">{message}</p>}

      <div className="regression-stats">
        <div className="regression-stat-card">
          <div className="regression-stat-icon total">
            <FlaskConical size={18} />
          </div>
          <div>
            <span>Total Test Cases</span>
            <strong>{tests.length}</strong>
          </div>
        </div>

        <div className="regression-stat-card">
          <div className="regression-stat-icon passed">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <span>Passed</span>
            <strong>{passedCount}</strong>
          </div>
        </div>

        <div className="regression-stat-card">
          <div className="regression-stat-icon failed">
            <XCircle size={18} />
          </div>
          <div>
            <span>Failed</span>
            <strong>{failedCount}</strong>
          </div>
        </div>

        <div className="regression-stat-card">
          <div className="regression-stat-icon pending">
            <Clock3 size={18} />
          </div>
          <div>
            <span>Not Run</span>
            <strong>{notRunCount}</strong>
          </div>
        </div>
      </div>

      <div className="regression-panel">
        <div className="regression-panel-header">
          <div>
            <h2>Test Case Suite</h2>
            <p>Manage and review your evaluation test cases.</p>
          </div>

          <button
            className="regression-add-button"
            onClick={() => {
              setShowCreateForm((current) => !current)
              setError('')
              setMessage('')
            }}
          >
            <Plus size={15} />
            {showCreateForm ? 'Cancel' : 'Add Test Case'}
          </button>
        </div>

        {showCreateForm && (
          <form
            className="regression-create-form"
            onSubmit={handleCreateTest}
          >
            <h3>Create Regression Test Case</h3>

            <label>
              Test Case Name
              <input
                required
                maxLength={200}
                value={testName}
                onChange={(event) => setTestName(event.target.value)}
                placeholder="e.g. Return Policy Compliance"
              />
            </label>

            <label>
              Conversation ID
              <input
                required
                type="number"
                min="1"
                value={conversationId}
                onChange={(event) => setConversationId(event.target.value)}
              />
            </label>

            <label>
              Description
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe what this test should verify."
              />
            </label>

            <label>
              Expected Compliance Status
              <select
                value={expectedStatus}
                onChange={(event) =>
                  setExpectedStatus(event.target.value as ComplianceStatus)
                }
              >
                <option value="compliant">Compliant</option>
                <option value="violation">Violation</option>
                <option value="insufficient_evidence">
                  Insufficient Evidence
                </option>
              </select>
            </label>

            <label>
              Minimum Quality Score (Optional)
              <input
                type="number"
                min="0"
                max="100"
                value={minimumScore}
                onChange={(event) => setMinimumScore(event.target.value)}
                placeholder="0–100"
              />
            </label>

            <label>
              Expected Violation Keyword (Optional)
              <input
                maxLength={200}
                value={expectedKeyword}
                onChange={(event) => setExpectedKeyword(event.target.value)}
                placeholder="e.g. 30 days"
              />
            </label>

            <button type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Save Test Case'}
            </button>
          </form>
        )}

        <div className="regression-toolbar">
          <div className="regression-search">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search test cases..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All Results</option>
            <option value="Passed">Passed</option>
            <option value="Failed">Failed</option>
            <option value="Error">Error</option>
            <option value="Not Run">Not Run</option>
          </select>
        </div>

        <div className="regression-table-wrapper">
          <table className="regression-table">
            <thead>
              <tr>
                <th>TEST CASE</th>
                <th>CONVERSATION</th>
                <th>EXPECTED RESULT</th>
                <th>LAST RESULT</th>
                <th>LAST RUN</th>
                <th></th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading test cases...</td>
                </tr>
              ) : (
                filteredTests.map((test) => (
                  <tr key={test.id}>
                    <td>
                      <div className="regression-test-name">
                        <strong>{test.name}</strong>
                        <span>
                          REG-{String(test.id).padStart(3, '0')}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className="regression-category">
                        #{test.conversation_id}
                      </span>
                    </td>

                    <td>
                      {test.description ||
                        `Expected status: ${formatComplianceStatus(test.expected_compliance_status)}`}
                    </td>

                    <td>
                      <RegressionStatus status={test.lastResult} />
                    </td>

                    <td>{test.lastRun}</td>

                    <td>
                      <button
                        className="regression-view-button"
                        aria-label={`View ${test.name}`}
                        onClick={() =>
                          setSelectedTest(
                            selectedTest === test.id ? null : test.id
                          )
                        }
                      >
                        <ChevronRight size={17} />
                      </button>
                    </td>
                  </tr>
                ))
              )}

              {!loading && filteredTests.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="regression-empty">
                      {tests.length === 0
                        ? 'No test cases created yet. Add your first test case.'
                        : 'No test cases match your search.'}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="regression-table-footer">
          Showing {filteredTests.length} of {tests.length} test cases
        </div>
      </div>

      {selectedTestData && (
        <div className="regression-detail">
          <div>
            <span>SELECTED TEST CASE</span>
            <h3>{selectedTestData.name}</h3>
            <p>
              {selectedTestData.description ||
                'No description provided.'}
            </p>

            <p>
              Expected compliance:{' '}
              {formatComplianceStatus(
                selectedTestData.expected_compliance_status
              )}
            </p>

            {selectedTestData.minimum_quality_score !== null && (
              <p>
                Minimum quality score:{' '}
                {selectedTestData.minimum_quality_score}%
              </p>
            )}

            {selectedTestData.expected_violation_keyword && (
              <p>
                Expected violation keyword:{' '}
                {selectedTestData.expected_violation_keyword}
              </p>
            )}

            {selectedTestData.latestRun && (
              <div>
                <h4>Latest Execution Result</h4>
                <RegressionStatus
                  status={selectedTestData.lastResult}
                />

                <p>
                  Execution time:{' '}
                  {selectedTestData.latestRun.execution_time?.toFixed(2) ??
                    '—'}{' '}
                  seconds
                </p>

                {selectedTestData.latestRun.actual_result && (
                  <>
                    <p>
                      Actual compliance:{' '}
                      {formatComplianceStatus(
                        selectedTestData.latestRun.actual_result.compliance_status
                      )}
                    </p>
                    <p>
                      Quality score:{' '}
                      {selectedTestData.latestRun.actual_result.quality_score}%
                    </p>
                    <p>
                      AI confidence:{' '}
                      {(
                        selectedTestData.latestRun.actual_result.confidence *
                        100
                      ).toFixed(0)}
                      %
                    </p>
                    <p>
                      {selectedTestData.latestRun.actual_result.summary}
                    </p>
                    <p>
                      Detected violations:{' '}
                      {selectedTestData.latestRun.actual_result.violations.length}
                    </p>
                  </>
                )}

                {selectedTestData.latestRun.error_message && (
                  <p>
                    Error: {selectedTestData.latestRun.error_message}
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <button
              onClick={() => runSingleTest(selectedTestData.id)}
              disabled={runningTestId === selectedTestData.id || isRunning}
            >
              {runningTestId === selectedTestData.id
                ? 'Running...'
                : 'Run This Test'}
            </button>

            <button onClick={() => setSelectedTest(null)}>
              Close
            </button>
          </div>
        </div>
      )}

      <p className="regression-disclaimer">
        Test cases and execution results are loaded from the backend.
        Every run is saved for future review.
      </p>
    </div>
  )
}

export default RegressionTesting
