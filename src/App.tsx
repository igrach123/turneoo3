import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Navbar, Footer } from './components/layout';
import { HomePage, BrowsePage, LoginPage, RegisterPage, TournamentDetailPage, CreateTournamentPage, ProfilePage, CreateOrganizationPage } from './pages';
import { useAuthInit } from './hooks/useAuth';

function App() {
  useAuthInit();

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/tournament/:id" element={<TournamentDetailPage />} />
            <Route path="/create" element={<CreateTournamentPage />} />
            <Route path="/org/create" element={<CreateOrganizationPage />} />
            <Route path="/profile/:userId" element={<ProfilePage />} />
          </Routes>
        </main>

        <Footer />
      </div>
    </BrowserRouter>
  );
}

export default App;
