import { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { getEstadoCliente, ESTADO_COLORES } from '../utils/clienteUtils';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export default function Dashboard() {
  const [clientes, setClientes] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'clientes'), snap => setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u2 = onSnapshot(collection(db, 'pedidos'), snap => setPedidos(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return () => { u1(); u2(); };
  }, []);

  const verdes = clientes.filter(c => getEstadoCliente(c.ultimoPedido) === 'verde');
  const amarillos = clientes.filter(c => getEstadoCliente(c.ultimoPedido) === 'amarillo');
  const rojos = clientes.filter(c => getEstadoCliente(c.ultimoPedido) === 'rojo');
  const sinPedidos = clientes.filter(c => getEstadoCliente(c.ultimoPedido) === 'sin-pedidos');
  const totalDeuda = clientes.reduce((s, c) => s + (c.saldo || 0), 0);
  const totalEnvases = clientes.reduce((s, c) => s + ((c.envasesDados || 0) - (c.envasesDevueltos || 0)), 0);

  // Pedidos de hoy
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const pedidosHoy = pedidos.filter(p => p.fecha && p.fecha.toDate() >= hoy);
  const ventasHoy = pedidosHoy.reduce((s, p) => s + (p.total || 0), 0);

  const alertas = [...rojos, ...amarillos];

  return (
    <div>
      <h1 className="page-title">Dashboard</h1>

      {/* Alertas */}
      {alertas.length > 0 && (
        <div style={{ background: '#fff3e0', border: '1px solid #ff9800', borderRadius: 10, padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <div style={{ fontWeight: 700, color: '#e65100', fontSize: '1rem' }}>
              ⚠️ {alertas.length} cliente{alertas.length > 1 ? 's' : ''} requieren atención
            </div>
            <Link to="/clientes" style={{ fontSize: '0.83rem', color: 'var(--naranja)', fontWeight: 600, textDecoration: 'none' }}>
              Ver todos →
            </Link>
          </div>

          {rojos.length > 0 && (
            <div style={{ marginBottom: '0.5rem' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#c62828', textTransform: 'uppercase', marginBottom: 4 }}>
                🔴 Inactivos ({rojos.length})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {rojos.map(c => (
                  <span key={c.id} style={{
                    background: '#ffebee', color: '#c62828', border: '1px solid #ef9a9a',
                    borderRadius: '100px', padding: '3px 10px', fontSize: '0.82rem', fontWeight: 600,
                  }}>{c.nombre}</span>
                ))}
              </div>
            </div>
          )}

          {amarillos.length > 0 && (
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#e65100', textTransform: 'uppercase', marginBottom: 4 }}>
                🟡 Sin pedir ({amarillos.length})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {amarillos.map(c => (
                  <span key={c.id} style={{
                    background: '#fff8e1', color: '#e65100', border: '1px solid #ffcc80',
                    borderRadius: '100px', padding: '3px 10px', fontSize: '0.82rem', fontWeight: 600,
                  }}>{c.nombre}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stats */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
        {[
          { label: 'Total clientes', valor: clientes.length, color: 'var(--naranja)', icon: '👥' },
          { label: 'Al día 🟢', valor: verdes.length, color: '#4caf50', icon: '' },
          { label: 'Sin pedir 🟡', valor: amarillos.length, color: '#ff9800', icon: '' },
          { label: 'Inactivos 🔴', valor: rojos.length, color: '#f44336', icon: '' },
          { label: 'Nuevos', valor: sinPedidos.length, color: '#9e9e9e', icon: '🆕' },
          { label: 'Pedidos hoy', valor: pedidosHoy.length, color: 'var(--naranja)', icon: '📦' },
          { label: 'Ventas hoy', valor: `$${ventasHoy.toLocaleString('es-AR', { minimumFractionDigits: 0 })}`, color: '#2196f3', icon: '' },
          { label: 'Deuda total', valor: `$${totalDeuda.toLocaleString('es-AR', { minimumFractionDigits: 0 })}`, color: '#f44336', icon: '' },
          { label: 'Envases en calle', valor: totalEnvases, color: 'var(--naranja)', icon: '🫙' },
        ].map(({ label, valor, color, icon }) => (
          <div key={label} className="stat-card">
            <div className="stat-label">{label}</div>
            <div style={{ fontSize: typeof valor === 'string' && valor.length > 6 ? '1.3rem' : '2rem', fontWeight: 800, color }}>
              {valor}
            </div>
          </div>
        ))}
      </div>

      {/* Acciones rápidas */}
      <h3 style={{ fontSize: '0.85rem', color: 'var(--gris-medio)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
        Acciones rápidas
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
        {[
          { label: 'Nuevo pedido', icon: '➕', path: '/pedidos', color: 'var(--naranja)' },
          { label: 'Ver mapa', icon: '🗺️', path: '/repartos', color: '#2196f3' },
          { label: 'Agregar cliente', icon: '👤', path: '/clientes', color: '#9c27b0' },
          { label: 'Ver historial', icon: '📋', path: '/historial', color: '#009688' },
        ].map(({ label, icon, path, color }) => (
          <Link key={path} to={path} style={{ textDecoration: 'none' }}>
            <div className="card" style={{ cursor: 'pointer', borderLeft: `4px solid ${color}`, textAlign: 'center', padding: '1.25rem 1rem' }}>
              <div style={{ fontSize: '1.8rem', marginBottom: 6 }}>{icon}</div>
              <div style={{ fontWeight: 700, color, fontSize: '0.9rem' }}>{label}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Últimos pedidos */}
      {pedidosHoy.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--borde)', fontWeight: 700, fontSize: '0.95rem' }}>
            📦 Pedidos de hoy ({pedidosHoy.length})
          </div>
          {pedidosHoy.slice(0, 5).map(p => (
            <div key={p.id} style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid var(--borde)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem' }}>
              <div>
                <span style={{ fontWeight: 600 }}>{p.clienteNombre}</span>
                <span style={{ color: 'var(--gris-medio)', marginLeft: 8, fontSize: '0.82rem' }}>
                  {(p.items || []).map(i => `${i.cantidad}x ${i.producto}`).join(', ')}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, color: 'var(--naranja)' }}>${(p.total || 0).toLocaleString('es-AR')}</span>
                <span style={{
                  padding: '2px 8px', borderRadius: 100, fontSize: '0.75rem', fontWeight: 600,
                  background: p.pagado ? '#e8f5e9' : '#fff8e1',
                  color: p.pagado ? '#2e7d32' : '#e65100',
                }}>
                  {p.pagado ? '✅' : '⏳'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}