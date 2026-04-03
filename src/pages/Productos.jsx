import { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import { CONFIG_SEMANAS } from '../utils/clienteUtils';

export default function Productos() {
  const [precios, setPrecios] = useState({ bidon20l: 0, bidon12l: 0, sifon: 0 });
  const [semanas, setSemanas] = useState({ amarillo: CONFIG_SEMANAS.amarillo, rojo: CONFIG_SEMANAS.rojo });
  const [guardando, setGuardando] = useState(false);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'configuracion', 'precios'), snap => {
      if (snap.exists()) setPrecios(snap.data());
    });
    const unsub2 = onSnapshot(doc(db, 'configuracion', 'semanas'), snap => {
      if (snap.exists()) setSemanas(snap.data());
    });
    return () => { unsub(); unsub2(); };
  }, []);

  const guardar = async () => {
    setGuardando(true);
    await setDoc(doc(db, 'configuracion', 'precios'), { ...precios, updatedAt: serverTimestamp() });
    await setDoc(doc(db, 'configuracion', 'semanas'), { ...semanas, updatedAt: serverTimestamp() });
    setGuardando(false);
    setOk(true);
    setTimeout(() => setOk(false), 2500);
  };

  return (
    <div style={{ maxWidth: 500, margin: '0 auto' }}>
      <h1 className="page-title">Precios y Configuración</h1>

      {ok && (
        <div style={{ background: '#e8f5e9', border: '1px solid #4caf50', borderRadius: 8, padding: '12px 16px', marginBottom: 16, color: '#2e7d32', fontWeight: 600 }}>
          ✅ Configuración guardada
        </div>
      )}

      <div className="card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ marginBottom: '1rem', fontSize: '1rem', color: 'var(--gris-medio)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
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
              <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--gris-medio)' }}>$</span>
              <input
                type="number" min="0"
                value={precios[key] || ''}
                onChange={e => setPrecios({...precios, [key]: parseFloat(e.target.value) || 0})}
                style={{ paddingLeft: 28 }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ marginBottom: '0.5rem', fontSize: '1rem', color: 'var(--gris-medio)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          ⏰ Alertas de inactividad
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--gris-medio)', marginBottom: '1rem' }}>
          Cuántas semanas sin pedir para cambiar el color del cliente.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group">
            <label>🟡 Semanas → Amarillo</label>
            <input type="number" min="1" value={semanas.amarillo} onChange={e => setSemanas({...semanas, amarillo: parseInt(e.target.value) || 3})} />
          </div>
          <div className="form-group">
            <label>🔴 Semanas → Rojo</label>
            <input type="number" min="1" value={semanas.rojo} onChange={e => setSemanas({...semanas, rojo: parseInt(e.target.value) || 5})} />
          </div>
        </div>
      </div>

      <button className="btn-primary" onClick={guardar} disabled={guardando} style={{ width: '100%', padding: '14px' }}>
        {guardando ? 'Guardando...' : 'Guardar configuración'}
      </button>
    </div>
  );
}