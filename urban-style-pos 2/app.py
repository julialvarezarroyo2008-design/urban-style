from datetime import datetime
import os
import re
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(__name__, static_folder=BASE_DIR, static_url_path="")
CORS(app)

productos = ["Playera basica", "Pantalon de mezclilla", "Sudadera", "Vestido casual"]
precios = [180, 450, 380, 520]
costos = [90, 250, 210, 300]
tallas = ["M", "28", "L", "M"]
colores = ["Negro", "Azul", "Gris", "Rojo"]
stock = [10, 5, 8, 4]

ventas = 0
ingresos = 0
ganancias = 0
prendas_vendidas = 0

archivos = ["Catalogo.txt", "Inventario.txt", "Ventas.txt", "Reporte.txt"]


def parsear_fecha(fecha_str):
    if not isinstance(fecha_str, str):
        return None
    partes = fecha_str.strip().split("/")
    if len(partes) != 3:
        return None
    try:
        dia = int(partes[0])
        mes = int(partes[1])
        anio = int(partes[2])
        if dia < 1 or dia > 31 or mes < 1 or mes > 12 or anio <= 0:
            return None
        datetime(anio, mes, dia)
        return (dia, mes, anio)
    except ValueError:
        return None


def fecha_actual_tupla():
    hoy = datetime.now()
    return (hoy.day, hoy.month, hoy.year)


def normalizar_nombre_archivo(nombre):
    if not isinstance(nombre, str):
        return None
    limpio = nombre.strip()
    if not limpio:
        return None
    if "/" in limpio or "\\" in limpio or ".." in limpio:
        return None
    if not limpio.lower().endswith(".txt"):
        limpio = limpio + ".txt"
    if not re.match(r"^[A-Za-z0-9 _.-]+\.txt$", limpio):
        return None
    ruta = os.path.realpath(os.path.join(BASE_DIR, limpio))
    base_real = os.path.realpath(BASE_DIR)
    if not ruta.startswith(base_real + os.sep):
        return None
    return limpio, ruta


def crear_archivos_iniciales():
    for archivo in archivos:
        ruta = os.path.join(BASE_DIR, archivo)
        try:
            with open(ruta, "w", encoding="utf-8") as documento:
                documento.write("Archivo de Urban Style\n")
        except OSError:
            pass
    guardar_inventario()


def guardar_inventario():
    ruta = os.path.join(BASE_DIR, "Inventario.txt")
    with open(ruta, "w", encoding="utf-8") as documento:
        for i in range(len(productos)):
            documento.write(
                f"{productos[i]} - Talla: {tallas[i]} - Color: {colores[i]}"
                f" - Precio: ${precios[i]} - Stock: {stock[i]}\n"
            )


def guardar_reporte(fecha_tupla):
    ruta = os.path.join(BASE_DIR, "Reporte.txt")
    with open(ruta, "w", encoding="utf-8") as documento:
        documento.write("REPORTE DE URBAN STYLE\n")
        documento.write(f"Fecha: {fecha_tupla}\n")
        documento.write(f"Ventas realizadas: {ventas}\n")
        documento.write(f"Prendas vendidas: {prendas_vendidas}\n")
        documento.write(f"Ingresos: ${ingresos}\n")
        documento.write(f"Ganancias: ${ganancias}\n")


def serializar_producto(posicion):
    cantidad = stock[posicion]
    return {
        "id": posicion + 1,
        "nombre": productos[posicion],
        "talla": tallas[posicion],
        "color": colores[posicion],
        "precio": precios[posicion],
        "costo": costos[posicion],
        "stock": cantidad,
        "estado": "Pocas existencias" if cantidad <= 3 else "Disponible",
    }


@app.route("/")
def index():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/styles.css")
def styles_css():
    return send_from_directory(BASE_DIR, "styles.css", mimetype="text/css")


@app.route("/app.js")
def app_js():
    return send_from_directory(BASE_DIR, "app.js", mimetype="application/javascript")


@app.route("/api/sesion", methods=["POST"])
def iniciar_sesion():
    datos = request.get_json(silent=True) or {}
    usuario = str(datos.get("usuario", "")).strip()
    fecha_str = str(datos.get("fecha", "")).strip()

    if not usuario:
        return jsonify({"ok": False, "error": "Ingresa tu nombre o apodo."}), 400

    fecha_tupla = parsear_fecha(fecha_str)
    if fecha_tupla is None:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "La fecha no es válida. Usa el formato DD/MM/AAAA.",
                }
            ),
            400,
        )

    dia, mes, anio = fecha_tupla
    fecha_formateada = f"{dia:02d}/{mes:02d}/{anio:04d}"

    return jsonify(
        {
            "ok": True,
            "usuario": usuario,
            "fecha": fecha_formateada,
            "fecha_tupla": list(fecha_tupla),
            "mensaje": f"Bienvenida {usuario} al sistema de Urban Style",
        }
    )


@app.route("/api/productos", methods=["GET"])
def obtener_productos():
    lista = [serializar_producto(i) for i in range(len(productos))]
    return jsonify({"ok": True, "productos": lista})


