import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import { api } from '../services/api';

const AuthContext = createContext(null);

export const ROLE_HOME = {
  BRAND_OWNER: '/brand',
  FRANCHISEE_OWNER: '/franchisee',
  EMPLOYEE: '/employee',
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [franchise, setFranchise] = useState(null);
  const [stores, setStores] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState(() => localStorage.getItem('ff_store_id') || '');
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const persistStoreId = useCallback((id) => {
    setSelectedStoreId(id);
    if (id) localStorage.setItem('ff_store_id', id);
    else localStorage.removeItem('ff_store_id');
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('ff_token') || sessionStorage.getItem('ff_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      const payload = data.data;
      setUser(payload.user);
      setFranchise(payload.franchise || null);
      setStores(payload.stores || []);
      setEmployee(payload.employee || null);

      if (payload.user.role === 'FRANCHISEE_OWNER' && payload.stores?.length) {
        const saved = localStorage.getItem('ff_store_id');
        if (saved && payload.stores.some((s) => s._id === saved)) {
          setSelectedStoreId(saved);
        } else {
          setSelectedStoreId(''); // "" = Consolidated All Stores view
        }
      } else if (payload.user.role === 'EMPLOYEE' && payload.employee?.storeId?._id) {
        setSelectedStoreId(payload.employee.storeId._id);
      }

      try {
        const nRes = await api.get('/notifications');
        setUnreadCount(nRes.data.data.unreadCount || 0);
      } catch {
        // non-blocking
      }
    } catch {
      localStorage.removeItem('ff_token');
      sessionStorage.removeItem('ff_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
    const onUnauth = () => {
      setUser(null);
      setFranchise(null);
      setStores([]);
      setEmployee(null);
    };
    window.addEventListener('ff:unauthorized', onUnauth);
    return () => window.removeEventListener('ff:unauthorized', onUnauth);
  }, [refreshProfile]);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }
    const token = localStorage.getItem('ff_token') || sessionStorage.getItem('ff_token');
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const s = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    s.on('notification', () => {
      setUnreadCount((c) => c + 1);
      window.dispatchEvent(new Event('ff:notification'));
    });
    setSocket(s);
    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  const login = async ({ email, password, rememberMe = true }) => {
    const { data } = await api.post('/auth/login', { email, password, rememberMe });
    const { token, user: u, franchise: f, stores: st, employee: emp } = data.data;
    if (rememberMe) {
      localStorage.setItem('ff_token', token);
      sessionStorage.removeItem('ff_token');
    } else {
      sessionStorage.setItem('ff_token', token);
      localStorage.removeItem('ff_token');
    }
    setUser(u);
    setFranchise(f || null);
    setStores(st || []);
    setEmployee(emp || null);
    if (u.role === 'EMPLOYEE' && emp?.storeId?._id) {
      persistStoreId(emp.storeId._id);
    } else {
      persistStoreId('');
    }
    return u;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error on logout
    }
    localStorage.removeItem('ff_token');
    sessionStorage.removeItem('ff_token');
    localStorage.removeItem('ff_store_id');
    setUser(null);
    setFranchise(null);
    setStores([]);
    setEmployee(null);
    setSelectedStoreId('');
    setUnreadCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        franchise,
        stores,
        selectedStoreId,
        setSelectedStoreId: persistStoreId,
        employee,
        loading,
        unreadCount,
        setUnreadCount,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
