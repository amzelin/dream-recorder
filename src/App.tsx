import { BrowserRouter, Routes, Route } from 'react-router-dom'
import DreamInputHome from './components/DreamInputHome'
import VoiceDreamInput from './components/VoiceDreamInput'
import SketchDreamInput from './components/SketchDreamInput'
import DreamArchivePage from './components/DreamArchivePage'
import DreamDetailPage from './components/DreamDetailPage'

const router = {
  future: {
    v7_startTransition: true,
    v7_relativeSplatPath: true,
  },
}

function App() {
  return (
    <BrowserRouter {...router}>
      <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-purple-900 to-slate-900">
        <Routes>
          <Route path="/" element={<DreamInputHome />} />
          <Route path="/voice" element={<VoiceDreamInput />} />
          <Route path="/sketch" element={<SketchDreamInput />} />
          <Route path="/archive" element={<DreamArchivePage />} />
          <Route path="/archive/:id" element={<DreamDetailPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

export default App