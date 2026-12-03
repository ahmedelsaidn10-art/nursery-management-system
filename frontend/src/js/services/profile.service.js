import { apiRequest } from './api-client.js';

export async function getMyProfile() {
  const result = await apiRequest('/profile/me');
  const user = result.user ?? result.data?.user;
  if (!user) throw new Error('استجابة الملف الشخصي غير مكتملة.');
  return user;
}

export async function updateMyProfile({ name, email, currentPassword, newPassword }) {
  const result = await apiRequest('/profile/me', {
    method: 'PATCH',
    body: {
      name,
      email,
      current_password: currentPassword,
      new_password: newPassword || '',
    },
  });
  const user = result.user ?? result.data?.user;
  if (!user) throw new Error('استجابة تحديث الملف الشخصي غير مكتملة.');
  return user;
}

export async function deleteMyAdminAccount({ currentPassword }) {
  return apiRequest('/profile/me', {
    method: 'DELETE',
    body: { current_password: currentPassword },
  });
}
