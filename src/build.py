"""Arma index.html juntando shell.html + style.css + core.js + ui.js.
Uso (desde cualquier carpeta):  python src/build.py   (en Windows: py src\\build.py)"""
from pathlib import Path

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent


def read(name):
    return (SRC / name).read_text(encoding='utf-8')


html = read('shell.html')
for mark, name in (('/*@STYLE*/', 'style.css'), ('/*@CORE*/', 'core.js'), ('/*@UI*/', 'ui.js')):
    if html.count(mark) != 1:
        raise SystemExit(f'Falta la marca {mark} en shell.html')
    html = html.replace(mark, read(name))

(ROOT / 'index.html').write_text(html, encoding='utf-8', newline='\n')
print(f'index.html armado ({len(html.encode("utf-8")) // 1024} KB)')
