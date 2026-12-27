const S = {};
export function getStore({ name }) {
  const m = S[name] ??= new Map(), read = k => m.has(k) ? JSON.parse(m.get(k)[0]) : null;
  return {
    get: async k => read(k),
    getWithMetadata: async k => m.has(k) ? { data: read(k), etag: m.get(k)[1] } : null,
    setJSON: async (k, v, o = {}) => {
      if ((o.onlyIfNew && m.has(k)) || (o.onlyIfMatch && m.get(k)?.[1] !== o.onlyIfMatch)) return { modified: false };
      m.set(k, [JSON.stringify(v), String(Math.random())]); return { modified: true };
    },
    delete: async k => m.delete(k),
    list: async () => ({ blobs: [...m.keys()].map(key => ({ key })) })
  };
}
