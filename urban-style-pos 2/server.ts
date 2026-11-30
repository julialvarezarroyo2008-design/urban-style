import express, { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";

const BASE_DIR = process.cwd();
const PORT = 3000;

// Parallel lists preserving exact Urban Style business logic
const productos: string[] = [
  "Playera basica",
  "Pantalon de mezclilla",
  "Sudadera",
  "Vestido casual",
];
const precios: number[] = [180, 450, 380, 520];
const costos: number[] = [90, 250, 210, 300];
const tallas: string[] = ["M", "28", "L", "M"];
const colores: string[] = ["Negro", "Azul", "Gris", "Rojo"];
const stock: number[] = [10, 5, 8, 4];

let ventas = 0;
let ingresos = 0;
let ganancias = 0;
let prendas_vendidas = 0;

const archivos: string[] = [
  "Catalogo.txt",
  "Inventario.txt",
  "Ventas.txt",
  "Reporte.txt",
];

type FechaTupla = [number, number, number];

function parsearFecha(fechaStr: unknown): FechaTupla | null {
  if (typeof fechaStr !== "string") return null;
  const partes = fechaStr.trim().split("/");
  if (partes.length !== 3) return null;
  if (!/^\d+$/.test(partes[0]) || !/^\d+$/.test(partes[1]) || !/^\d+$/.test(partes[2])) {
    return null;
  }
  const dia = Number(partes[0]);
  const mes = Number(partes[1]);
  const anio = Number(partes[2]);
  if (dia < 1 || dia > 31 || mes < 1 || mes > 12 || anio <= 0) {
    return null;
  }
  const d = new Date(anio, mes - 1, dia);
  if (d.getFullYear() !== anio || d.getMonth() !== mes - 1 || d.getDate() !== dia) {
    return null;
  }
  return [dia, mes, anio];
}

function fechaActualTupla(): FechaTupla {
  const hoy = new Date();
  return [hoy.getDate(), hoy.getMonth() + 1, hoy.getFullYear()];
}

function formatoTuplaPython(tupla: FechaTupla): string {
  return `(${tupla[0]}, ${tupla[1]}, ${tupla[2]})`;
}

function normalizarNombreArchivo(nombre: unknown): { limpio: string; ruta: string } | null {
  if (typeof nombre !== "string") return null;
  let limpio = nombre.trim();
  if (!limpio) return null;
  if (limpio.includes("/") || limpio.includes("\\") || limpio.includes("..")) {
    return null;
  }
  if (!limpio.toLowerCase().endsWith(".txt")) {
    limpio = `${limpio}.txt`;
  }
  if (!/^[A-Za-z0-9 _.-]+\.txt$/.test(limpio)) {
    return null;
  }
  const baseReal = path.resolve(BASE_DIR);
  const ruta = path.resolve(baseReal, limpio);
  if (!ruta.startsWith(baseReal + path.sep)) {
    return null;
  }
  return { limpio, ruta };
}

function guardarInventario(): void {
  const ruta = path.join(BASE_DIR, "Inventario.txt");
  let contenido = "";
  for (let i = 0; i < productos.length; i++) {
    contenido += `${productos[i]} - Talla: ${tallas[i]} - Color: ${colores[i]} - Precio: $${precios[i]} - Stock: ${stock[i]}\n`;
  }
  fs.writeFileSync(ruta, contenido, "utf-8");
}

function guardarReporte(fechaTupla: FechaTupla): void {
  const ruta = path.join(BASE_DIR, "Reporte.txt");
  const contenido =
    `REPORTE DE URBAN STYLE\n` +
    `Fecha: ${formatoTuplaPython(fechaTupla)}\n` +
    `Ventas realizadas: ${ventas}\n` +
    `Prendas vendidas: ${prendas_vendidas}\n` +
    `Ingresos: $${ingresos}\n` +
    `Ganancias: $${ganancias}\n`;
  fs.writeFileSync(ruta, contenido, "utf-8");
}

function crearArchivosIniciales(): void {
  for (const archivo of archivos) {
    const ruta = path.join(BASE_DIR, archivo);
    try {
      fs.writeFileSync(ruta, "Archivo de Urban Style\n", "utf-8");
    } catch {
      // ignore startup error
    }
  }
  guardarInventario();
}

function serializarProducto(posicion: number) {
  const cantidad = stock[posicion];
  return {
    id: posicion + 1,
    nombre: productos[posicion],
    talla: tallas[posicion],
    color: colores[posicion],
    precio: precios[posicion],
    costo: costos[posicion],
    stock: cantidad,
    estado: cantidad <= 3 ? "Pocas existencias" : "Disponible",
  };
}

function roundTwo(val: number): number {
  return Math.round(val * 100) / 100;
}

async function startServer() {
  crearArchivosIniciales();

  const app = express();
  app.use(express.json());

  app.post("/api/sesion", (req: Request, res: Response) => {
    const usuario = String(req.body?.usuario ?? "").trim();
    const fechaStr = String(req.body?.fecha ?? "").trim();

    if (!usuario) {
      return res.status(400).json({ ok: false, error: "Ingresa tu nombre o apodo." });
    }

    const fechaTupla = parsearFecha(fechaStr);
    if (!fechaTupla) {
      return res.status(400).json({
        ok: false,
        error: "La fecha no es válida. Usa el formato DD/MM/AAAA.",
      });
    }

    const [dia, mes, anio] = fechaTupla;
    const fechaFormateada = `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${String(anio).padStart(4, "0")}`;

    return res.json({
      ok: true,
      usuario,
      fecha: fechaFormateada,
      fecha_tupla: fechaTupla,
      mensaje: `Bienvenida ${usuario} al sistema de Urban Style`,
    });
  });

  app.get("/api/productos", (_req: Request, res: Response) => {
    const lista = productos.map((_, i) => serializarProducto(i));
    return res.json({ ok: true, productos: lista });
  });

  app.post("/api/productos", (req: Request, res: Response) => {
    const nombre = String(req.body?.nombre ?? "").trim();
    const talla = String(req.body?.talla ?? "").trim();
    const color = String(req.body?.color ?? "").trim();
    const rawPrecio = req.body?.precio;
    const rawCosto = req.body?.costo;
    const rawCantidad = req.body?.cantidad;

    if (!nombre || !talla || !color) {
      return res.status(400).json({
        ok: false,
        error: "Nombre, talla y color son obligatorios.",
      });
    }

    const precio = Number(rawPrecio);
    const costo = Number(rawCosto);
    const cantidad = Number(rawCantidad);

    if (
      rawPrecio === "" ||
      rawCosto === "" ||
      rawCantidad === "" ||
      Number.isNaN(precio) ||
      Number.isNaN(costo) ||
      Number.isNaN(cantidad) ||
      !Number.isFinite(precio) ||
      !Number.isFinite(costo) ||
      !Number.isInteger(cantidad)
    ) {
      return res.status(400).json({
        ok: false,
        error: "Precio, costo y existencias deben ser valores numéricos válidos.",
      });
    }

    if (precio <= 0 || costo < 0 || cantidad < 0) {
      return res.status(400).json({
        ok: false,
        error: "Los datos numéricos son incorrectos (precio > 0, costo >= 0, existencias >= 0).",
      });
    }

    productos.push(nombre);
    tallas.push(talla);
    colores.push(color);
    precios.push(roundTwo(precio));
    costos.push(roundTwo(costo));
    stock.push(cantidad);

    guardarInventario();

    return res.status(201).json({
      ok: true,
      mensaje: "Producto agregado correctamente.",
      producto: serializarProducto(productos.length - 1),
    });
  });

  app.post("/api/productos/:id/entrada", (req: Request, res: Response) => {
    const idProducto = Number(req.params.id);
    if (!Number.isInteger(idProducto) || idProducto < 1 || idProducto > productos.length) {
      return res.status(404).json({ ok: false, error: "ID de producto incorrecto." });
    }

    const rawCantidad = req.body?.cantidad;
    const cantidad = Number(rawCantidad);
    if (
      rawCantidad === "" ||
      typeof rawCantidad === "boolean" ||
      Number.isNaN(cantidad) ||
      !Number.isInteger(cantidad)
    ) {
      return res.status(400).json({
        ok: false,
        error: "Debes ingresar una cantidad numérica entera válida.",
      });
    }

    if (cantidad <= 0) {
      return res.status(400).json({
        ok: false,
        error: "La cantidad recibida debe ser mayor a 0.",
      });
    }

    const posicion = idProducto - 1;
    stock[posicion] += cantidad;
    guardarInventario();

    return res.json({
      ok: true,
      mensaje: `Mercancía registrada. Nuevo stock: ${stock[posicion]}.`,
      producto: serializarProducto(posicion),
    });
  });

  app.post("/api/ventas", (req: Request, res: Response) => {
    const rawId = req.body?.id_producto;
    const rawCantidad = req.body?.cantidad;
    const fechaStr = req.body?.fecha;

    const idProducto = Number(rawId);
    const cantidad = Number(rawCantidad);

    if (
      typeof rawId === "boolean" ||
      typeof rawCantidad === "boolean" ||
      !Number.isInteger(idProducto) ||
      !Number.isInteger(cantidad)
    ) {
      return res.status(400).json({
        ok: false,
        error: "Debes ingresar un ID de producto y cantidad numéricos válidos.",
      });
    }

    if (idProducto < 1 || idProducto > productos.length) {
      return res.status(404).json({ ok: false, error: "ID incorrecto." });
    }

    const posicion = idProducto - 1;

    if (cantidad <= 0 || cantidad > stock[posicion]) {
      return res.status(400).json({ ok: false, error: "Cantidad no disponible en stock." });
    }

    const fechaTupla = fechaStr ? parsearFecha(fechaStr) : fechaActualTupla();
    if (!fechaTupla) {
      return res.status(400).json({
        ok: false,
        error: "La fecha de sesión no es válida (DD/MM/AAAA).",
      });
    }

    const subtotal = roundTwo(precios[posicion] * cantidad);
    const descuento = subtotal >= 800 ? roundTwo(subtotal * 0.1) : 0;
    const total = roundTwo(subtotal - descuento);
    const ganancia = roundTwo(total - costos[posicion] * cantidad);

    stock[posicion] -= cantidad;
    ventas += 1;
    ingresos = roundTwo(ingresos + total);
    ganancias = roundTwo(ganancias + ganancia);
    prendas_vendidas += cantidad;

    const ventasPath = path.join(BASE_DIR, "Ventas.txt");
    const registroVenta =
      `\nFecha: ${formatoTuplaPython(fechaTupla)}` +
      `\nProducto: ${productos[posicion]}` +
      `\nCantidad: ${cantidad}` +
      `\nTotal: $${total}\n`;
    fs.appendFileSync(ventasPath, registroVenta, "utf-8");

    guardarInventario();
    guardarReporte(fechaTupla);

    return res.json({
      ok: true,
      mensaje: "Venta registrada correctamente.",
      venta: {
        id_producto: idProducto,
        producto: productos[posicion],
        cantidad,
        precio_unitario: precios[posicion],
        subtotal,
        descuento,
        descuento_aplicado: subtotal >= 800,
        total,
        ganancia,
        fecha_tupla: fechaTupla,
      },
      producto: serializarProducto(posicion),
      reporte: {
        ventas,
        prendas_vendidas,
        ingresos,
        ganancias,
      },
    });
  });

  app.get("/api/reporte", (_req: Request, res: Response) => {
    return res.json({
      ok: true,
      ventas,
      prendas_vendidas,
      ingresos,
      ganancias,
    });
  });

  app.get("/api/archivos", (_req: Request, res: Response) => {
    return res.json({ ok: true, archivos });
  });

  app.get("/api/archivos/:nombre", (req: Request, res: Response) => {
    const resNombre = normalizarNombreArchivo(req.params.nombre);
    if (!resNombre) {
      return res.status(400).json({ ok: false, error: "Nombre de archivo inválido." });
    }

    if (!fs.existsSync(resNombre.ruta)) {
      return res.status(404).json({
        ok: false,
        error: "No se encontró el archivo. Revisa que el nombre esté bien escrito.",
      });
    }

    const contenido = fs.readFileSync(resNombre.ruta, "utf-8");
    return res.json({ ok: true, nombre: resNombre.limpio, contenido });
  });

  app.post("/api/archivos", (req: Request, res: Response) => {
    const nombreRaw = String(req.body?.nombre ?? "");
    const informacion = String(req.body?.informacion ?? "").trim();
    const usuario = String(req.body?.usuario ?? "").trim();
    const fechaStr = String(req.body?.fecha ?? "").trim();

    const resNombre = normalizarNombreArchivo(nombreRaw);
    if (!resNombre) {
      return res.status(400).json({ ok: false, error: "Nombre de archivo inválido." });
    }

    if (!informacion) {
      return res.status(400).json({
        ok: false,
        error: "Escribe la información inicial del archivo.",
      });
    }

    const fechaTupla = fechaStr ? parsearFecha(fechaStr) : fechaActualTupla();
    if (!fechaTupla) {
      return res.status(400).json({ ok: false, error: "Fecha inválida. Usa DD/MM/AAAA." });
    }

    if (fs.existsSync(resNombre.ruta)) {
      return res.status(409).json({
        ok: false,
        error: "Ese archivo ya existe, intenta con otro nombre.",
      });
    }

    let contenidoInicial = "Archivo creado en Urban Style\n";
    if (usuario) {
      contenidoInicial += `Usuario: ${usuario}\n`;
    }
    contenidoInicial += `Fecha: ${formatoTuplaPython(fechaTupla)}\n`;
    contenidoInicial += informacion;

    fs.writeFileSync(resNombre.ruta, contenidoInicial, { encoding: "utf-8", flag: "wx" });

    if (!archivos.includes(resNombre.limpio)) {
      archivos.push(resNombre.limpio);
    }

    return res.status(201).json({
      ok: true,
      mensaje: "Archivo creado correctamente.",
      nombre: resNombre.limpio,
      contenido: contenidoInicial,
    });
  });

  app.put("/api/archivos/:nombre", (req: Request, res: Response) => {
    const resNombre = normalizarNombreArchivo(req.params.nombre);
    if (!resNombre) {
      return res.status(400).json({ ok: false, error: "Nombre de archivo inválido." });
    }

    if (!fs.existsSync(resNombre.ruta)) {
      return res.status(404).json({ ok: false, error: "No se encontró el archivo." });
    }

    const informacion = String(req.body?.informacion ?? "").trim();
    const fechaStr = String(req.body?.fecha ?? "").trim();

    if (!informacion) {
      return res.status(400).json({
        ok: false,
        error: "Escribe la información que deseas agregar.",
      });
    }

    const fechaTupla = fechaStr ? parsearFecha(fechaStr) : fechaActualTupla();
    if (!fechaTupla) {
      return res.status(400).json({ ok: false, error: "Fecha inválida. Usa DD/MM/AAAA." });
    }

    const bloque = `\nFecha: ${formatoTuplaPython(fechaTupla)}\n${informacion}\n`;
    fs.appendFileSync(resNombre.ruta, bloque, "utf-8");

    const contenido = fs.readFileSync(resNombre.ruta, "utf-8");
    return res.json({
      ok: true,
      mensaje: "Información guardada correctamente.",
      nombre: resNombre.limpio,
      contenido,
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(BASE_DIR, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Urban Style POS listening on http://localhost:${PORT}`);
  });
}

startServer();
