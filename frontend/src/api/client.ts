// The only place that talks to the server.
import { currentVoice } from '../shared/voice';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface Me { email: string; role: 'USER' | 'ADMIN'; emailVerified: boolean; consentPending: boolean }
export interface Topic { id: number; name: string; questions: number }
export interface Subject { id: number; name: string; topics: Topic[] }
export type Mode = 'PRACTICE' | 'VIVA' | 'CRAM' | 'REVISION';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type Rating = 'KNEW' | 'PARTLY' | 'DIDNT';
export interface NewSession { mode: Mode; subjectId?: number; topicId?: number; difficulty?: Difficulty; size?: number; level?: number; minutes?: number; pile?: boolean }
export interface Item { itemId: number; questionId: number; topic: string; difficulty: Difficulty; question: string; followUp: boolean; saved: boolean; code: string | null }
export interface Point { id: number; text: string; covered: boolean | null }
export interface Feedback {
  attemptId: number; yourAnswer: string; modelAnswer: string; keyPoints: Point[];
  reply: string | null; tip: string | null; aiMarked: boolean; score: number | null; rating: Rating | null;
}
export interface Next {
  sessionId: number; mode: Mode; title: string; done: boolean; answered: number; total: number;
  /** Only in a timed viva. */
  level: number | null; minutes: number | null; secondsLeft: number | null;
  item: Item | null; feedback: Feedback | null;
}
export interface SummaryRow { questionId: number; question: string; followUp: boolean; fromAi: boolean; saved: boolean; rating: Rating; missed: string[]; points: number; yourAnswer: string; modelAnswer: string; code: string | null }
export interface VoiceOption { id: string; name: string; gender: 'male' | 'female'; accent: string; limited: boolean }
export interface Summary { mode: Mode; title: string; knew: number; partly: number; didnt: number; startLevel: number | null; level: number | null; rows: SummaryRow[] }
export interface Overview {
  continueSession: { sessionId: number; title: string; mode: Mode } | null;
  revisionDue: number;
  pile: number;
  weakTopics: { topicId: number; subject: string; topic: string; questions: number; percent: number }[];
}
export interface History {
  items: { attemptId: number; questionId: number; topic: string; question: string; rating: Rating | null; at: string; saved: boolean }[];
  page: number; pages: number;
}
export interface PileItem { questionId: number; question: string; topic: string; subject: string; saved: boolean; missed: boolean; due: boolean }
export type ReportReason = 'WRONG_QUESTION' | 'WRONG_ANSWER' | 'UNFAIR_MARKING' | 'OTHER';
export interface AdminQuestion { id: number; externalId: string; subject: string; topic: string; question: string; status: string; hidden: boolean }
export interface AdminReport { id: number; questionId: number; externalId: string; question: string; reason: ReportReason; details: string | null; createdAt: string; hidden: boolean }
export interface Paged<T> { items: T[]; page: number; pages: number }

