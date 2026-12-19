from pathlib import Path
import sys
p = Path(__file__).resolve().parent
html = (p/'editor.html').read_text(encoding="utf-8")
css = (p/'editor.css').read_text(encoding="utf-8")
js = "\n".join((p/name).read_text(encoding="utf-8") for name in ['mesh.js','symmetry.js','viewport.js','editor.js','files.js','catalog.js'])
assert '<' + '/script' not in js.lower(), "inline script end marker"
data = Path(sys.argv[2]).read_text(encoding='utf-8') if len(sys.argv)>2 else 'null'
data = data.replace('<','\\u003c')
html = html.replace('/* CSS */', css).replace('/* JS */', js).replace('/* BASEPACK */',data)
output = Path(sys.argv[1]) if len(sys.argv) > 1 else p/'freepolyforai.html'
output.write_text(html, encoding="utf-8")
