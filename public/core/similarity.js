export const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/peliculas?|cinemas?|cartelera/g, 'cine').replace(/viajar|pasear|visitar/g, 'viaje').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !['para', 'con', 'una', 'los', 'las', 'del', 'ver', 'juntos'].includes(w));
let model;
const vectors = new Map();
export async function vector(s) {
  if (!model)
    model = import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js').then(async (m) => {
      m.env.allowLocalModels = false;
      return m.pipeline('feature-extraction', 'Xenova/paraphrase-multilingual-MiniLM-L12-v2', { dtype: 'q8', device: 'wasm' });
    });
  if (!vectors.has(s)) {
    const v = await (await model)(s, { pooling: 'mean', normalize: true });
    if (vectors.size >= 128)
      vectors.delete(vectors.keys().next().value);
    vectors.set(s, v.data);
  }
  return vectors.get(s);
}
