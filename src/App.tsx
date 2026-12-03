import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Mode from './pages/Mode';
import CameraPage from './pages/CameraPage';
import FilterPage from './pages/FilterPage';
import EditPage from './pages/EditPage';
import WaitPage from './pages/WaitPage';
import JoinPage from './pages/JoinPage';
import ResultPage from './pages/ResultPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/mode" element={<Mode />} />
        <Route path="/camera/solo" element={<CameraPage role="solo" />} />
        <Route path="/camera/host" element={<CameraPage role="host" />} />
        <Route path="/filter" element={<FilterPage />} />
        <Route path="/edit" element={<EditPage />} />
        <Route path="/result" element={<ResultPage />} />
        <Route path="/wait/:id" element={<WaitPage />} />
        <Route path="/join/:id" element={<JoinPage />} />
        <Route path="/r/:id" element={<ResultPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
