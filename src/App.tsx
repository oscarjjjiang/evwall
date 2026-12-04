import { Route, Routes } from 'react-router'
import SetupCheck from './pages/SetupCheck'

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<SetupCheck />} />
    </Routes>
  )
}
