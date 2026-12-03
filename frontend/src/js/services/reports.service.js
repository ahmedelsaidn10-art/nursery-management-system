import { apiRequest } from './api-client.js';

// Report metrics and aggregations are computed by the backend.
export async function getReportData(startDate, endDate) {
  const params = new URLSearchParams({ startDate, endDate });
  const result = await apiRequest(`/reports?${params}`);
  return result.data;
}
