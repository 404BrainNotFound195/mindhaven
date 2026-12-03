/** Save files: native dialog in the desktop app, download fallback in a plain browser. */
function download(href, name) { const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
export async function saveImage(dataUrl, name = 'mindhaven.png') {
  if (window.mindhaven?.files) return window.mindhaven.files.saveImage(dataUrl, name);
  download(dataUrl, name); return name;
}
export async function saveText(text, name = 'mindhaven.txt') {
  if (window.mindhaven?.files) return window.mindhaven.files.saveText(text, name);
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); download(url, name); setTimeout(() => URL.revokeObjectURL(url), 1000); return name;
}
