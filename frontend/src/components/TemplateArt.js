/**
 * Draws a template in the browser with the rules of the server's renderer
 * (backend/templateEngine/renderer.py), so forms can preview without a request.
 */
const FONTS = {
  "lora-bold": { family: "Lora, Georgia, serif", weight: 700, ascent: 1.007 },
  arial: { family: "Arial, Helvetica, sans-serif", weight: 400, ascent: 0.906 },
};

const QR_SIZE = 37;
const QR_PATH =
  "M4 4h7v1H4zM14 4h1v1H14zM16 4h2v1H16zM20 4h1v1H20zM23 4h1v1H23zM26 4h7v1H26zM4 5h1v1H4zM10 5h1v1H10zM12 5h1v1H12zM18 5h3v1H18zM22 5h2v1H22zM26 5h1v1H26zM32 5h1v1H32zM4 6h1v1H4zM6 6h3v1H6zM10 6h1v1H10zM13 6h1v1H13zM15 6h4v1H15zM20 6h1v1H20zM22 6h2v1H22zM26 6h1v1H26zM28 6h3v1H28zM32 6h1v1H32zM4 7h1v1H4zM6 7h3v1H6zM10 7h1v1H10zM14 7h1v1H14zM17 7h3v1H17zM22 7h1v1H22zM26 7h1v1H26zM28 7h3v1H28zM32 7h1v1H32zM4 8h1v1H4zM6 8h3v1H6zM10 8h1v1H10zM12 8h1v1H12zM14 8h1v1H14zM16 8h1v1H16zM18 8h1v1H18zM22 8h3v1H22zM26 8h1v1H26zM28 8h3v1H28zM32 8h1v1H32zM4 9h1v1H4zM10 9h1v1H10zM13 9h2v1H13zM16 9h2v1H16zM21 9h3v1H21zM26 9h1v1H26zM32 9h1v1H32zM4 10h7v1H4zM12 10h1v1H12zM14 10h1v1H14zM16 10h1v1H16zM18 10h1v1H18zM20 10h1v1H20zM22 10h1v1H22zM24 10h1v1H24zM26 10h7v1H26zM14 11h1v1H14zM17 11h2v1H17zM20 11h4v1H20zM4 12h1v1H4zM6 12h1v1H6zM8 12h1v1H8zM10 12h1v1H10zM16 12h1v1H16zM18 12h2v1H18zM21 12h1v1H21zM28 12h1v1H28zM31 12h1v1H31zM4 13h1v1H4zM7 13h1v1H7zM11 13h2v1H11zM14 13h2v1H14zM18 13h2v1H18zM21 13h2v1H21zM24 13h3v1H24zM29 13h1v1H29zM32 13h1v1H32zM4 14h8v1H4zM17 14h1v1H17zM21 14h2v1H21zM24 14h1v1H24zM28 14h1v1H28zM30 14h3v1H30zM4 15h1v1H4zM8 15h1v1H8zM12 15h1v1H12zM19 15h1v1H19zM21 15h1v1H21zM23 15h1v1H23zM31 15h1v1H31zM7 16h1v1H7zM9 16h2v1H9zM12 16h5v1H12zM20 16h2v1H20zM25 16h3v1H25zM29 16h1v1H29zM31 16h2v1H31zM7 17h3v1H7zM12 17h4v1H12zM17 17h1v1H17zM19 17h3v1H19zM24 17h3v1H24zM29 17h1v1H29zM32 17h1v1H32zM5 18h2v1H5zM8 18h1v1H8zM10 18h3v1H10zM16 18h1v1H16zM18 18h5v1H18zM25 18h2v1H25zM29 18h1v1H29zM31 18h2v1H31zM4 19h2v1H4zM7 19h1v1H7zM11 19h1v1H11zM15 19h4v1H15zM20 19h4v1H20zM25 19h3v1H25zM29 19h1v1H29zM31 19h1v1H31zM5 20h1v1H5zM9 20h5v1H9zM15 20h1v1H15zM18 20h4v1H18zM24 20h4v1H24zM29 20h1v1H29zM31 20h2v1H31zM5 21h2v1H5zM11 21h2v1H11zM15 21h1v1H15zM18 21h2v1H18zM21 21h1v1H21zM24 21h1v1H24zM26 21h1v1H26zM29 21h2v1H29zM32 21h1v1H32zM4 22h1v1H4zM6 22h1v1H6zM9 22h2v1H9zM15 22h3v1H15zM20 22h1v1H20zM27 22h2v1H27zM31 22h2v1H31zM5 23h1v1H5zM7 23h1v1H7zM12 23h3v1H12zM16 23h1v1H16zM19 23h1v1H19zM21 23h4v1H21zM29 23h1v1H29zM31 23h1v1H31zM4 24h1v1H4zM8 24h1v1H8zM10 24h1v1H10zM12 24h5v1H12zM21 24h1v1H21zM23 24h6v1H23zM12 25h2v1H12zM15 25h3v1H15zM20 25h1v1H20zM23 25h2v1H23zM28 25h1v1H28zM30 25h3v1H30zM4 26h7v1H4zM14 26h3v1H14zM18 26h1v1H18zM20 26h1v1H20zM23 26h2v1H23zM26 26h1v1H26zM28 26h2v1H28zM31 26h2v1H31zM4 27h1v1H4zM10 27h1v1H10zM16 27h4v1H16zM21 27h1v1H21zM23 27h2v1H23zM28 27h2v1H28zM31 27h1v1H31zM4 28h1v1H4zM6 28h3v1H6zM10 28h1v1H10zM12 28h1v1H12zM14 28h3v1H14zM18 28h1v1H18zM21 28h2v1H21zM24 28h5v1H24zM32 28h1v1H32zM4 29h1v1H4zM6 29h3v1H6zM10 29h1v1H10zM13 29h1v1H13zM18 29h1v1H18zM20 29h1v1H20zM27 29h2v1H27zM30 29h3v1H30zM4 30h1v1H4zM6 30h3v1H6zM10 30h1v1H10zM12 30h3v1H12zM16 30h3v1H16zM21 30h1v1H21zM27 30h3v1H27zM32 30h1v1H32zM4 31h1v1H4zM10 31h1v1H10zM14 31h1v1H14zM17 31h3v1H17zM21 31h1v1H21zM23 31h3v1H23zM28 31h1v1H28zM31 31h1v1H31zM4 32h7v1H4zM12 32h2v1H12zM17 32h1v1H17zM20 32h2v1H20zM23 32h4v1H23zM28 32h1v1H28zM31 32h2v1H31z";

