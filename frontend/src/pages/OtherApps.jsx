import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../contexts/AuthContext';
import { ExternalLink, Grid, ShieldAlert, ArrowLeft, Maximize2, Minimize2 } from 'lucide-react';

const APPS_LIST = [
  {
    id: 'gestion-sgi',
    name: 'Gestión SGI',
    description: 'Plataforma principal de gestión interna SGI.',
    url: 'https://gestion-sgi.netlify.app/',
    allowedSectors: ['SGI'],
    requiresSGI: true,
    color: '#0ea5e9' // sky-500
  },
  {
    id: 'formacion',
    name: 'Formación y Competencia',
    description: 'Portal de capacitación y evaluación de competencias.',
    url: 'https://formacion-y-competencia.vercel.app/',
    allowedSectors: ['ALL'],
    requiresSGI: false,
    color: '#8b5cf6' // violet-500
  },
  {
    id: 'mantenimiento',
    name: 'SGI Mantenimiento',
    description: 'Gestión de mantenimiento y operaciones.',
    url: 'https://sgi-mantenimiento.onrender.com',
    allowedSectors: ['ALL'],
    requiresSGI: false,
    color: '#f59e0b' // amber-500
  },
  {
    id: 'proveedores',
    name: 'Proveedores Compras',
    description: 'Portal de gestión y evaluación de proveedores.',
    url: 'https://proveedores-compras.onrender.com',
    allowedSectors: ['ALL'],
    requiresSGI: false,
    color: '#10b981' // emerald-500
  }
];

export default function OtherApps() {
  const { userRole, userSector } = useAuth();
  const [activeApp, setActiveApp] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Filtrar aplicaciones: Gestión SGI solo la ve SGI; todas las demás aparecen para todos los sectores
  const visibleApps = APPS_LIST.filter(app => {
    if (app.requiresSGI) {
      return userRole === 'SGI' || userSector === 'SGI';
    }
    if (userRole === 'SGI') return true;
    if (app.allowedSectors.includes('ALL')) return true;
    return app.allowedSectors.includes(userSector);
  });

  if (activeApp) {
    const windowContent = (
      <div
        style={
          isFullscreen
            ? {
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100vw',
                height: '100vh',
                zIndex: 99999,
                backgroundColor: '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                padding: '12px'
              }
            : {
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                height: 'calc(100vh - 180px)',
                minHeight: '650px'
              }
        }
      >
        <div
          className="glass"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 16px',
            marginBottom: '10px',
            borderRadius: '12px',
            borderTop: `4px solid ${activeApp.color}`,
            flexWrap: 'wrap',
            gap: '12px',
            flexShrink: 0,
            backgroundColor: '#ffffff'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={() => {
                setActiveApp(null);
                setIsFullscreen(false);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'white',
                color: 'var(--text-primary)',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              <ArrowLeft size={16} />
              Volver a Otras Aplicaciones
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: activeApp.color,
                  display: 'inline-block'
                }}
              />
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--text-primary)' }}>
                  {activeApp.name}
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {activeApp.description}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setIsFullscreen(prev => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: `1px solid ${activeApp.color}`,
                backgroundColor: isFullscreen ? '#f1f5f9' : `${activeApp.color}15`,
                color: isFullscreen ? 'var(--text-primary)' : activeApp.color,
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer'
              }}
              title={isFullscreen ? 'Salir de pantalla completa' : 'Ocupar toda la pantalla'}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              {isFullscreen ? 'Reducir ventana' : 'Ampliar a pantalla completa'}
            </button>

            <a
              href={activeApp.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                backgroundColor: activeApp.color,
                color: 'white',
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: '13px'
              }}
            >
              <ExternalLink size={15} />
              Abrir en pestaña nueva
            </a>
          </div>
        </div>

        <div
          className="glass"
          style={{
            flex: 1,
            width: '100%',
            height: isFullscreen ? 'calc(100vh - 85px)' : 'calc(100vh - 255px)',
            minHeight: '560px',
            borderRadius: '12px',
            overflow: 'hidden',
            border: '1px solid var(--border-color)',
            backgroundColor: 'white',
            display: 'flex'
          }}
        >
          <iframe
            src={activeApp.url}
            title={activeApp.name}
            style={{
              width: '100%',
              height: '100%',
              minHeight: '560px',
              border: 'none',
              display: 'block'
            }}
            allow="clipboard-read; clipboard-write; fullscreen"
          />
        </div>
      </div>
    );

    if (isFullscreen && typeof document !== 'undefined') {
      return createPortal(windowContent, document.body);
    }

    return windowContent;
  }

  return (
    <div className="module-container">
      <div className="module-header animate-fade-in">
        <div>
          <h2>Otras Aplicaciones</h2>
          <p>Acceso directo a las diferentes plataformas del ecosistema SGI (se abren integradas dentro del portal).</p>
        </div>
        <div style={{ padding: '8px', backgroundColor: 'var(--bg-primary)', borderRadius: '8px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
          <ShieldAlert size={16} />
          Solo ves las apps autorizadas para tu sector
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
        gap: '24px',
        marginTop: '24px'
      }} className="animate-fade-in delay-1">
        {visibleApps.map(app => (
          <div
            key={app.id}
            onClick={() => setActiveApp(app)}
            className="glass"
            style={{
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              textDecoration: 'none',
              color: 'inherit',
              cursor: 'pointer',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              borderTop: `4px solid ${app.color}`
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow = 'var(--shadow-lg)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.boxShadow = 'var(--shadow-md)';
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{
                backgroundColor: `${app.color}15`,
                color: app.color,
                padding: '12px',
                borderRadius: '12px'
              }}>
                <Grid size={24} />
              </div>
              <a
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title="Abrir en una pestaña nueva"
                style={{ color: 'var(--text-secondary)', padding: '4px' }}
              >
                <ExternalLink size={20} />
              </a>
            </div>
            <div>
              <h3 style={{ margin: '0 0 8px 0', color: 'var(--text-primary)', fontSize: '18px' }}>{app.name}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '14px', lineHeight: '1.5' }}>
                {app.description}
              </p>
            </div>
            <div style={{ 
              marginTop: 'auto', 
              paddingTop: '16px', 
              borderTop: '1px solid var(--border-color)',
              fontSize: '12px',
              color: app.color,
              fontWeight: '600',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span>Abrir ventana aquí dentro →</span>
            </div>
          </div>
        ))}
      </div>
      
      {visibleApps.length === 0 && (
        <div className="glass" style={{ padding: '40px', textAlign: 'center', marginTop: '24px' }}>
          <p style={{ color: 'var(--text-secondary)' }}>No tienes aplicaciones asignadas para tu sector.</p>
        </div>
      )}
    </div>
  );
}
