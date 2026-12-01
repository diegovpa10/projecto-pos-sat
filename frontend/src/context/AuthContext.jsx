import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('sat_pos_token'));
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    async function verificarSesion() {
      if (token) {
        try {
          const res = await api.getPerfil();
          if (res.ok) {
            setUsuario(res.usuario);
          } else {
            cerrarSesion();
          }
        } catch (err) {
          console.error('Error al verificar sesión:', err);
          cerrarSesion();
        }
      }
      setCargando(false);
    }
    verificarSesion();
  }, [token]);

  const iniciarSesion = async (usuarioInput, passwordInput) => {
    const res = await api.login(usuarioInput, passwordInput);
    if (res.ok && res.token) {
      localStorage.setItem('sat_pos_token', res.token);
      setToken(res.token);
      setUsuario(res.usuario);
      return res;
    }
    throw new Error(res.mensaje || 'Error al autenticar');
  };

  const cerrarSesion = () => {
    localStorage.removeItem('sat_pos_token');
    setToken(null);
    setUsuario(null);
  };

  const rol = (usuario?.rol || '').toUpperCase();
  const esAdmin = rol === 'ADMIN';
  const esSupervisor = rol === 'SUPERVISOR';
  const esCajero = rol === 'CAJERO';
  const puedeCancelar = esAdmin || esSupervisor;
  const puedeEliminar = esAdmin || esSupervisor;
  const puedeConfigurar = esAdmin;
  const puedeAuditar = esAdmin || esSupervisor;

  return (
    <AuthContext.Provider value={{
      usuario,
      token,
      cargando,
      iniciarSesion,
      cerrarSesion,
      rol,
      esAdmin,
      esSupervisor,
      esCajero,
      puedeCancelar,
      puedeEliminar,
      puedeConfigurar,
      puedeAuditar
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
