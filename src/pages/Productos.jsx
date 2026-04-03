import { useState, useEffect } from 'react';
import {
  doc, onSnapshot, setDoc, serverTimestamp,
  collection, addDoc, deleteDoc
} from 'firebase/firestore';
import { db } from '../firebase/config';

export default function Productos() {
  const [precios, setPrecios] = useState({ bidon20l: 0, bidon12l: 0, sifon: 0 });
  const [semanas, setSemanas] = useState({ amarillo: 3, rojo: 5 });
  const [repartidores, setRepartidores] = useState([]);
  const [nuevoRepartidor, setNuevoRepartidor] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    const u1 = onSnapshot(doc(db, 'configuracion', 'precios'), snap => {
      if (snap.exists()) setPrecios(snap.data());
    });
    const u2 = onSnapshot(doc(db, 'configuracion', 'semanas'), snap => {
      if (snap.exists()) setSemanas(snap.data());
    });
    const u3 = onSnapshot(collection(db, 'repartidores'), snap =>
      setRepartidores(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return () => { u1(); u2(); u3(); };
  }, []);

  const guardar = async () => {
    setGuardando(true);
    await setDoc(doc(db, 'configuracion', 'precios'), {
      ...precios, updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'configuracion', 'semanas'), {
      ...semanas, updatedAt: serverTimestamp(),
    });
    setGuardando(false);
    setOk(true);
    setTimeout(() => setOk(false), 2500);
  };

  const agregarRepartidor = async () => {
    if (!nuevoRepartidor.trim()) return;
    await addDoc(collection(db, 'repartidores'), {
      nombre: nuevoRepartidor.trim(),
      creadoEn: serverTimestamp(),
    });
    setNuevoRepartidor('');
  };

  const eliminarRepartidor = async (id) => {
    if (!confirm('¿Eliminar este repartidor? No se desasignará de los clientes existentes.')) return;
    await deleteDoc(doc(db, 'repartidores', id));
  };

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <h1 className="page-title">Precios y Configuración</h1>

      {ok && (
        <div style={{
          background: '#e8f5e9', border: '1px solid #4caf50',
          borderRadius: 8, padding: '12px 16px', marginBottom: 16,
          color: '#2e7d32', fontWeight: 600,
        }}>
          ✅ Configuración guardada
        </div>
      )}

      {/* Precios */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <h3 style={{
          marginBottom: '1rem', fontSize: '0.85rem',
          color: 'var(--gris-medio)', textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          💰 Precios de productos
        </h3>
        {[
          { key: 'bidon20l', label: '💧 Bidón 20 litros' },
          { key: 'bidon12l', label: '💧 Bidón 12 litros' },
          { key: 'sifon', label: '🥂 Sifón de Soda' },
        ].map(({ key, label }) => (
          <div className="form-group" key={key}>
            <label>{label}</label>
            <div style={{ position: 'relative' }}>
              <span style={{
                position: 'absolute', left: 12, top: '50%',
                transform: 'translateY(-50%)', color: 'var(--gris-medio)', fontWeight: 600,
              }}>$</span>
              <input
                type="number"
                min="0"
                value={precios[key] || ''}
                onChange={e => setPrecios({ ...precios, [key]: parseFloat(e.target.value) || 0 })}
                placeholder="0"
                style={{ paddingLeft: 28 }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Semanas de alerta */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <h3 style={{
          marginBottom: '0.5rem', fontSize: '0.85rem',
          color: 'var(--gris-medio)', textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          ⏰ Alertas de inactividad
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--gris-medio)', marginBottom: '1rem' }}>
          Semanas sin pedir para cambiar el color del cliente.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group">
            <label>🟡 Semanas → Amarillo</label>
            <input
              type="number"
              min="1"
              value={semanas.amarillo}
              onChange={e => setSemanas({ ...semanas, amarillo: parseInt(e.target.value) || 3 })}
            />
          </div>
          <div className="form-group">
            <label>🔴 Semanas → Rojo</label>
            <input
              type="number"
              min="1"
              value={semanas.rojo}
              onChange={e => setSemanas({ ...semanas, rojo: parseInt(e.target.value) || 5 })}
            />
          </div>
        </div>
      </div>

      {/* Repartidores */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{
          marginBottom: '0.75rem', fontSize: '0.85rem',
          color: 'var(--gris-medio)', textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          🚚 Repartidores
        </h3>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <input
            value={nuevoRepartidor}
            onChange={e => setNuevoRepartidor(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && agregarRepartidor()}
            placeholder="Nombre del repartidor..."
            style={{
              flex: 1, padding: '9px 12px',
              border: '1px solid var(--borde)', borderRadius: 8, fontSize: '0.9rem',
            }}
          />
          <button className="btn-primary" onClick={agregarRepartidor}>
            Agregar
          </button>
        </div>

        {repartidores.length === 0 ? (
          <div style={{ color: 'var(--gris-medio)', fontSize: '0.85rem', textAlign: 'center', padding: '1rem' }}>
            Sin repartidores cargados
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {repartidores.map(r => (
              <div
                key={r.id}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '9px 14px', background: 'var(--gris-claro)',
                  borderRadius: 8, border: '1px solid var(--borde)',
                }}
              >
                <span style={{ fontWeight: 600 }}>🚚 {r.nombre}</span>
                <button
                  onClick={() => eliminarRepartidor(r.id)}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: '#f44336', fontSize: '1rem', padding: '2px 6px',
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Guardar precios y semanas */}
      <button
        className="btn-primary"
        onClick={guardar}
        disabled={guardando}
        style={{ width: '100%', padding: '14px', fontSize: '1rem' }}
      >
        {guardando ? 'Guardando...' : '💾 Guardar precios y configuración'}
      </button>
      <p style={{ fontSize: '0.78rem', color: 'var(--gris-medio)', textAlign: 'center', marginTop: 8 }}>
        Los repartidores se guardan automáticamente al agregarlos.
      </p>
    </div>
  );
}