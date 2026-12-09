
import { useEffect, useRef, useState } from 'react'
import {
  Search,
  Upload,
  FileText,
  FileSpreadsheet,
  File,
  MoreVertical,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  FolderOpen,
  Trash2,
} from 'lucide-react'

const API_URL = 'http://127.0.0.1:8000/api/v1/knowledge-base/documents'
const ORGANIZATION_ID = 1

type DocumentStatus = 'processed' | 'processing' | 'failed'

interface Document {
  id: number
  title: string
  original_filename: string
  file_type: string
  status: DocumentStatus
  created_at: string
}

interface DocumentListResponse {
  total: number
  documents: Document[]
}

function getFileIcon(type: string) {
  if (type.toLowerCase() === 'xlsx') return <FileSpreadsheet size={20} />
  if (type.toLowerCase() === 'docx') return <FileText size={20} />
  if (type.toLowerCase() === 'pdf') return <File size={20} />
  return <FileText size={20} />
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
}

function formatStatus(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function StatusBadge({ status }: { status: string }) {
  const icons = {
    processed: <CheckCircle2 size={14} />,
    processing: <Clock size={14} />,
    failed: <AlertCircle size={14} />,
  }

  return (
    <span className={`document-status ${status.toLowerCase()}`}>
      {icons[status as keyof typeof icons]}
      {formatStatus(status)}
    </span>
  )
}

export default function KnowledgeBase() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All Categories')
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)

  async function fetchDocuments() {
    try {
      setError('')

      const response = await fetch(
        `${API_URL}?organization_id=${ORGANIZATION_ID}`
      )

      if (!response.ok) {
        throw new Error('Unable to load documents.')
      }

      const data: DocumentListResponse = await response.json()
      setDocuments(data.documents)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDocuments()
  }, [])

  async function handleUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    console.log('UPLOAD HANDLER TRIGGERED')
    const file = event.target.files?.[0]

    if (!file) return

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files are supported.')
      event.target.value = ''
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must not exceed 10 MB.')
      event.target.value = ''
      return
    }

    const formData = new FormData()
    formData.append('file', file)
    formData.append('organization_id', '1')
    formData.append('uploaded_by', '1')

    try {
      setUploading(true)
      setError('')
      setMessage('')

      const response = await fetch(API_URL, {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Document upload failed.')
      }

      setMessage('Document uploaded and processed successfully.')
      await fetchDocuments()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Upload failed.'
      )
    } finally {
      setUploading(false)
      event.target.value = ''
    }
  }

  async function handleDelete(documentId: number) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this document?'
    )

    if (!confirmed) return

    try {
      setError('')
      setMessage('')

      const response = await fetch(
        `${API_URL}/${documentId}?organization_id=${ORGANIZATION_ID}`,
        { method: 'DELETE' }
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.detail || 'Document deletion failed.')
      }

      setMessage('Document deleted successfully.')
      await fetchDocuments()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Deletion failed.'
      )
    }
  }

  const categories = [
    'All Categories',
    ...new Set(documents.map(() => 'Company Policies')),
  ]

  const filteredDocuments = documents.filter((document) => {
    const matchesSearch =
      document.title.toLowerCase().includes(search.toLowerCase()) ||
      document.original_filename.toLowerCase().includes(search.toLowerCase())

    const matchesCategory =
      categoryFilter === 'All Categories' ||
      categoryFilter === 'Company Policies'

    const matchesStatus =
      statusFilter === 'All Statuses' ||
      formatStatus(document.status) === statusFilter

    return matchesSearch && matchesCategory && matchesStatus
  })

  const processedCount = documents.filter(
    (document) => document.status === 'processed'
  ).length

  const processingCount = documents.filter(
    (document) => document.status === 'processing'
  ).length

  const failedCount = documents.filter(
    (document) => document.status === 'failed'
  ).length

  return (
    <div className="knowledge-page">
      <div className="knowledge-header">
        <div>
          <h1>Knowledge Base</h1>
          <p>Manage company policies and documents used for AI evaluations.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <Upload size={17} />
          {uploading ? 'Uploading...' : 'Upload Document'}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          hidden
          onChange={handleUpload}
        />
      </div>

      {error && <p className="knowledge-error">{error}</p>}
      {message && <p className="knowledge-success">{message}</p>}

      <div className="knowledge-stats">
        <div className="knowledge-stat-card">
          <span>Total Documents</span>
          <strong>{documents.length}</strong>
          <FileText size={20} />
        </div>

        <div className="knowledge-stat-card">
          <span>Processed</span>
          <strong>{processedCount}</strong>
          <CheckCircle2 size={20} />
        </div>

        <div className="knowledge-stat-card">
          <span>Processing</span>
          <strong>{processingCount}</strong>
          <Clock size={20} />
        </div>

        <div className="knowledge-stat-card">
          <span>Failed</span>
          <strong>{failedCount}</strong>
          <AlertCircle size={20} />
        </div>
      </div>

      <div className="knowledge-panel">
        <div className="knowledge-panel-header">
          <div>
            <h2>Company Documents</h2>
            <p>Browse and manage your uploaded policy documents.</p>
          </div>
          <span className="document-count">
            {filteredDocuments.length} documents
          </span>
        </div>

        <div className="knowledge-toolbar">
          <div className="knowledge-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search documents..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            {categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option>All Statuses</option>
            <option>Processed</option>
            <option>Processing</option>
            <option>Failed</option>
          </select>
        </div>

        <div className="knowledge-table-wrapper">
          <table className="knowledge-table">
            <thead>
              <tr>
                <th>DOCUMENT</th>
                <th>CATEGORY</th>
                <th>SIZE</th>
                <th>LAST UPDATED</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading documents...</td>
                </tr>
              ) : (
                filteredDocuments.map((document) => (
                  <tr key={document.id}>
                    <td>
                      <div className="document-name-cell">
                        <span className="document-icon">
                          {getFileIcon(document.file_type)}
                        </span>
                        <div>
                          <strong>{document.title}</strong>
                          <small>
                            DOC-{String(document.id).padStart(3, '0')} ·{' '}
                            {document.file_type.toUpperCase()}
                          </small>
                        </div>
                      </div>
                    </td>

                    <td>Company Policies</td>
                    <td>—</td>
                    <td>{formatDate(document.created_at)}</td>
                    <td>
                      <StatusBadge status={document.status} />
                    </td>
                    <td>
                      <button
                        className="document-action"
                        title="View document"
                        onClick={() =>
                          setMessage(
                            `Document: ${document.original_filename}`
                          )
                        }
                      >
                        <Eye size={17} />
                      </button>

                      <button
                        className="document-action"
                        title="Delete document"
                        onClick={() => handleDelete(document.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {!loading && filteredDocuments.length === 0 && (
            <div className="knowledge-empty">
              <FolderOpen size={30} />
              <h3>No documents found</h3>
              <p>Try changing your search or filters.</p>
            </div>
          )}
        </div>

        <div className="knowledge-footer">
          Showing {filteredDocuments.length} of {documents.length} documents
        </div>
      </div>
    </div>
  )
}
