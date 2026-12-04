const EXPORT_SCALE = Number(import.meta.env.VITE_EXPORT_SCALE ?? 2)

export class ExportError extends Error {}

function safeName(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `visnex-${cleaned || 'panel'}.png`
}

function download(dataUrl: string, filename: string): void {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function fromCanvas(source: HTMLCanvasElement, background: string): string {
  const output = document.createElement('canvas')
  output.width = source.width
  output.height = source.height

  const context = output.getContext('2d')
  if (!context) throw new ExportError('Could not prepare the image')

  context.fillStyle = background
  context.fillRect(0, 0, output.width, output.height)
  context.drawImage(source, 0, 0)

  return output.toDataURL('image/png')
}

function fromSvg(source: SVGSVGElement, background: string): Promise<string> {
  const rect = source.getBoundingClientRect()
  const width = Math.max(Math.round(rect.width), 1)
  const height = Math.max(Math.round(rect.height), 1)

  const clone = source.cloneNode(true) as SVGSVGElement
  clone.setAttribute('width', String(width))
  clone.setAttribute('height', String(height))
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')

  const markup = new XMLSerializer().serializeToString(clone)
  const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`

  return new Promise((resolve, reject) => {
    const image = new Image()

    image.onload = () => {
      const output = document.createElement('canvas')
      output.width = width * EXPORT_SCALE
      output.height = height * EXPORT_SCALE

      const context = output.getContext('2d')
      if (!context) {
        reject(new ExportError('Could not prepare the image'))
        return
      }

      context.fillStyle = background
      context.fillRect(0, 0, output.width, output.height)
      context.drawImage(image, 0, 0, output.width, output.height)
      resolve(output.toDataURL('image/png'))
    }

    image.onerror = () => reject(new ExportError('Could not rasterise this panel'))
    image.src = encoded
  })
}

export async function exportPanelImage(
  element: HTMLElement,
  title: string,
  background: string,
): Promise<void> {
  const canvas = element.querySelector('canvas')
  if (canvas) {
    download(fromCanvas(canvas as HTMLCanvasElement, background), safeName(title))
    return
  }

  const svg = element.querySelector('svg')
  if (svg) {
    download(await fromSvg(svg as SVGSVGElement, background), safeName(title))
    return
  }

  throw new ExportError('This panel has nothing to save as an image')
}
