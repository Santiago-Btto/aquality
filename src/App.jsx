import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Clientes from './pages/Clientes';
import Pedidos from './pages/Pedidos';
import Repartos from './pages/Repartos';
import Productos from './pages/Productos';
import Historial from './pages/Historial';
import './index.css';

function Navbar() {
  return (
    <nav className="navbar">
      <a href="/" className="navbar-brand">💧 Reparto</a>
      <ul className="navbar-links">
        {[
          ['Dashboard', '/'],
          ['Repartos', '/repartos'],
          ['Pedidos', '/pedidos'],
          ['Clientes', '/clientes'],
          ['Productos', '/productos'],
          ['Historial', '/historial'],
        ].map(([label, path]) => (
          <li key={path}>
            <NavLink
              to={path}
              className={({ isActive }) => isActive ? 'active' : ''}
              end={path === '/'}
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/pedidos" element={<Pedidos />} />
          <Route path="/repartos" element={<Repartos />} />
          <Route path="/productos" element={<Productos />} />
          <Route path="/historial" element={<Historial />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}