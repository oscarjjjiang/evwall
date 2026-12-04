import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import { DirectoryProvider, useAuth, useDirectory } from './lib/session'
import Account from './pages/Account'
import Login from './pages/Login'
import MyTasks from './pages/MyTasks'
import NotFound from './pages/NotFound'
import SetPassword from './pages/SetPassword'
import Members from './pages/admin/Members'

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
          <Route path="account" element={<Account />} />
          <Route element={<RequireAdmin />}>
            <Route path="admin/members" element={<Members />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}
