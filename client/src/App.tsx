import { AuthProvider } from './contexts/AuthContext';
import { Dashboard } from './pages/Dashboard';

function App() {
  return (
    <AuthProvider>
      <div className="min-h-dvh w-full max-w-full overflow-x-clip">
        <Dashboard />
      </div>
    </AuthProvider>
  );
}

export default App;