@app.route("/api/productos", methods=["POST"])
def agregar_producto():
    datos = request.get_json(silent=True) or {}
    nombre = str(datos.get("nombre", "")).strip()
    talla = str(datos.get("talla", "")).strip()
    color = str(datos.get("color", "")).strip()

    if not nombre or not talla or not color:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Nombre, talla y color son obligatorios.",
                }
            ),
            400,
        )

    try:
        precio = float(datos.get("precio"))
        costo = float(datos.get("costo"))
        cantidad = int(datos.get("cantidad"))
    except (TypeError, ValueError):
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Precio, costo y existencias deben ser valores numéricos válidos.",
                }
            ),
            400,
        )

    if isinstance(datos.get("cantidad"), float) and not datos.get("cantidad").is_integer():
        return jsonify({"ok": False, "error": "Las existencias deben ser un número entero."}), 400

    if precio <= 0 or costo < 0 or cantidad < 0:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Los datos numéricos son incorrectos (precio > 0, costo >= 0, existencias >= 0).",
                }
            ),
            400,
        )

    precio_final = int(precio) if precio.is_integer() else round(precio, 2)
    costo_final = int(costo) if costo.is_integer() else round(costo, 2)

    productos.append(nombre)
    tallas.append(talla)
    colores.append(color)
    precios.append(precio_final)
    costos.append(costo_final)
    stock.append(cantidad)

    guardar_inventario()

    return (
        jsonify(
            {
                "ok": True,
                "mensaje": "Producto agregado correctamente.",
                "producto": serializar_producto(len(productos) - 1),
            }
        ),
        201,
    )


@app.route("/api/productos/<int:id_producto>/entrada", methods=["POST"])
def entrada_mercancia(id_producto):
    if id_producto < 1 or id_producto > len(productos):
        return jsonify({"ok": False, "error": "ID de producto incorrecto."}), 404

    datos = request.get_json(silent=True) or {}
    raw_cantidad = datos.get("cantidad")

    try:
        if isinstance(raw_cantidad, bool):
            raise ValueError()
        cantidad = int(raw_cantidad)
        if isinstance(raw_cantidad, float) and not raw_cantidad.is_integer():
            raise ValueError()
    except (TypeError, ValueError):
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Debes ingresar una cantidad numérica entera válida.",
                }
            ),
            400,
        )

    if cantidad <= 0:
        return jsonify({"ok": False, "error": "La cantidad recibida debe ser mayor a 0."}), 400

    posicion = id_producto - 1
    stock[posicion] = stock[posicion] + cantidad
    guardar_inventario()

    return jsonify(
        {
            "ok": True,
            "mensaje": f"Mercancía registrada. Nuevo stock: {stock[posicion]}.",
            "producto": serializar_producto(posicion),
        }
    )


@app.route("/api/ventas", methods=["POST"])
def registrar_venta():
    global ventas, ingresos, ganancias, prendas_vendidas

    datos = request.get_json(silent=True) or {}
    raw_id = datos.get("id_producto")
    raw_cantidad = datos.get("cantidad")
    fecha_str = datos.get("fecha", "")

    try:
        if isinstance(raw_id, bool) or isinstance(raw_cantidad, bool):
            raise ValueError()
        id_producto = int(raw_id)
        cantidad = int(raw_cantidad)
        if isinstance(raw_cantidad, float) and not raw_cantidad.is_integer():
            raise ValueError()
    except (TypeError, ValueError):
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Debes ingresar un ID de producto y cantidad numéricos válidos.",
                }
            ),
            400,
        )

    if id_producto < 1 or id_producto > len(productos):
        return jsonify({"ok": False, "error": "ID incorrecto."}), 404

    posicion = id_producto - 1

    if cantidad <= 0 or cantidad > stock[posicion]:
        return jsonify({"ok": False, "error": "Cantidad no disponible en stock."}), 400

    fecha_tupla = parsear_fecha(str(fecha_str)) if fecha_str else fecha_actual_tupla()
    if fecha_tupla is None:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "La fecha de sesión no es válida (DD/MM/AAAA).",
                }
            ),
            400,
        )

    subtotal = precios[posicion] * cantidad
    if subtotal >= 800:
        descuento = round(subtotal * 0.10, 2)
    else:
        descuento = 0

    total = round(subtotal - descuento, 2)
    ganancia = round(total - (costos[posicion] * cantidad), 2)

    stock[posicion] = stock[posicion] - cantidad
    ventas = ventas + 1
    ingresos = round(ingresos + total, 2)
    ganancias = round(ganancias + ganancia, 2)
    prendas_vendidas = prendas_vendidas + cantidad

    ventas_path = os.path.join(BASE_DIR, "Ventas.txt")
    with open(ventas_path, "a", encoding="utf-8") as documento:
        documento.write(f"\nFecha: {fecha_tupla}")
        documento.write(f"\nProducto: {productos[posicion]}")
        documento.write(f"\nCantidad: {cantidad}")
        documento.write(f"\nTotal: ${total}\n")

    guardar_inventario()
    guardar_reporte(fecha_tupla)

    return jsonify(
        {
            "ok": True,
            "mensaje": "Venta registrada correctamente.",
            "venta": {
                "id_producto": id_producto,
                "producto": productos[posicion],
                "cantidad": cantidad,
                "precio_unitario": precios[posicion],
                "subtotal": subtotal,
                "descuento": descuento,
                "descuento_aplicado": subtotal >= 800,
                "total": total,
                "ganancia": ganancia,
                "fecha_tupla": list(fecha_tupla),
            },
            "producto": serializar_producto(posicion),
            "reporte": {
                "ventas": ventas,
                "prendas_vendidas": prendas_vendidas,
                "ingresos": ingresos,
                "ganancias": ganancias,
            },
        }
    )


