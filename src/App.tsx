import Header from './components/Header';
import Hero from './components/Hero';
import Checkup from './checkup/Checkup';
import DownloadSection from './components/DownloadSection';
import Profile from './components/Profile';
import Footer from './components/Footer';

function App() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Checkup />
        <DownloadSection />
        <Profile />
      </main>
      <Footer />
    </>
  );
}

export default App;
