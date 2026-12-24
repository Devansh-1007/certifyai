import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import AppShell from "./components/AppShell";
import PageTitle from "./components/PageTitle";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import GenerateCertificate from "./pages/GenerateCertificate";
import BulkGenerate from "./pages/BulkGenerate";
import BatchJobs from "./pages/BatchJobs";
import GenerateId from "./pages/GenerateId";
import IdCards from "./pages/IdCards";
import Certificates from "./pages/Certificates";
import Templates from "./pages/Templates";
import TemplateDesigner from "./pages/TemplateDesigner";
import AdminConsole from "./pages/AdminConsole";
import NotFound from "./pages/NotFound";
import Privacy from "./pages/Privacy";
import Signup from "./pages/Signup";
import Team from "./pages/Team";
import Terms from "./pages/Terms";
import Verify from "./pages/Verify";

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <PageTitle />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/verify/:id" element={<Verify />} />
        <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/generate-certificate" element={<GenerateCertificate />} />
          <Route path="/certificates" element={<Certificates />} />
          <Route path="/bulk" element={<BulkGenerate />} />
          <Route path="/batch-jobs" element={<BatchJobs />} />
          <Route path="/generate-id" element={<GenerateId />} />
          <Route path="/id-cards" element={<IdCards />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="/designer" element={<TemplateDesigner />} />
          <Route path="/team" element={<ProtectedRoute adminOnly><Team /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute consoleOnly><AdminConsole /></ProtectedRoute>} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </AuthProvider>
);

export default App;
