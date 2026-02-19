import Constants from 'expo-constants';
import axios from 'axios';

const baseURL = Constants.expoConfig?.extra?.apiBaseUrl;

const api = axios.create({
  baseURL,
  maxBodyLength: Infinity,
  maxContentLength: Infinity,
});

export function setAuthToken(token) {
  if (!token) {
    delete api.defaults.headers.common.Authorization;
    return;
  }

  api.defaults.headers.common.Authorization = `Bearer ${token}`;
}

export default api;
