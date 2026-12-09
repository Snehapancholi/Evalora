
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
} from 'react-router-dom'

import {
  LayoutDashboard,
  MessagesSquare,
  BookOpen,
  ClipboardCheck,
  UserCheck,
  GitCompareArrows,
  TestTube,
  Search,
  Bell,
  ChevronDown,
  Activity,
} from 'lucide-react'

import Dashboard from './pages/Dashboard'
import Conversations from './pages/Conversations'
import KnowledgeBase from './pages/KnowledgeBase'
import Evaluations from './pages/Evaluations'
import HumanReview from './pages/HumanReview'
import ModelComparison from './pages/ModelComparison'
import RegressionTesting from './pages/RegressionTesting'


import './App.css'

const navigation = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Conversations', path: '/conversations', icon: MessagesSquare },
  { name: 'Knowledge Base', path: '/knowledge-base', icon: BookOpen },
  { name: 'Evaluations', path: '/evaluations', icon: ClipboardCheck },
  { name: 'Human Review', path: '/human-review', icon: UserCheck },
  { name: 'Model Comparison', path: '/model-comparison', icon: GitCompareArrows },
  { name: 'Regression Testing', path: '/regression-testing', icon: TestTube },
]

function AppLayout() {
  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Activity size={22} />
          </div>
          <div className="brand-text">
            <h2>Evalora</h2>
            <span>QUALITY INTELLIGENCE</span>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="sidebar-navigation">
          {navigation.map((item) => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="workspace-status">
            <span className="status-dot" />
            All systems operational
          </div>
          <div className="profile">
            <div className="profile-avatar">A</div>
            <div className="profile-info">
              <strong>Admin User</strong>
              <span>Workspace Admin</span>
            </div>
            <ChevronDown size={16} />
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>Overview</strong>
          </div>

          <div className="topbar-actions">
            <button className="icon-button" aria-label="Search">
              <Search size={19} />
            </button>
            <button className="icon-button" aria-label="Notifications">
              <Bell size={19} />
            </button>
            <div className="topbar-divider" />
            <span className="topbar-workspace">Default Workspace</span>
          </div>
        </header>

        <section className="page-content">
          <Outlet />
        </section>
      </main>
    </div>
  )
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="placeholder-page">
      <h1>{title}</h1>
      <p>This module is being developed.</p>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={<Dashboard />}
          />
          <Route
            
            path="/conversations"
            element={<Conversations />}

          />
          <Route
            path="/knowledge-base"
            element={<KnowledgeBase />}
          />
          <Route
            path="/evaluations"
            element={<Evaluations />}
          />
          <Route
            path="/human-review"
            element={<HumanReview />}
          />
          <Route
            path="/model-comparison"
            element={<ModelComparison />}
          />
          <Route
            path="/regression-testing"
            element={<RegressionTesting />}
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
