import { renderMermaidSVG } from 'beautiful-mermaid'

export default ({ marp }) => marp.use(md => {
  const fence = md.renderer.rules.fence
  md.renderer.rules.fence = (tokens, index, ...args) => {
    const { info, content } = tokens[index]
    if (info.trim() !== 'mermaid') return fence(tokens, index, ...args)

    const caption = content.match(/^\s*%% (.+)$/m)?.[1] ?? 'Mermaid diagram'
    const svg = renderMermaidSVG(content, { font: 'Arial', padding: 12, layerSpacing: 20 })
    const data = Buffer.from(svg).toString('base64')
    return `<img alt="${md.utils.escapeHtml(caption)}" src="data:image/svg+xml;base64,${data}" style="width:100%;height:410px;object-fit:contain" />\n`
  }
})
