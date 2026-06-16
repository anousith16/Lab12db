import React from 'react';
import ReservationManager from './components/ReservationManager';
 
function App() {
  return (
    <div className="App">
      <header style={{
        background: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)',
        color: 'black',
        padding: '20px 32px',
        textAlign: 'center',
        boxShadow: '0 2px 12px rgba(0,0,0,0.15)'
      }}>
        <h1 style={{ margin: 0, fontSize: '1.6rem', letterSpacing: '0.5px' }}>
          🍽️ ລະບົບຈອງໂຕະຮ້ານອາຫານ
        </h1>
      </header>
      <main style={{ background: '#f8fafc', minHeight: '100vh', paddingBottom: '3rem' }}>
        <ReservationManager />
      </main>
    </div>
  );
}
 
export default App;
