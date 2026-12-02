// Lista canónica de sectores/gerencias de AUBASA, compartida entre el
// Gestor de Usuarios, Control Documental y filtros por sector/peaje.
export const SECTORES_AUBASA = [
  { value: 'SGI', label: 'SGI (Admin Global)' },
  { value: 'Gerencia Comercial', label: 'Gerencia Comercial' },
  { value: 'Ger. Prevención y Seguridad Integral', label: 'Ger. Prev. y Seg. Integral' },
  { value: 'Operaciones SPP', label: 'Gerencia de Operaciones (SPP - Todas)' },
  { value: 'Operaciones SVIA', label: 'Operaciones - Concesión SVIA' },
  { value: 'Operaciones BALP', label: 'Operaciones - Concesión BALP / ALP (Autopista La Plata)' },
  { value: 'Operaciones ALP', label: 'Operaciones - Concesión ALP' },
  { value: 'Gerencia de Recursos Humanos', label: 'Gerencia de Recursos Humanos' },
  { value: 'Gerencia de Compras', label: 'Gerencia de Compras' },
  { value: 'CCM', label: 'CCM' },
  { value: 'Mantenimiento', label: 'Gerencia de Mantenimiento-Taller Mecanico' },
  { value: 'Asistencia Vial', label: 'Asistencia Vial' },
  { value: 'Sistemas', label: 'Sistemas' },
  { value: 'Asuntos Legales', label: 'Asuntos Legales' }
];

export const PEAJES_AUBASA = [
  { value: 'La Huella', label: 'La Huella (SVIA)', concesion: 'SVIA' },
  { value: 'Gral. Madariaga', label: 'Gral. Madariaga (SVIA)', concesion: 'SVIA' },
  { value: 'Mar Chiquita', label: 'Mar Chiquita (SVIA)', concesion: 'SVIA' },
  { value: 'Maipú', label: 'Maipú (SVIA)', concesion: 'SVIA' },
  { value: 'Samborombón', label: 'Samborombón (SVIA)', concesion: 'SVIA' },
  { value: 'Dock Sud', label: 'Dock Sud (BALP)', concesion: 'BALP' },
  { value: 'Hudson', label: 'Hudson (BALP)', concesion: 'BALP' },
  { value: 'Bernal', label: 'Bernal (BALP)', concesion: 'BALP' },
  { value: 'Quilmes', label: 'Quilmes (BALP)', concesion: 'BALP' },
  { value: 'Berazategui', label: 'Berazategui (BALP)', concesion: 'BALP' }
];

export function parseSectorAndPeaje(rawSector) {
  if (!rawSector) return { baseSector: 'Pendiente de Asignación', peaje: '' };
  const trimmed = rawSector.trim();
  if (trimmed.includes('::')) {
    const [base, peaje] = trimmed.split('::').map(s => s.trim());
    const matchedPeaje = PEAJES_AUBASA.find(p => matchesPeajeName(peaje, p.value));
    return {
      baseSector: base || 'Pendiente de Asignación',
      peaje: matchedPeaje ? matchedPeaje.value : (peaje || '')
    };
  }
  const lower = normStr(trimmed);
  for (const p of PEAJES_AUBASA) {
    const pNorm = normStr(p.value).replace(/^gral\.?\s*/, '');
    if (lower === pNorm || lower === normStr(p.value)) {
      return {
        baseSector: p.concesion === 'SVIA' ? 'Operaciones SVIA' : 'Operaciones BALP',
        peaje: p.value
      };
    }
    const suffixDash = ` - ${pNorm}`;
    const suffixDashFull = ` - ${normStr(p.value)}`;
    if (lower.endsWith(suffixDashFull) || lower.endsWith(suffixDash)) {
      const idx = trimmed.lastIndexOf(' - ');
      return {
        baseSector: idx > 0 ? trimmed.slice(0, idx).trim() : (p.concesion === 'SVIA' ? 'Operaciones SVIA' : 'Operaciones BALP'),
        peaje: p.value
      };
    }
    if (lower.includes(`(${pNorm})`) || lower.includes(`(${normStr(p.value)})`)) {
      const idx = trimmed.lastIndexOf('(');
      return {
        baseSector: idx > 0 ? trimmed.slice(0, idx).trim() : (p.concesion === 'SVIA' ? 'Operaciones SVIA' : 'Operaciones BALP'),
        peaje: p.value
      };
    }
  }
  return { baseSector: trimmed, peaje: '' };
}

