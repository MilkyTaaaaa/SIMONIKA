import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';

export const dashboardService = {
  getDashboard: () => request(ENDPOINTS.dashboard),
};
