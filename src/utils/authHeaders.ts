/**
 * Tạo headers xác thực cho các yêu cầu API từ trình duyệt, kết hợp JWT Bearer (nếu có)
 * và thông tin cán bộ đang đăng nhập (luôn gửi kèm credentials: 'include' cho cookie HttpOnly).
 */
export function getClientAuthHeaders(
  includeJson = true,
  account?: { email?: string; maGV?: string; maNhanSu?: string } | null
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';

  let token = '';
  let storedUser: any = null;
  try {
    token = localStorage.getItem('tdu_token') || '';
    const rawUser = localStorage.getItem('tdu_auth_user');
    if (rawUser) storedUser = JSON.parse(rawUser);
  } catch {
    // Bỏ qua lỗi đọc localStorage
  }

  if (token && !token.startsWith('quick-sso-') && !token.startsWith('token-')) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const actorEmail = String(account?.email || storedUser?.email || '').trim();
  const actorMaGV = String(
    account?.maGV || account?.maNhanSu || storedUser?.maNhanSu || storedUser?.maGV || ''
  ).trim();
  if (actorEmail) headers['X-Actor-Email'] = actorEmail;
  if (actorMaGV) headers['X-Actor-MaGV'] = actorMaGV;

  return headers;
}
