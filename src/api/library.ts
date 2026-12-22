import apiClient from './client';
import type { PaginatedResponse } from './accounts';
import type {
  Book,
  BookLoan,
  BookLoanPayload,
  BookPayload,
  LibraryPublicCatalogResponse,
  LibraryPublicLink,
  Shelf,
  ShelfPayload,
  SuggestOrderPayload,
  SuggestOrderResponse,
} from '../types';

function bookFormData(payload: BookPayload): FormData {
  const fd = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (key === 'cover' || value === undefined) return;
    fd.append(key, value === null ? '' : String(value));
  });
  if (payload.cover) fd.append('cover', payload.cover);
  return fd;
}

export const libraryApi = {
  shelves: (params?: Record<string, unknown>): Promise<PaginatedResponse<Shelf>> =>
    apiClient.get('/api/library/shelves/', { params: { paginate: 1, ...(params || {}) } }).then((r) => r.data),

  allShelves: (params?: Record<string, unknown>): Promise<Shelf[]> =>
    apiClient.get('/api/library/shelves/', { params }).then((r) => {
      const d = r.data;
      return Array.isArray(d) ? d : (d?.results ?? []);
    }),

  createShelf: (payload: ShelfPayload): Promise<Shelf> =>
    apiClient.post('/api/library/shelves/', payload).then((r) => r.data),

  updateShelf: (id: number, payload: Partial<ShelfPayload>): Promise<Shelf> =>
    apiClient.patch(`/api/library/shelves/${id}/`, payload).then((r) => r.data),

  deleteShelf: (id: number): Promise<void> =>
    apiClient.delete(`/api/library/shelves/${id}/`).then(() => undefined),

  reorderShelf: (id: number, ids: number[]): Promise<void> =>
    apiClient.post(`/api/library/shelves/${id}/reorder/`, { ids }).then(() => undefined),

  books: (params?: Record<string, unknown>): Promise<PaginatedResponse<Book>> =>
    apiClient.get('/api/library/books/', { params: { paginate: 1, ...(params || {}) } }).then((r) => r.data),

  allBooks: (params?: Record<string, unknown>): Promise<Book[]> =>
    apiClient.get('/api/library/books/', { params }).then((r) => {
      const d = r.data;
      return Array.isArray(d) ? d : (d?.results ?? []);
    }),

  book: (id: number): Promise<Book> =>
    apiClient.get(`/api/library/books/${id}/`).then((r) => r.data),

  createBook: (payload: BookPayload): Promise<Book> =>
    apiClient.post('/api/library/books/', bookFormData(payload)).then((r) => r.data),

  updateBook: (id: number, payload: BookPayload): Promise<Book> =>
    apiClient.patch(`/api/library/books/${id}/`, bookFormData(payload)).then((r) => r.data),

  deleteBook: (id: number): Promise<void> =>
    apiClient.delete(`/api/library/books/${id}/`).then(() => undefined),

  suggestOrder: (payload: SuggestOrderPayload): Promise<SuggestOrderResponse> =>
    apiClient.post('/api/library/books/suggest-order/', payload).then((r) => r.data),

  loans: (params?: Record<string, unknown>): Promise<PaginatedResponse<BookLoan>> =>
    apiClient.get('/api/library/loans/', { params: { paginate: 1, ...(params || {}) } }).then((r) => r.data),

  createLoan: (payload: BookLoanPayload): Promise<BookLoan> =>
    apiClient.post('/api/library/loans/', payload).then((r) => r.data),

  updateLoan: (id: number, payload: Partial<BookLoanPayload>): Promise<BookLoan> =>
    apiClient.patch(`/api/library/loans/${id}/`, payload).then((r) => r.data),

  deleteLoan: (id: number): Promise<void> =>
    apiClient.delete(`/api/library/loans/${id}/`).then(() => undefined),

  returnLoan: (id: number): Promise<BookLoan> =>
    apiClient.post(`/api/library/loans/${id}/return/`).then((r) => r.data),

  publicLink: (): Promise<LibraryPublicLink> =>
    apiClient.get('/api/library/public-link/').then((r) => r.data),
};

export const publicLibraryApi = {
  catalog: (
    hash: string,
    params?: { page?: number; page_size?: number; search?: string; availability?: string; ordering?: string }
  ): Promise<LibraryPublicCatalogResponse> =>
    apiClient
      .get(`/api/library/public/catalog/${hash}/`, { params })
      .then((r) => r.data),
};
