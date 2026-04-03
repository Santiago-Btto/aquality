import { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot, doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { getEstadoCliente, ESTADO_COLORES } from '../utils/clienteUtils';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const MENDOZA_CENTER = [-32.8895, -68.8458];

function crearIcono(color, numero = null) {
  return L.divIcon({
    html: `<div style="
      width:28px;height:28px;border-radius:50%;
      background:${color};border:3px solid white;
      box-shadow:0 2px 6px rgba(0,0,0,0.3);
      display:flex;align-items:center;justify-content:center;
      color:white;font-weight:800;font-size:11px;
    ">${numero || ''}</div>`,
    className: '', iconSize: [28, 28], iconAnchor: [14, 14],
  });
}

export default function Repartos() {
  const [clientes, setClientes] = useState([]);
  const [repartidores, setRepartidores] = useState([]);
  const [filtroRepartidor, setFiltroRepartidor] = useState('todos');
  const [rutaHoy, setRutaHoy] = useState([]); // array de clienteIds en orden
  const [tab, setTab] = useState('mapa'); // 'mapa' | 'ruta'
  const fechaHoy = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'clientes'), snap =>
      setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const u2 = onSnapshot(collection(db, 'repartidores'), snap =>
      setRepartidores(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    // Cargar ruta del día
    getDoc(doc(db, 'rutas', fechaHoy)).then(snap => {
      if (snap.exists()) setRutaHoy(snap.data().clienteIds || []);
    });
    return () => { u1(); u2(); };
  }, []);

  const guardarRuta = async (nuevaRuta) => {
    setRutaHoy(nuevaRuta);
    await setDoc(doc(db, 'rutas', fechaHoy), {
      clienteIds: nuevaRuta,
      fecha: serverTimestamp(),
    });
  };

  const toggleEnRuta = (clienteId) => {
    const nueva = rutaHoy.includes(clienteId)
      ? rutaHoy.filter(id => id !== clienteId)
      : [...rutaHoy, clienteId];
    guardarRuta(nueva);
  };

  const moverEnRuta = (index, direccion) => {
    const nueva = [...rutaHoy];
    const destino = index + direccion;
    if (destino < 0 || destino >= nueva.length) return;
    [nueva[index], nueva[destino]] = [nueva[destino], nueva[index]];
    guardarRuta(nueva);
  };

  const clientesFiltrados = clientes.filter(c => {
    if (filtroRepartidor === 'todos') return true;
    return c.repartidorId === filtroRepartidor;
  });

  const clientesConCoords = clientesFiltrados.filter(c => c.coords?.lat && c.coords?.lon);

  const clientesEnRuta = rutaHoy
    .map(id => clientes.find(c => c.id === id))
    .filter(Boolean);

  const imprimir = () => {
    const ventana = window.open('', '_blank');
    const contenido = clientesEnRuta.map((c, i) =>
      `<tr>
        <td>${i + 1}</td>
        <td><strong>${c.nombre}</strong></td>
        <td>${c.direccion || '—'}</td>
        <td>${c.telefono || '—'}</td>
        <td>${(c.envasesDados || 0) - (c.envasesDevueltos || 0)} envases</td>
        <td>${c.repartidorId ? repartidores.find(r => r.id === c.repartidorId)?.nombre || '—' : '—'}</td>
      </tr>`
    ).join('');

    ventana.document.write(`
      <html><head><title>Ruta del ${format(new Date(), "d 'de' MMMM yyyy", { locale: es })}</title>
      <style>
        body { font-family: sans-serif; padding: 20px; }
        h2 { color: #f97316; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th { background: #f97316; color: white; padding: 10px; text-align: left; }
        td { padding: 10px; border-bottom: 1px solid #eee; }
        tr:nth-child(even) td { background: #fafafa; }
      </style></head>
      <body>
        <h2>💧 Ruta de Reparto</h2>
        <p>${format(new Date(), "EEEE d 'de' MMMM yyyy", { locale: es })} — ${clientesEnRuta.length} paradas</p>
        <table>
          <thead><tr><th>#</th><th>Cliente</th><th>Dirección</th><th>Teléfono</th><th>Envases</th><th>Repartidor</th></tr></thead>
          <tbody>${contenido}</tbody>
        </table>
      </body></html>
    `);
    ventana.document.close();
    ventana.print();
  };

  return (
    <div>
      <h1 className="page-title">Repartos</h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
        {[['mapa', '🗺️ Mapa'], ['ruta', `📋 Ruta del día (${rutaHoy.length})`]].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} style={{
            padding: '8px 20px', borderRadius: 8, border: '1px solid',
            borderColor: tab === key ? 'var(--naranja)' : 'var(--borde)',
            background: tab === key ? 'var(--naranja)' : 'white',
            color: tab === key ? 'white' : 'var(--gris-medio)',
            fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem',
          }}>{label}</button>
        ))}
      </div>

      {/* Filtro repartidor */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '0.85rem', color: 'var(--gris-medio)', fontWeight: 600 }}>Repartidor:</span>
        {['todos', ...repartidores.map(r => r.id)].map(id => {
          const nombre = id === 'todos' ? 'Todos' : repartidores.find(r => r.id === id)?.nombre;
          return (
            <button key={id} onClick={() => setFiltroRepartidor(id)} style={{
              padding: '5px 14px', borderRadius: '100px', border: '1px solid',
              borderColor: filtroRepartidor === id ? 'var(--naranja)' : 'var(--borde)',
              background: filtroRepartidor === id ? 'var(--naranja)' : 'white',
              color: filtroRepartidor === id ? 'white' : 'var(--gris-medio)',
              cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600,
            }}>{nombre}</button>
          );
        })}
      </div>

      {tab === 'mapa' && (
        <>
          {/* Leyenda */}
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {Object.entries(ESTADO_COLORES).map(([key, val]) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                <div style={{ width: 14, height: 14, borderRadius: '50%', background: val.border, border: '2px solid white', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
                {val.label} ({clientesFiltrados.filter(c => getEstadoCliente(c.ultimoPedido) === key).length})
              </div>
            ))}
            <span style={{ marginLeft: 'auto', fontSize: '0.82rem', color: 'var(--gris-medio)' }}>
              {clientesConCoords.length}/{clientesFiltrados.length} en mapa
            </span>
          </div>

          <div className="map-container">
            <MapContainer center={MENDOZA_CENTER} zoom={12} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {clientesConCoords.map(cliente => {
                const estado = getEstadoCliente(cliente.ultimoPedido);
                const color = ESTADO_COLORES[estado].border;
                const numRuta = rutaHoy.indexOf(cliente.id) + 1;
                return (
                  <Marker key={cliente.id} position={[cliente.coords.lat, cliente.coords.lon]}
                    icon={crearIcono(color, numRuta > 0 ? numRuta : null)}>
                    <Popup>
                      <strong>{cliente.nombre}</strong><br />
                      📍 {cliente.direccion}<br />
                      📞 {cliente.telefono || '—'}<br />
                      💧 Envases: {(cliente.envasesDados || 0) - (cliente.envasesDevueltos || 0)}<br />
                      💰 Saldo: ${(cliente.saldo || 0).toLocaleString('es-AR')}<br />
                      <span style={{ color, fontWeight: 600 }}>{ESTADO_COLORES[estado].label}</span><br />
                      <button
                        onClick={() => toggleEnRuta(cliente.id)}
                        style={{
                          marginTop: 6, padding: '4px 10px', borderRadius: 6,
                          background: rutaHoy.includes(cliente.id) ? '#f44336' : '#f97316',
                          color: 'white', border: 'none', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600,
                        }}>
                        {rutaHoy.includes(cliente.id) ? '✕ Quitar de ruta' : '+ Agregar a ruta hoy'}
                      </button>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        </>
      )}

      {tab === 'ruta' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div style={{ fontSize: '0.9rem', color: 'var(--gris-medio)' }}>
              {format(new Date(), "EEEE d 'de' MMMM", { locale: es })} — {clientesEnRuta.length} paradas
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn-secondary" onClick={() => guardarRuta([])}>Limpiar ruta</button>
              <button className="btn-primary" onClick={imprimir} disabled={clientesEnRuta.length === 0}>
                🖨️ Imprimir ruta
              </button>
            </div>
          </div>

          {clientesEnRuta.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gris-medio)' }}>
              <div style={{ fontSize: '2rem', marginBottom: 8 }}>🗺️</div>
              Abrí el mapa y tocá los marcadores para agregar clientes a la ruta de hoy
            </div>
          ) : clientesEnRuta.map((cliente, index) => {
            const estado = getEstadoCliente(cliente.ultimoPedido);
            const colores = ESTADO_COLORES[estado];
            return (
              <div key={cliente.id} className="card" style={{ borderLeft: `4px solid ${colores.border}`, marginBottom: 8, display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{
                  width: 32, height: 32, borderRadius: '50%', background: colores.border,
                  color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 800, fontSize: '0.9rem', flexShrink: 0,
                }}>{index + 1}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{cliente.nombre}</div>
                  <div style={{ fontSize: '0.83rem', color: 'var(--gris-medio)' }}>
                    📍 {cliente.direccion} &nbsp;|&nbsp; 📞 {cliente.telefono || '—'} &nbsp;|&nbsp;
                    💧 {(cliente.envasesDados || 0) - (cliente.envasesDevueltos || 0)} envases &nbsp;|&nbsp;
                    💰 ${(cliente.saldo || 0).toLocaleString('es-AR')}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <button className="btn-icon" onClick={() => moverEnRuta(index, -1)} disabled={index === 0} style={{ fontSize: '0.7rem' }}>▲</button>
                  <button className="btn-icon" onClick={() => moverEnRuta(index, 1)} disabled={index === clientesEnRuta.length - 1} style={{ fontSize: '0.7rem' }}>▼</button>
                </div>
                <button className="btn-icon" onClick={() => toggleEnRuta(cliente.id)} style={{ color: '#f44336' }}>✕</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}