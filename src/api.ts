export type User = { id: string; email: string; name: string; grade: string; createdAt: string };
export type Topic = { id: string; name: string; description: string; level: string };
export type Subject = { id: string; name: string; subtitle: string; color: string; icon: string; topics: Topic[] };
export type Note = { id: string; title: string; subject: string; content: string; kind: string; updatedAt: string };
export type Message = { role: 'user' | 'assistant'; content: string; createdAt?: string };
export type Question = { question: string; options: string[]; explanation?: string };
export type Quiz = { id: string; subject: string; topic: string; difficulty: string; questions: Question[] };
export type QuizResult = {
  id: string;
  score: number;
  total: number;
  percent: number;
  answers: { correct: boolean; correctAnswer: number; explanation: string }[];
};
export type Progress = {
  subjectStats: { subject: string; minutes: number; completedTopics: number; activities: number }[];
  completed: { subject: string; topic: string }[];
  attempts: { subject: string; topic: string; average: number; tries: number }[];
  totalMinutes: number;
  streak: number;
  weeklyImprovement: number | null;
  dailyGoalMinutes: number;
  todayMinutes: number;
  recommendation: { type: string; subject: string; topic: string; reason: string } | null;
  recentDays: string[];
};

const LAN_HOST = '192.168.31.176';
const API_BASE = import.meta.env.VITE_API_BASE_URL
  || (window.location.hostname === LAN_HOST ? `http://${LAN_HOST}:3001` : '');

export async function api<T>(url: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${url}`, {
      ...options,
      credentials: API_BASE ? 'include' : 'same-origin',
      headers: { 'Content-Type': 'application/json', ...options.headers }
    });
  } catch (reason) {
    if (reason instanceof Error && reason.name === 'AbortError') {
      throw new Error('The request took too long. Please check your connection and try again.');
    }
    if (reason instanceof TypeError) {
      throw new Error('Cannot reach THE PRIMER server. Make sure the backend is running, then try again.');
    }
    throw new Error('A network problem stopped the request. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    // Keep the HTTP status message useful when an upstream returns a non-JSON response.
  }
  if (!response.ok) {
    const apiError = payload && typeof payload === 'object' && 'error' in payload
      ? payload.error
      : undefined;
    const message = typeof apiError === 'string'
      ? apiError
      : response.status >= 500
        ? 'THE PRIMER is having trouble right now. Please try again shortly.'
        : `The request could not be completed (${response.status}).`;
    throw new Error(message);
  }
  return payload as T;
}

export function post<T>(url: string, body?: unknown) {
  return api<T>(url, { method: 'POST', body: JSON.stringify(body ?? {}) });
}
