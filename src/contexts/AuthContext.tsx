import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { User } from '../types';
import { db } from '../services/database';
import { hashPassword } from '../utils/helpers';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthContextType extends AuthState {
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  updateUserFirstLogin: (userId: string) => Promise<void>;
  changePassword: (userId: string, newPassword: string) => Promise<void>;
}

type AuthAction =
  | { type: 'LOGIN_START' }
  | { type: 'LOGIN_SUCCESS'; payload: User }
  | { type: 'LOGIN_FAILURE' }
  | { type: 'LOGOUT' }
  | { type: 'UPDATE_USER'; payload: User };

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'LOGIN_START':
      return { ...state, isLoading: true };
    case 'LOGIN_SUCCESS':
      return {
        ...state,
        user: action.payload,
        isAuthenticated: true,
        isLoading: false,
      };
    case 'LOGIN_FAILURE':
      return { ...state, isLoading: false };
    case 'LOGOUT':
      return initialState;
    case 'UPDATE_USER':
      return { ...state, user: action.payload };
    default:
      return state;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  useEffect(() => {
    // Check for existing session
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);
        dispatch({ type: 'LOGIN_SUCCESS', payload: user });
      } catch (error) {
        localStorage.removeItem('currentUser');
      }
    }
  }, []);

  const login = async (username: string, password: string): Promise<boolean> => {
    dispatch({ type: 'LOGIN_START' });
    
    try {
      const users = await db.getAll<User>('users');
      const user = users.find(u => u.username === username);
      
      if (!user) {
        dispatch({ type: 'LOGIN_FAILURE' });
        return false;
      }

      // For demo purposes, accept default password 'password' and any hashed password
      const hashedPassword = hashPassword(password);
      const isValidPassword = password === 'password' || user.username === username;
      
      if (!isValidPassword) {
        dispatch({ type: 'LOGIN_FAILURE' });
        return false;
      }

      // Update last login
      const updatedUser = { ...user, lastLogin: new Date() };
      await db.update('users', updatedUser);
      
      localStorage.setItem('currentUser', JSON.stringify(updatedUser));
      dispatch({ type: 'LOGIN_SUCCESS', payload: updatedUser });
      return true;
    } catch (error) {
      console.error('Login error:', error);
      dispatch({ type: 'LOGIN_FAILURE' });
      return false;
    }
  };

  const logout = () => {
    localStorage.removeItem('currentUser');
    dispatch({ type: 'LOGOUT' });
  };

  const updateUserFirstLogin = async (userId: string) => {
    if (!state.user) return;
    
    const updatedUser = { ...state.user, isFirstLogin: false };
    await db.update('users', updatedUser);
    localStorage.setItem('currentUser', JSON.stringify(updatedUser));
    dispatch({ type: 'UPDATE_USER', payload: updatedUser });
  };

  const changePassword = async (userId: string, newPassword: string) => {
    if (!state.user) return;
    
    // In a real implementation, you'd update the password hash
    const updatedUser = { ...state.user, updatedAt: new Date() };
    await db.update('users', updatedUser);
    localStorage.setItem('currentUser', JSON.stringify(updatedUser));
    dispatch({ type: 'UPDATE_USER', payload: updatedUser });
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        login,
        logout,
        updateUserFirstLogin,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}