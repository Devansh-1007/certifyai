"""
Finishing touches applied when a design is shown or printed, never stored, so
designs saved earlier are covered too:

- a signatory printed away from its signature line moves under that line
- a design without a {VERIFY_URL} QR gets one in the emptiest corner, because
  every certificate must be checkable by scanning it
"""

import math

SIZES = (1, 0.8, 0.6)  # smaller only when the full size would cover something


def _segments(x1, y1, x2, y2, width=2):
    """A line as small boxes, so a diagonal doesn't block its whole bounding box."""
    steps = 16
    half = width / 2
    points = [(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps) for i in range(steps + 1)]
    return [
        (min(ax, bx) - half, min(ay, by) - half, max(ax, bx) + half, max(ay, by) + half)
        for (ax, ay), (bx, by) in zip(points, points[1:])
    ]


def _occupied(template):
    """Boxes a QR must stay clear of. A rect blocks at its edges, not inside."""
    boxes = []
    for el in template["elements"]:
        kind = el["type"]
        if kind == "text":
            width = len(el["text"]) * el["size"] * 0.6
            if "{" in el["text"]:
                width = el.get("maxWidth") or width * 2
            width = min(width, el.get("maxWidth", width))
            align = el.get("align", "center")
            x = el.get("x", template["canvas"]["width"] / 2)
            left = {"left": x, "right": x - width}.get(align, x - width / 2)
            boxes.append((left, el["y"], left + width, el["y"] + el["size"] * 1.25))
        elif kind == "line":
            boxes += _segments(el["x1"], el["y1"], el["x2"], el["y2"], el.get("width", 2))
        elif kind == "rect":
            x1, y1, x2, y2 = el["x"], el["y"], el["x"] + el["width"], el["y"] + el["height"]
            t = el.get("outlineWidth", 1)
            boxes += [(x1, y1, x2, y1 + t), (x1, y2 - t, x2, y2), (x1, y1, x1 + t, y2), (x2 - t, y1, x2, y2)]
        elif kind == "qr":
            boxes.append((el["x"], el["y"], el["x"] + el["size"], el["y"] + el["size"]))
    return boxes


def _place(template):
    w, h = template["canvas"]["width"], template["canvas"]["height"]
    boxes = _occupied(template)
    full = max(80, min(w, h) // 7)
    best = None
    for scale in SIZES:
        size = max(80, int(full * scale))
        gap = size // 8
        left, right = int(w * 0.075), w - size - int(w * 0.075)
        top, bottom = int(h * 0.0885), h - size - int(h * 0.0885)
        corners = [(left, bottom, 0), (right, bottom, size), (left, top, 3 * size), (right, top, 4 * size)]
        xs = {left, right, *range(gap, w - size - gap + 1, size // 4)}
        ys = {top, bottom, *range(gap, h - size - gap + 1, size // 4)}

        def cost(spot):
            x, y = spot
            covered = sum(
                max(0, min(x + size + gap, x2) - max(x - gap, x1))
                * max(0, min(y + size + gap, y2) - max(y - gap, y1))
                for x1, y1, x2, y2 in boxes
            )
            return covered, min(math.hypot(x - cx, y - cy) + extra for cx, cy, extra in corners), x, y

        covered, _, x, y = min(map(cost, ((x, y) for x in xs for y in ys)))
        if best is None or covered < best[0]:
            best = (covered, x, y, size)
        if not covered:
            break
    return best[1:]


def _signature_line(el, template):
    """The line this centred signatory text sits just below but not under, if any."""
    if el["type"] != "text" or "{SIGNATORY_" not in el["text"] or el.get("align", "center") != "center":
        return None
    x = el.get("x", template["canvas"]["width"] // 2)
    above = [
        line for line in template["elements"]
        if line["type"] == "line" and line["y1"] == line["y2"] and 0 <= el["y"] - line["y1"] <= 3 * el["size"]
    ]
    if any(min(l["x1"], l["x2"]) <= x <= max(l["x1"], l["x2"]) for l in above):
        return None
    return min(above, key=lambda l: abs((l["x1"] + l["x2"]) / 2 - x), default=None)


def with_signature_under_line(template):
    w = template["canvas"]["width"]
    elements = []
    for el in template["elements"]:
        line = _signature_line(el, template)
        if line:
            x = (line["x1"] + line["x2"]) // 2
            room = max(20, 2 * min(x, w - x) - w // 10)
            el = {**el, "x": x, "maxWidth": min(el.get("maxWidth", room), room)}
        elements.append(el)
    return {**template, "elements": elements}


def finish_template(template):
    return with_verify_qr(with_signature_under_line(template))


def with_verify_qr(template):
    """Return the design with a verification QR; one that has it is returned as is."""
    if any(el["type"] == "qr" and "{VERIFY_URL}" in el["data"] for el in template["elements"]):
        return template
    x, y, size = _place(template)
    qr = {"id": "verify-qr", "type": "qr", "data": "{VERIFY_URL}", "x": x, "y": y, "size": size}
    return {**template, "elements": [*template["elements"], qr]}
