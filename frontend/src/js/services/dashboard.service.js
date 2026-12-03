import { apiRequest } from './api-client.js';

export async function getDashboardData() {
  const result = await apiRequest('/dashboard');
  return result.data;
}
