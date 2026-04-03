import { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { getEstadoCliente } from '../utils/clienteUtils';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const [clientes, setClientes] = useState([]);
  const [pedidos, setPedidos] = useState([]);

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'clientes'), snap => setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u2 = onSnapshot(collection(db, 'pedidos'), snap => setPedidos(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return () => { u1(); u2(); };
  }, []);

  const verdes = clientes.filter(c => getEstadoCliente(c.ultimoPedido) === 'verde').length;
  const amarillos = clientes.filter(c => getEstadoCliente(c.ultimoPedido) === 'amarillo').length;
  const rojos = clientes.filter(c => getEstadoCliente(c.ultimoPedido) === 'rojo').length;
  const totalDeuda = clientes.reduce((s, c) => s + (c.saldo || 0), 0);
  const totalEnvases = clientes.reduce((s, c) => s + ((c.envasesDados || 0) - (c.envasesDevueltos || 0)), 0);

  return (
    <div>
      <h1 className="page-title">Dashboard</h1>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Clientes</div>
          <div className="stat-value">{clientes.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Al día 🟢</div>
          <div className="stat-value" style={{ color: '#4caf50' }}>{verdes}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Sin pedir 🟡</div>
          <div className="stat-value" style={{ color: '#ff9800' }}>{amarillos}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Inactivos 🔴</div>
          <div className="stat-value" style={{ color: '#f44336' }}>{rojos}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total pedidos</div>
          <div className="stat-value">{pedidos.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Deuda total</div>
          <div className="stat-value" style={{ fontSize: '1.9rem' }}>
            ${totalDeuda.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Envases en calle</div>
          <div className="stat-value">{totalEnvases}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <Link to="/pedidos" style={{ textDecoration: 'none' }}>
          <div className="card" style={{ cursor: 'pointer', borderLeft: '4px solid var(--naranja)', textAlign: 'center', padding: '1.5rem' }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>➕</div>
            <div style={{ fontWeight: 700, color: 'var(--naranja)' }}>Registrar Pedido</div>
          </div>
        </Link>
        <Link to="/repartos" style={{ textDecoration: 'none' }}>
          <div className="card" style={{ cursor: 'pointer', borderLeft: '4px solid #2196f3', textAlign: 'center', padding: '1.5rem' }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>🗺️</div>
            <div style={{ fontWeight: 700, color: '#2196f3' }}>Ver Mapa</div>
          </div>
        </Link>
      </div>
    </div>
  );
}