@app.route("/api/reporte", methods=["GET"])
def obtener_reporte():
    return jsonify(
        {
            "ok": True,
            "ventas": ventas,
            "prendas_vendidas": prendas_vendidas,
            "ingresos": ingresos,
            "ganancias": ganancias,
        }
    )


@app.route("/api/archivos", methods=["GET"])
def listar_archivos():
    return jsonify({"ok": True, "archivos": archivos})


@app.route("/api/archivos/<nombre>", methods=["GET"])
def leer_archivo(nombre):
    res = normalizar_nombre_archivo(nombre)
    if res is None:
        return jsonify({"ok": False, "error": "Nombre de archivo inválido."}), 400
    limpio, ruta = res

    if not os.path.isfile(ruta):
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "No se encontró el archivo. Revisa que el nombre esté bien escrito.",
                }
            ),
            404,
        )

    try:
        with open(ruta, "r", encoding="utf-8") as documento:
            contenido = documento.read()
        return jsonify({"ok": True, "nombre": limpio, "contenido": contenido})
    except OSError as error:
        return jsonify({"ok": False, "error": f"Ocurrió un problema: {error}"}), 500


@app.route("/api/archivos", methods=["POST"])
def crear_archivo():
    datos = request.get_json(silent=True) or {}
    nombre_raw = str(datos.get("nombre", ""))
    informacion = str(datos.get("informacion", "")).strip()
    usuario = str(datos.get("usuario", "")).strip()
    fecha_str = str(datos.get("fecha", "")).strip()

    res = normalizar_nombre_archivo(nombre_raw)
    if res is None:
        return jsonify({"ok": False, "error": "Nombre de archivo inválido."}), 400
    limpio, ruta = res

    if not informacion:
        return jsonify({"ok": False, "error": "Escribe la información inicial del archivo."}), 400

    fecha_tupla = parsear_fecha(fecha_str) if fecha_str else fecha_actual_tupla()
    if fecha_tupla is None:
        return jsonify({"ok": False, "error": "Fecha inválida. Usa DD/MM/AAAA."}), 400

    try:
        with open(ruta, "x", encoding="utf-8") as documento:
            documento.write("Archivo creado en Urban Style\n")
            if usuario:
                documento.write(f"Usuario: {usuario}\n")
            documento.write(f"Fecha: {fecha_tupla}\n")
            documento.write(informacion)

        if limpio not in archivos:
            archivos.append(limpio)

        with open(ruta, "r", encoding="utf-8") as documento:
            contenido = documento.read()

        return (
            jsonify(
                {
                    "ok": True,
                    "mensaje": "Archivo creado correctamente.",
                    "nombre": limpio,
                    "contenido": contenido,
                }
            ),
            201,
        )
    except FileExistsError:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": "Ese archivo ya existe, intenta con otro nombre.",
                }
            ),
            409,
        )
    except OSError as error:
        return jsonify({"ok": False, "error": f"No se pudo crear el archivo: {error}"}), 500


@app.route("/api/archivos/<nombre>", methods=["PUT"])
def escribir_archivo(nombre):
    res = normalizar_nombre_archivo(nombre)
    if res is None:
        return jsonify({"ok": False, "error": "Nombre de archivo inválido."}), 400
    limpio, ruta = res

    if not os.path.isfile(ruta):
        return jsonify({"ok": False, "error": "No se encontró el archivo."}), 404

    datos = request.get_json(silent=True) or {}
    informacion = str(datos.get("informacion", "")).strip()
    fecha_str = str(datos.get("fecha", "")).strip()

    if not informacion:
        return jsonify({"ok": False, "error": "Escribe la información que deseas agregar."}), 400

    fecha_tupla = parsear_fecha(fecha_str) if fecha_str else fecha_actual_tupla()
    if fecha_tupla is None:
        return jsonify({"ok": False, "error": "Fecha inválida. Usa DD/MM/AAAA."}), 400

    try:
        with open(ruta, "a", encoding="utf-8") as documento:
            documento.write(f"\nFecha: {fecha_tupla}")
            documento.write(f"\n{informacion}\n")

        with open(ruta, "r", encoding="utf-8") as documento:
            contenido = documento.read()

        return jsonify(
            {
                "ok": True,
                "mensaje": "Información guardada correctamente.",
                "nombre": limpio,
                "contenido": contenido,
            }
        )
    except OSError as error:
        return jsonify({"ok": False, "error": f"No se pudo modificar el archivo: {error}"}), 500


crear_archivos_iniciales()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
