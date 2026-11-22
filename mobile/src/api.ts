import { fetch, type FetchRequestInit } from 'expo/fetch';

export type DocumentItem = {
  id: number;
  fileName: string;
  description: string | null;
  uploadedAt: string;
  sizeInBytes: number;
  summary: string | null;
};

export type DocumentRow = Pick<DocumentItem, 'id' | 'fileName' | 'description'>;
type SearchHit = Omit<DocumentRow, 'id'> & { documentId: number };
type Pdf = { uri: string; name: string };

export function serverUrl(value: string) {
  const url = new URL(value.trim());
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Gib eine Serveradresse wie http://192.168.1.23:8080 ein.');
  }
  return url.origin;
}

async function request<T>(server: string, path: string, options?: FetchRequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(`${server}/api/documents${path}`, {
      ...options,
      signal: controller.signal,
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.message ?? error?.detail ?? `Serverfehler (${response.status}).`);
    }
    if (response.status === 204) return undefined as T;
    return await response.json() as T;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Der Server hat zu lange gebraucht. Prüfe vor einem erneuten Upload die Dokumentliste.');
    }
    if (error instanceof TypeError) {
      throw new Error('Server nicht erreichbar. Prüfe die Adresse, Docker und das WLAN.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function listDocuments(server: string, query = ''): Promise<DocumentRow[]> {
  if (query) {
    const { data } = await request<{ data: SearchHit[] }>(server, `/search?q=${encodeURIComponent(query)}`);
    return data.map(({ documentId, ...hit }) => ({ ...hit, id: documentId }));
  }
  const { data } = await request<{ data: DocumentItem[] }>(server, '');
  if (!Array.isArray(data)) throw new Error('Die Adresse hat keine DMS-Dokumentliste zurückgegeben.');
  return data;
}

export async function getDocument(server: string, id: string) {
  const { data } = await request<{ data: DocumentItem }>(server, `/${encodeURIComponent(id)}`);
  return data;
}

export function uploadDocument(server: string, pdf: Pdf, description: string) {
  const body = new FormData();
  const filename = pdf.name.toLowerCase().endsWith('.pdf') ? pdf.name : `${pdf.name}.pdf`;
  // React Native's native networking accepts file URIs as multipart parts.
  body.append('file', { uri: pdf.uri, name: filename, type: 'application/pdf' } as unknown as Blob);
  if (description.trim()) body.append('description', description.trim());

  // Expo fetch uses a different multipart encoder that does not accept URI parts.
  return new Promise<DocumentItem>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${server}/api/documents/uploadDocument`);
    xhr.responseType = 'json';
    xhr.timeout = 45_000;
    xhr.onload = () => {
      const result = xhr.response;
      if (xhr.status === 201 && typeof result?.id === 'number') {
        resolve(result);
      } else {
        reject(new Error(result?.message ?? result?.detail ?? `Upload fehlgeschlagen (${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new Error('Upload fehlgeschlagen. Prüfe die Verbindung und wähle das PDF erneut aus.'));
    xhr.ontimeout = () => reject(new Error('Der Upload hat zu lange gebraucht. Prüfe vor einem neuen Versuch die Dokumentliste.'));
    xhr.send(body);
  });
}

export function documentPdfUrl(server: string, id: string) {
  return `${server}/api/documents/${encodeURIComponent(id)}/pdf`;
}

export function deleteDocument(server: string, id: string) {
  return request<void>(server, `/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Ein unerwarteter Fehler ist aufgetreten.';
}

