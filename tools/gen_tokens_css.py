#!/usr/bin/env python3
"""Gera tokens.css (variáveis CSS) a partir de replica/design/tokens.json.

    python3 app/tools/gen_tokens_css.py replica/design/tokens.json replica/design/tokens.css app/src/styles/tokens.css  (rodar da pasta acima de app/)
"""
import json
import sys


def main(src, *outs):
    t = json.load(open(src, encoding="utf-8"))
    lines = ["/* Gerado por tools/gen_tokens_css.py a partir de tokens.json. Não editar à mão. */", ":root {"]
    lines.append("  color-scheme: dark;")
    for k, v in t["color"].items():
        lines.append(f"  --c-{k}: {v};")
    for k, v in t["font"].items():
        lines.append(f"  --font-{k}: {v};")
    for k, v in t["type"].items():
        lines.append(f"  --t-{k}-size: {v['size']}px;")
        lines.append(f"  --t-{k}-line: {v['line']}px;")
        lines.append(f"  --t-{k}-weight: {v['weight']};")
    for i, v in enumerate(t["space"]):
        lines.append(f"  --s-{i}: {v}px;")
    for k, v in t["radius"].items():
        lines.append(f"  --r-{k}: {v}px;")
    for k, v in t["shadow"].items():
        lines.append(f"  --sh-{k}: {v};")
    for k, v in t["motion"].items():
        lines.append(f"  --m-{k}: {v};")
    for k, v in t["layout"].items():
        if isinstance(v, (int, float)):
            lines.append(f"  --l-{k}: {v}px;")
    lines.append("}")
    lines.append("")
    lines.append("@media (prefers-reduced-motion: reduce) {")
    lines.append("  :root { --m-fast: 0ms; --m-base: 0ms; --m-slow: 0ms; }")
    lines.append("}")
    css = "\n".join(lines) + "\n"
    import shutil
    for o in outs:
        with open(o, "w", encoding="utf-8") as f:
            f.write(css)
    for o in outs:
        if o.endswith("app/src/styles/tokens.css"):
            shutil.copy(src, o.replace("tokens.css", "tokens.json"))
    print(f"{len(t['color'])} cores, {len(t['type'])} estilos de texto -> {', '.join(outs)}")


if __name__ == "__main__":
    main(*sys.argv[1:])
