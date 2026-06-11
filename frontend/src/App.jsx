import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Overview from './pages/Overview';
import SOC from './pages/SOC';
import TrafficAnalytics from './pages/TrafficAnalytics';
import ThreatDetection from './pages/ThreatDetection';
import TrafficExplorer from './pages/TrafficExplorer';
import ThreatIntel from './pages/ThreatIntel';
import RuleManagement from './pages/RuleManagement';
import ModelInsights from './pages/ModelInsights';
import Reports from './pages/Reports';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="soc" element={<SOC />} />
        <Route path="traffic" element={<TrafficAnalytics />} />
        <Route path="threats" element={<ThreatDetection />} />
        <Route path="explorer" element={<TrafficExplorer />} />
        <Route path="intel" element={<ThreatIntel />} />
        <Route path="rules" element={<RuleManagement />} />
        <Route path="models" element={<ModelInsights />} />
        <Route path="reports" element={<Reports />} />
      </Route>
    </Routes>
  );
}