function csrfToken(): string | undefined {
  return document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length);
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {};
  if (method !== 'GET') {
    if (!csrfToken()) await fetch('/api/v1/auth/csrf');
    headers['X-XSRF-TOKEN'] = csrfToken() ?? '';
  }
  // For a file upload the browser sets the content type itself.
  const form = body instanceof FormData;
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  return fetch(`/api/v1${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  });
}

let refreshing: Promise<boolean> | null = null;

// One refresh at a time, also across tabs: a refresh token only works once.
function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const run = async () => {
      // Another tab may already have refreshed while we waited.
      if ((await send('GET', '/me')).ok) return true;
      return (await send('POST', '/auth/refresh')).ok;
    };
    return navigator.locks ? navigator.locks.request('grindly-refresh', run) : run();
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function sendSignedIn(method: string, path: string, body?: unknown): Promise<Response> {
  try {
    const response = await send(method, path, body);
    if (response.status === 401 && !path.startsWith('/auth/') && (await refresh())) {
      return await send(method, path, body);
    }
    return response;
  } catch {
    throw new ApiError(0, 'You seem to be offline. Check your connection and try again.');
  }
}

async function requestAudio(path: string): Promise<Blob> {
  const response = await sendSignedIn('GET', path);
  if (!response.ok) throw new ApiError(response.status, 'The voice is not available right now.');
  return response.blob();
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await sendSignedIn(method, path, body);
  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (!response.ok) {
    const detail = (data as { detail?: string } | undefined)?.detail;
    throw new ApiError(response.status, detail ?? 'Something went wrong. Please try again.');
  }
  return data as T;
}

export const api = {
  register: (b: { email: string; password: string; birthDate: string; guardianEmail?: string }) =>
    request<{ message: string }>('POST', '/auth/register', b),
  login: (email: string, password: string) => request<void>('POST', '/auth/login', { email, password }),
  logout: () => request<void>('POST', '/auth/logout'),
  verifyEmail: (token: string) => request<void>('POST', '/auth/verify-email', { token }),
  resendVerification: (email: string) => request<void>('POST', '/auth/resend-verification', { email }),
  forgotPassword: (email: string) => request<void>('POST', '/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) => request<void>('POST', '/auth/reset-password', { token, password }),
  approveConsent: (token: string) => request<void>('POST', '/auth/consent/approve', { token }),
  refuseConsent: (token: string) => request<void>('POST', '/auth/consent/refuse', { token }),
  me: () => request<Me>('GET', '/me'),
  exportData: () => request<Record<string, unknown>>('GET', '/me/export'),
  deleteAccount: (password: string) => request<void>('DELETE', '/me', { password }),
  transcribe: (audio: Blob) => {
    const form = new FormData();
    form.append('audio', audio, 'answer');
    return request<{ text: string }>('POST', '/speech', form);
  },
  /** The question asked now, read by the natural voice. */
  questionVoice: (sessionId: number, itemId: number) => requestAudio(`/sessions/${sessionId}/items/${itemId}/voice?voice=${currentVoice()}`),
  replyVoice: (attemptId: number) => requestAudio(`/attempts/${attemptId}/voice?voice=${currentVoice()}`),
  voices: () => request<VoiceOption[]>('GET', '/voices'),
  subjects: () => request<Subject[]>('GET', '/subjects'),
  createSession: (b: NewSession) => request<{ id: number }>('POST', '/sessions', b),
  next: (sessionId: number) => request<Next>('GET', `/sessions/${sessionId}/next`),
  /** Joins the call. In a timed viva this starts the clock. */
  join: (sessionId: number) => request<Next>('POST', `/sessions/${sessionId}/join`),
  answer: (sessionId: number, itemId: number, answer: string) =>
    request<Feedback>('POST', `/sessions/${sessionId}/attempts`, { itemId, answer }),
  rate: (attemptId: number, rating: Rating, coveredPointIds?: number[]) =>
    request<void>('PATCH', `/attempts/${attemptId}/self-rating`, { rating, coveredPointIds }),
  summary: (sessionId: number) => request<Summary>('GET', `/sessions/${sessionId}/summary`),
  progress: () => request<Overview>('GET', '/progress'),
  history: (page: number) => request<History>('GET', `/progress/history?page=${page}`),
  pile: () => request<{ items: PileItem[] }>('GET', '/revision'),
  save: (questionId: number) => request<void>('PUT', `/revision/${questionId}/saved`),
  unsave: (questionId: number) => request<void>('DELETE', `/revision/${questionId}/saved`),
  removeFromPile: (questionId: number) => request<void>('DELETE', `/revision/${questionId}`),
  report: (questionId: number, reason: ReportReason, details: string) =>
    request<void>('POST', '/reports', { questionId, reason, details }),
  adminQuestions: (page: number) => request<Paged<AdminQuestion>>('GET', `/admin/questions?page=${page}`),
  adminReports: (page: number) => request<Paged<AdminReport>>('GET', `/admin/reports?page=${page}`),
  adminHide: (id: number, hidden: boolean) => request<void>('PATCH', `/admin/questions/${id}`, { hidden }),
  adminResolve: (id: number) => request<void>('POST', `/admin/reports/${id}/resolve`),
  adminImport: () => request<{ questions: number }>('POST', '/admin/import'),
};
