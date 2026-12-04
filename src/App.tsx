import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import { DirectoryProvider, useAuth, useDirectory } from './lib/session'
import Account from './pages/Account'
import Board from './pages/Board'
import Login from './pages/Login'
import MyTasks from './pages/MyTasks'
import NotFound from './pages/NotFound'
import SetPassword from './pages/SetPassword'
import SponsorDetail from './pages/SponsorDetail'
import Sponsors from './pages/Sponsors'
import TaskDetail from './pages/TaskDetail'
import Timeline from './pages/Timeline'
import TaskForm from './pages/TaskForm'
import ClubSettings from './pages/admin/ClubSettings'
import Members from './pages/admin/Members'
import Hub from './pages/Hub'
import WeeklyReview from './pages/WeeklyReview'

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
  )
}
