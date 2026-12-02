import React, { createContext, useState, useContext, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { parseSectorAndPeaje, matchesUserSector } from '../lib/sectoresAubasa';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null); // 'SGI' o 'Sector'
  const [userSector, setUserSector] = useState(null); // Ej: 'Operaciones SVIA'
  const [userPeaje, setUserPeaje] = useState(''); // Ej: 'La Huella'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Obtener la sesión actual
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    // 2. Escuchar cambios de sesión (Login / Logout) sin desmontar ni resetear la pantalla en renovaciones de token (>1-2 hs)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setUserRole(null);
        setUserSector(null);
        setUserPeaje('');
        setLoading(false);
        return;
      }
      if (session?.user) {
        setUser(prev => (prev?.id === session.user.id ? prev : session.user));
        fetchProfile(session.user.id);
      }
    });

    // 3. Keep-alive cada 10 minutos para sesiones largas de auditoría (+2 hs)
    const keepAlive = setInterval(() => {
      supabase.auth.getSession().catch(() => {});
    }, 10 * 60 * 1000);

    return () => {
      subscription.unsubscribe();
      clearInterval(keepAlive);
    };
  }, []);

  const fetchProfile = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('role, sector')
        .eq('id', userId)
        .single();
        
      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching profile:', error);
      }
      
      // Hardcode admin role for the owner to prevent lockouts
      const email = (await supabase.auth.getSession()).data?.session?.user?.email;
      
      if (email === 'sgiaubasa@gmail.com') {
        setUserRole('SGI');
        setUserSector('SGI');
        setUserPeaje('');
        return;
      }

      if (data) {
        const parsed = parseSectorAndPeaje(data.sector);
        // Si el usuario tiene un Peaje/Estación asignado o un sector distinto de SGI,
        // siempre se restringe como rol 'Sector' aunque en la tabla haya quedado 'SGI' por error.
        const isRestrictedSector =
          Boolean(parsed.peaje) ||
          (Boolean(parsed.baseSector) && parsed.baseSector !== 'SGI' && parsed.baseSector !== 'Pendiente de Asignación');
        const effectiveRole = isRestrictedSector ? 'Sector' : data.role;
        setUserRole(effectiveRole);
        setUserSector(parsed.baseSector);
        setUserPeaje(effectiveRole === 'SGI' ? '' : parsed.peaje);
      } else {
        // Fallback por si no existe el perfil aún
        setUserRole('Sector');
        setUserSector('Pendiente de Asignación');
        setUserPeaje('');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const checkPermission = (itemSector, itemConcesion, itemSitio) => {
    if (userRole === 'SGI') return true; // Admin global
    return matchesUserSector(userSector, userPeaje, itemSector, itemConcesion, itemSitio);
  };

  const userSectorDisplay = userPeaje ? `${userSector} (${userPeaje})` : userSector;

  return (
    <AuthContext.Provider value={{ user, userRole, userSector, userPeaje, userSectorDisplay, loading, login, logout, checkPermission }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
