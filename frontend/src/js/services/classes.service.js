import { apiRequest } from './api-client.js';

export async function listClasses() {
  const result = await apiRequest('/classes');
  return result.data?.classes ?? [];
}

function classPayload(values) {
  return {
    name: values.name.trim(),
    stage: values.stage.trim(),
    teacherId: Number(values.teacherId),
    capacity: Number(values.capacity),
    description: values.description?.trim() ?? '',
  };
}

export async function createClass(values) {
  const result = await apiRequest('/classes', { method: 'POST', body: classPayload(values) });
  return result.data?.class;
}

export async function updateClass(id, values) {
  const result = await apiRequest(`/classes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: classPayload(values),
  });
  return result.data?.class;
}

export async function deleteClass(id) {
  const result = await apiRequest(`/classes/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return result.data?.id;
}
