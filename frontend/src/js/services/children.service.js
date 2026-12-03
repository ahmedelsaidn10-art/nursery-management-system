import { apiRequest } from './api-client.js';
import { listClasses } from './classes.service.js';

export async function listChildren() {
  const result = await apiRequest('/children');
  return result.data?.children ?? [];
}

export async function getChild(id) {
  const result = await apiRequest(`/children/${encodeURIComponent(id)}`);
  return result.data?.child;
}

export async function listChildNotes() {
  const result = await apiRequest('/child-notes');
  return (result.data?.notes ?? []).reduce((grouped, note) => {
    const key = String(note.childId);
    (grouped[key] ??= []).push(note);
    return grouped;
  }, {});
}

export async function addChildNote(childId, { text }) {
  const result = await apiRequest(`/children/${encodeURIComponent(childId)}/notes`, {
    method: 'POST',
    body: { text: String(text ?? '').trim() },
  });
  return result.data?.note;
}

export async function listChildClassrooms() {
  const classes = await listClasses();
  return classes.map(({ id, name, stage }) => ({ id, name, ageRange: stage }));
}

function childPayload(values) {
  return {
    name: values.name.trim(),
    gender: values.gender,
    birthDate: values.birthDate,
    classroomId: Number(values.classroomId),
    guardianName: values.guardianName.trim(),
    joinDate: values.joinDate,
  };
}

export async function createChild(values) {
  const result = await apiRequest('/children', { method: 'POST', body: { ...childPayload(values), note: String(values.note ?? '').trim() } });
  return result.data?.child;
}

export async function updateChild(id, values) {
  const result = await apiRequest(`/children/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { ...childPayload(values), note: String(values.note ?? '').trim() },
  });
  return result.data?.child;
}

export async function deleteChild(id) {
  const result = await apiRequest(`/children/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return result.data?.id;
}
