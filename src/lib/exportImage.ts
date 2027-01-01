import { downloadBlob } from './exportFiles';
import { paletteAccents } from './theme';

export function imageTheme(source: HTMLElement) {
  const css = getComputedStyle(source);
  const color = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    surface: color('--surface', '#fff'),
    text: color('--text', '#242321'),
    panel: color('--panel', '#f7f7f5'),
    line: color('--line', '#e5e5e1'),
    accent: color('--accent', paletteAccents.clean),
  };
}

export function imageContext() {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) throw new Error('Este navegador no pudo preparar la imagen PNG.');
  return context;
}

export function imageFont(ctx: CanvasRenderingContext2D, size: number, bold = false) {
  ctx.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
}

export function wrapImageText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/u)) {
    const candidate = line ? line + ' ' + word : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (line && ctx.measureText(line + character).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  return [...lines, line];
}

export function imageRect(ctx: CanvasRenderingContext2D, fill: string, x: number, y: number, width: number, height: number) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
}

export function imageText(ctx: CanvasRenderingContext2D, color: string, lines: string[], x: number, y: number, lineHeight: number) {
  ctx.fillStyle = color;
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
}

export async function downloadImage(name: string, ctx: CanvasRenderingContext2D, width: number, height: number, draw: () => void) {
  const scale = Math.min(2, 8192 / Math.max(width, height), Math.sqrt(12_000_000 / (width * height)));
  if (scale < 0.5) throw new Error('La imagen es demasiado grande. Reduce los ramos visibles o descarga los datos en una planilla.');
  ctx.canvas.width = Math.ceil(width * scale);
  ctx.canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  ctx.textBaseline = 'top';
  draw();
  const blob = await new Promise<Blob | null>((resolve) => ctx.canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No se pudo generar el PNG en este navegador.');
  downloadBlob(name + '.png', blob);
}