export function formatSectorWithPeaje(baseSector, peaje) {
  const cleanBase = (baseSector || '').trim();
  const cleanPeaje = (peaje || '').trim();
  if (!cleanPeaje || cleanBase === 'SGI') return cleanBase;
  return `${cleanBase} :: ${cleanPeaje}`;
}

function normStr(s) {
  return (s || '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function matchesPeajeName(userPeaje, itemSitio) {
  if (!userPeaje) return true;
  if (!itemSitio) return true;
  const u = normStr(userPeaje).replace(/^gral\.?\s*/, '');
  const it = normStr(itemSitio).replace(/^gral\.?\s*/, '');
  return u === it || u.includes(it) || it.includes(u);
}

export function getConcesionForPeaje(peaje) {
  if (!peaje) return '';
  const match = PEAJES_AUBASA.find(p => matchesPeajeName(peaje, p.value));
  return match ? match.concesion : '';
}

export function matchesUserSector(userSector, userPeaje, itemSector, itemConcesion, itemSitio) {
  if (!userSector || userSector === 'Pendiente de Asignación') return false;
  if (userSector === 'SGI') return true;

  const uNorm = normStr(userSector);
  const iNorm = normStr(itemSector);

  let sectorMatch = false;
  if (uNorm === iNorm) {
    sectorMatch = true;
  } else if (uNorm.includes('operaciones')) {
    sectorMatch = iNorm.includes('operaciones') || iNorm.includes('peaje') || iNorm.includes('spp');
  } else if (uNorm.includes('comercial')) {
    sectorMatch = iNorm.includes('comercial');
  } else if (uNorm.includes('ccm') || uNorm.includes('monitoreo')) {
    sectorMatch = iNorm.includes('ccm') || iNorm.includes('monitoreo');
  } else if (uNorm.includes('mantenimiento') || uNorm.includes('taller')) {
    sectorMatch = iNorm.includes('mantenimiento') || iNorm.includes('taller');
  } else if (uNorm.includes('recursos humanos') || uNorm.includes('rrhh')) {
    sectorMatch = iNorm.includes('recursos humanos') || iNorm.includes('rrhh');
  } else if (uNorm.includes('compras')) {
    sectorMatch = iNorm.includes('compras');
  } else if (uNorm.includes('sistemas') || uNorm.includes('tecnologia')) {
    sectorMatch = iNorm.includes('sistemas') || iNorm.includes('tecnologia');
  } else if (uNorm.includes('legales')) {
    sectorMatch = iNorm.includes('legales');
  } else if (uNorm.includes('asistencia vial') || uNorm.includes('prevencion') || uNorm.includes('seguridad')) {
    sectorMatch = iNorm.includes('asistencia vial') || iNorm.includes('prevencion') || iNorm.includes('seguridad');
  }

  if (!sectorMatch) return false;

  // Si es Operaciones SVIA o tiene un peaje de SVIA, validar concesión si el registro especifica una
  if (itemConcesion) {
    const cNorm = normStr(itemConcesion);
    if (uNorm.includes('svia')) {
      if (cNorm && !cNorm.includes('svia')) return false;
    } else if (uNorm.includes('balp') || uNorm.includes('alp')) {
      if (cNorm && !cNorm.includes('balp') && !cNorm.includes('alp')) return false;
    }
  }

  // Si el usuario tiene un Peaje asignado y el registro tiene un sitio/peaje específico, validar que coincida
  if (userPeaje && itemSitio) {
    return matchesPeajeName(userPeaje, itemSitio);
  }

  return true;
}

// Sectores "revisores" válidos, sin SGI (que es el admin global que gestiona el documento).
export const SECTORES_REVISORES = SECTORES_AUBASA.filter(s => s.value !== 'SGI');
