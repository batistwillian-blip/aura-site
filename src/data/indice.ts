// Texto de busca de cada curso (usado nos cards e no /busca.json da home).
import { areas } from './areas';
import { getNivel, type Curso } from './cursos';

export const textoExtra = (c: Curso) =>
  [c.categoria, c.grau, areas[c.area].nome, getNivel(c.nivel).menu, getNivel(c.nivel).titulo, c.modalidade].filter(Boolean).join(' ');

export const rotuloNivel = (c: Curso) =>
  c.nivel === 'graduacao' ? (c.grau ?? 'Graduação') : c.nivel === 'pos-graduacao' ? c.categoria : getNivel(c.nivel).menu;
