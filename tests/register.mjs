// Remplace Netlify Blobs par un stockage en mémoire pour les essais locaux
import { register } from 'node:module';
const hook = `export async function resolve(s, c, next) { return s === '@netlify/blobs' ? { url: '${new URL('./mock-blobs.mjs', import.meta.url)}', shortCircuit: true } : next(s, c); }`;
register('data:text/javascript,' + encodeURIComponent(hook));
