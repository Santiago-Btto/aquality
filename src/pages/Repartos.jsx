import { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { getEstadoCliente, ESTADO_COLORES } from '../utils/clienteUtils';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const MENDOZA_CENTER = [-32.8895, -68.8458];

function crearIcono(color) {
  return L.divIcon({
    html: `<div style="width:20px;height:20px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>`,
    className: '', iconSize: [20, 20], iconAnchor: [10, 10],
  });
}

export default function Repartos() {
  const [clientes, setClientes] = useState([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'clientes'), snap => {
      setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, []);

  const clientesConCoords = clientes.filter(c => c.coords?.lat && c.coords?.lon);

  return (
    <div>
      <h1 className="page-title">Repartos — Mapa de Mendoza</h1>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        {Object.entries(ESTADO_COLORES).map(([key, val]) => (
          <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
            <div style={{ width: 14, height: 14, borderRadius: '50%', background: val.border, border: '2px solid white', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
            {val.label} ({clientes.filter(c => getEstadoCliente(c.ultimoPedido) === key).length})
          </div>
        ))}
        <span style={{ marginLeft: 'auto', fontSize: '0.82rem', color: 'var(--gris-medio)' }}>
          {clientesConCoords.length} de {clientes.length} clientes en el mapa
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
            return (
              <Marker key={cliente.id} position={[cliente.coords.lat, cliente.coords.lon]} icon={crearIcono(color)}>
                <Popup>
                  <strong>{cliente.nombre}</strong><br />
                  📍 {cliente.direccion}<br />
                  📞 {cliente.telefono || '—'}<br />
                  💧 Envases: {(cliente.envasesDados || 0) - (cliente.envasesDevueltos || 0)}<br />
                  💰 Saldo: ${(cliente.saldo || 0).toLocaleString('es-AR')}<br />
                  <span style={{ color, fontWeight: 600 }}>{ESTADO_COLORES[estado].label}</span>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {clientes.length > clientesConCoords.length && (
        <p style={{ fontSize: '0.8rem', color: 'var(--gris-medio)', marginTop: '0.5rem', textAlign: 'center' }}>
          ⚠️ {clientes.length - clientesConCoords.length} cliente(s) sin coordenadas — editá su dirección para que aparezcan en el mapa.
        </p>
      )}
    </div>
  );
}