import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Room from './pages/Room'
import Report from './pages/Report'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/room/:meetId" element={<Room />} />
        <Route path="/report/:meetId" element={<Report />} />
      </Routes>
    </BrowserRouter>
  )
}
