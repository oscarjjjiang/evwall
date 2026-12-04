import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import { DirectoryProvider, useAuth, useDirectory } from './lib/session'
import Login from './pages/Login'
import MyTasks from './pages/MyTasks'

// Pages other than login and My Tasks load on first visit, so phones download less up front.
// (The Timeline's chart library, for example, only downloads when someone opens the Timeline.)
const Account = lazy(() => import('./pages/Account'))
const Board = lazy(() => import('./pages/Board'))
const NotFound = lazy(() => import('./pages/NotFound'))
const SetPassword = lazy(() => import('./pages/SetPassword'))
const SponsorDetail = lazy(() => import('./pages/SponsorDetail'))
const Sponsors = lazy(() => import('./pages/Sponsors'))
const TaskDetail = lazy(() => import('./pages/TaskDetail'))
const TaskForm = lazy(() => import('./pages/TaskForm'))
const Timeline = lazy(() => import('./pages/Timeline'))
const WeeklyReview = lazy(() => import('./pages/WeeklyReview'))
const Hub = lazy(() => import('./pages/Hub'))
const ClubSettings = lazy(() => import('./pages/admin/ClubSettings'))
const Members = lazy(() => import('./pages/admin/Members'))

function RequireAuth() {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />
  return (
    <DirectoryProvider userId={session.user.id}>
      <Outlet />
    </DirectoryProvider>
  )
}

function RequireAdmin() {
  const { isAdmin } = useDirectory()
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/set-password" element={<SetPassword />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<MyTasks />} />
          <Route path="board" element={<Board />} />
          <Route path="tasks/new" element={<TaskForm />} />
          <Route path="tasks/:id" element={<TaskDetail />} />
          <Route path="tasks/:id/edit" element={<TaskForm />} />
          <Route path="timeline" element={<Timeline />} />
          <Route path="review" element={<WeeklyReview />} />
          <Route path="hub" element={<Hub />} />
          <Route path="sponsors" element={<Sponsors />} />
          <Route path="sponsors/:id" element={<SponsorDetail />} />
          <Route path="account" element={<Account />} />
          <Route element={<RequireAdmin />}>
            <Route path="admin/members" element={<Members />} />
            <Route path="admin/settings" element={<ClubSettings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
  )
}
