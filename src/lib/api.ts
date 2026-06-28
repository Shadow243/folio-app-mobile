import axios, { AxiosError } from 'axios';

import { ValidationError } from './types';

export const API_URL = 'https://landfall-defense-margarita.ngrok-free.dev/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
  timeout: 15000,
});

let authToken: string | null = null;

export function setApiToken(token: string | null) {
  authToken = token;
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
}

export function getApiToken() {
  return authToken;
}

export function isValidationError(error: unknown): error is AxiosError<ValidationError> {
  return axios.isAxiosError(error) && error.response?.status === 422;
}

/** Convertit un chemin storage (ou une URL locale) en URL accessible via ngrok */
export function getStorageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = API_URL.replace('/api', '');
  if (path.startsWith('http')) {
    // Remplacer le domaine local (folio-app-api.test) par la base ngrok
    return path.replace(/https?:\/\/[^/]+/, base);
  }
  return `${base}/storage/${path}`;
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (data?.message) {
      return data.message;
    }
    if (data?.errors) {
      const firstField = Object.values(data.errors as Record<string, string[]>)[0];
      return firstField?.[0] ?? 'Une erreur est survenue';
    }
  }
  return 'Une erreur est survenue';
}
