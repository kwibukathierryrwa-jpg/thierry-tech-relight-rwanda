import type {
  BroadcastNotice,
  ChatMessage,
  CustomerReview,
  InvoiceRecord,
  ProductRecord,
  ProjectPhoto,
  PublicBootstrapData,
  RepairRequest,
  RequestStatus,
  SessionUser,
  TechnicianRecord,
  WorkspaceBootstrapData,
} from '../types.ts';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(url, {...init, headers});
  const data = (await response.json().catch(() => ({}))) as T & {error?: string};
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  getPublicBootstrap: () => apiFetch<PublicBootstrapData>('/api/public/bootstrap'),

  sendPublicContact: (payload: {name: string; phone: string; text: string}) =>
    apiFetch<{message: ChatMessage}>('/api/public/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    name: string;
    district: string;
    sector: string;
    address?: string;
    phone: string;
    email?: string;
    password: string;
    role?: 'Customer' | 'Partner';
    bulbs?: string;
    bulbType?: string;
    partnerNote?: string;
  }) =>
    apiFetch<{token: string; user: SessionUser}>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: {phone: string; password: string}) =>
    apiFetch<{token: string; user: SessionUser}>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminSetup: (payload: {username: string; password: string}) =>
    apiFetch<{token: string; user: SessionUser}>('/api/auth/admin/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminLogin: (payload: {username: string; password: string}) =>
    apiFetch<{token: string; user: SessionUser}>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getWorkspaceBootstrap: () =>
    apiFetch<WorkspaceBootstrapData>('/api/workspace/bootstrap'),

  createRequest: (payload: {
    type: 'Appointment' | 'Repair';
    bulb: string;
    qty: number;
    date?: string;
    phone: string;
    location?: string;
    note?: string;
    photo?: string;
  }) =>
    apiFetch<{request: RepairRequest}>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRequestStatus: (id: number, status: RequestStatus) =>
    apiFetch<{ok: boolean}>(`/api/requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({status}),
    }),

  sendMessage: (payload: {phone?: string; text: string}) =>
    apiFetch<{message: ChatMessage}>('/api/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  markThreadRead: (phone: string) =>
    apiFetch<{ok: boolean}>(`/api/messages/${encodeURIComponent(phone)}/read`, {
      method: 'POST',
    }),

  createBroadcast: (text: string) =>
    apiFetch<{broadcast: BroadcastNotice}>('/api/broadcasts', {
      method: 'POST',
      body: JSON.stringify({text}),
    }),

  createProject: (payload: {title: string; description: string; image: string}) =>
    apiFetch<{project: ProjectPhoto}>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: number) =>
    apiFetch<{ok: boolean}>(`/api/projects/${id}`, {
      method: 'DELETE',
    }),

  createReview: (payload: {text: string; stars: number}) =>
    apiFetch<{review: CustomerReview}>('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAccount: (id: number) =>
    apiFetch<{ok: boolean}>(`/api/accounts/${id}`, {
      method: 'DELETE',
    }),

  createInvoice: (payload: {
    customer: string;
    phone: string;
    description: string;
    amount: number;
  }) =>
    apiFetch<{invoice: InvoiceRecord}>('/api/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createProduct: (payload: {name: string; price: number; stock: number}) =>
    apiFetch<{product: ProductRecord}>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteProduct: (id: string) =>
    apiFetch<{ok: boolean}>(`/api/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createTechnician: (payload: {name: string; phone: string; skill: string}) =>
    apiFetch<{technician: TechnicianRecord}>('/api/technicians', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTechnician: (id: string) =>
    apiFetch<{ok: boolean}>(`/api/technicians/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  updateSettings: (payload: {
    adminProfilePhoto?: string;
    waBusinessNumber?: string;
  }) =>
    apiFetch<{ok: boolean}>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

export function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}