const color = (c, fallback = "#000") => (c ? `rgb(${c.slice(0, 3).join(",")})` : fallback);

const fill = (text, data) =>
  text.replace(/\{([A-Z0-9_]+)\}/g, (_, key) => data[key] || `[${key.replace(/_/g, " ").toLowerCase()}]`);

let measure;
const fitSize = (text, font, size, maxWidth) => {
  if (!maxWidth) return size;
  measure = measure || document.createElement("canvas").getContext("2d");
  if (!measure) return size;
  measure.font = `${font.weight} 100px ${font.family}`;
  const width = (measure.measureText(text).width / 100) * size;
  return width > maxWidth ? Math.max(10, (size * maxWidth) / width) : size;
};

const Text = ({ el, data, canvasWidth }) => {
  const font = FONTS[el.font] || FONTS.arial;
  const text = fill(el.text, data);
  const size = fitSize(text, font, el.size, el.maxWidth);
  const align = el.align || "center";
  return (
    <text
      x={align === "center" ? el.x ?? canvasWidth / 2 : el.x}
      y={el.y + size * font.ascent}
      textAnchor={{ center: "middle", right: "end" }[align]}
      fontFamily={font.family}
      fontWeight={font.weight}
      fontSize={size}
      fill={color(el.color)}
    >
      {text}
    </text>
  );
};

const TemplateArt = ({ template, data = {}, label, className = "" }) => {
  const { width, height, backgroundColor } = template.canvas;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`block h-auto w-full ${className}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <rect width={width} height={height} fill={color(backgroundColor, "#fff")} />
      {template.elements.map((el, i) => {
        if (el.type === "text") return <Text key={i} el={el} data={data} canvasWidth={width} />;
        if (el.type === "line")
          return (
            <line key={i} x1={el.x1} y1={el.y1} x2={el.x2} y2={el.y2} stroke={color(el.color)} strokeWidth={el.width || 2} />
          );
        if (el.type === "rect") {
          const inset = el.outline ? (el.outlineWidth || 1) / 2 : 0;
          return (
            <rect
              key={i}
              x={el.x + inset}
              y={el.y + inset}
              width={Math.max(0, el.width - inset * 2)}
              height={Math.max(0, el.height - inset * 2)}
              fill={color(el.fill, "none")}
              stroke={color(el.outline, "none")}
              strokeWidth={el.outline ? el.outlineWidth || 1 : 0}
            />
          );
        }
        if (el.type === "qr")
          return (
            <svg key={i} x={el.x} y={el.y} width={el.size} height={el.size} viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`}>
              <rect width={QR_SIZE} height={QR_SIZE} fill="#fff" />
              <path d={QR_PATH} fill="#000" shapeRendering="crispEdges" />
            </svg>
          );
        return null;
      })}
    </svg>
  );
};

export default TemplateArt;
