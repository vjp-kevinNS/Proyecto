
import { ordenar } from "./logica.js";
import { fechaLegible } from "./fechas.js";
import { Planta } from "./planta.js";
import { ColeccionPlantas } from "./coleccion.js";

// La colección todavía no está disponible hasta que llegue el JSON.
let coleccion = null;

// 1. CONSTANTES Y ESTADO DE LA INTERFAZ
const NOMBRE_APP = "Mis Plantas";
const DIAS_RECIENTE = 30;
const CLASES_ESTADO = {
    Saludable: "tarjeta-saludable",
    "Necesita agua": "tarjeta-necesita-agua",
    "Necesita cuidados": "tarjeta-necesita-cuidados"
};
let textoBuscado = "";
let criterio = "ninguno";

// 2. COOKIES
// Guarda el criterio de orden con una duración expresada en segundos.
function guardarCookie(nombre, valor, dias) {
    const segundos = dias * 24 * 60 * 60;

    const texto = encodeURIComponent(valor);

    document.cookie = `${nombre}=${texto}; max-age=${segundos}; path=/`;
}

// Separa las cookies y devuelve el valor de la que coincide con el nombre.
function leerCookie(nombre) {
    const partes = document.cookie.split("; ");

    for (const parte of partes) {
        const [clave, valor] = parte.split("=");

        if (clave === nombre) {
            return decodeURIComponent(valor);
        }
    }

    return null;
}

// 3. PINTAR Y ACTUALIZAR LA PÁGINA

function crearTarjeta(elemento) {
    const tarjeta = document.createElement("article");

    tarjeta.classList.add("tarjeta");

    // Asigna una clase según el estado de la planta.
    const claseEstado = CLASES_ESTADO[elemento.estado];
    if (typeof claseEstado === "string") {
        tarjeta.classList.add(claseEstado);
    }

    // Creamos el título.
    const titulo = document.createElement("h3");
    titulo.textContent = elemento.nombre;

    const especie = document.createElement("p");
    especie.className = "especie";
    especie.textContent = elemento.especie;

    const datos = document.createElement("p");
    datos.textContent = `${elemento.altura} cm · ${elemento.ubicacion}`;

    // Creamos el párrafo con la fecha de adquisición.
    const fecha = document.createElement("p");
    fecha.classList.add("fecha");
    fecha.textContent = `Adquirida el ${fechaLegible(elemento.fecha_adquisicion)}`;

    const etiquetas = document.createElement("div");
    etiquetas.className = "etiquetas";
    const estado = document.createElement("span");
    estado.className = "etiqueta estado";
    estado.textContent = elemento.estado;
    etiquetas.append(estado);

    if (elemento.esReciente(DIAS_RECIENTE)) {
        const reciente = document.createElement("span");
        reciente.className = "etiqueta etiqueta-reciente";
        reciente.textContent = "Adquisición reciente";
        etiquetas.append(reciente);
    }

    tarjeta.append(titulo, especie, datos, fecha, etiquetas);

    return tarjeta;
}

function pintar(lista) {
    const listado = document.querySelector("#listado");

    // Vacía el listado antes de crear las nuevas tarjetas.
    listado.replaceChildren();

    for (const elemento of lista) {
        listado.append(crearTarjeta(elemento));
    }
}

function pintarEstadisticas() {
    const resultado = coleccion.estadisticas();
    const panel = document.querySelector("#estadisticas");

    // Vaciamos el panel antes de volver a mostrar los datos.
    panel.replaceChildren();

    if (resultado === null) {
        const aviso = document.createElement("li");
        aviso.textContent = "No hay plantas para calcular estadísticas.";
        panel.append(aviso);
        return;
    }

    // Creamos una línea del panel por cada dato calculado.
    const lineas = [
        ["Total de plantas", resultado.cantidad],
        ["Altura total", `${resultado.alturaTotal} cm`],
        ["Altura media", `${resultado.mediaAltura.toLocaleString("es-ES", { maximumFractionDigits: 1 })} cm`],
        ["Altura máxima", `${resultado.mayorAltura} cm`],
        ["De más de 50 cm", resultado.cantidadPlantasAltas],
        ["Nombres", resultado.nombres.join(", ")]
    ];

    for (const [etiqueta, valor] of lineas) {
        const elemento = document.createElement("li");
        const destacado = document.createElement("strong");
        destacado.textContent = valor;
        elemento.append(etiqueta, destacado);
        elemento.classList.toggle("nombres", etiqueta === "Nombres");
        panel.append(elemento);
    }
}

function pintarResumen(mostrados) {
    const resumen = document.querySelector("#resumen");

    if (mostrados > 0) {
        resumen.textContent = `Mostrando ${mostrados} de ${coleccion.total} plantas`;

    } else {
        resumen.textContent = textoBuscado.trim()
            ? `No se encontraron plantas para «${textoBuscado.trim()}».`
            : "Tu colección está vacía.";
    }
}

// La misma función actualiza la página al buscar, ordenar o añadir una planta.
function actualizar() {
    if (coleccion === null) {
        return;
    }

    let resultado = coleccion.listar();

    // Primero aplicamos el buscador.
    if (textoBuscado.trim() !== "") {
        resultado = coleccion.buscar(textoBuscado);
    }

    // Después aplicamos el orden seleccionado.
    resultado = ordenar(resultado, criterio);

    // Finalmente actualizamos la página.
    pintar(resultado);
    pintarEstadisticas();
    pintarResumen(resultado.length);
    for (const [selector, orden] of ordenes) {
        document.querySelector(selector).setAttribute("aria-pressed", orden === criterio);
    }
}

function elegirOrden(nuevo) {
    criterio = nuevo;

    // Guardamos el último orden durante 30 días.
    guardarCookie("orden", criterio, 30);

    actualizar();
}

// =====================================================
// 4. EVENTOS
// =====================================================

// Buscador: se ejecuta cuando escribimos.
document.querySelector("#buscador").addEventListener("input", function () {
    textoBuscado = this.value;

    actualizar();
});

const ordenes = [
    ["#ordenNombre", "nombre"],
    ["#ordenNumero", "altura"],
    ["#ordenFecha", "fecha"]
];

for (const [selector, orden] of ordenes) {
    document.querySelector(selector).addEventListener("click", () => elegirOrden(orden));
}

const campoNombre = document.querySelector("#nombrePlanta");
const campoEspecie = document.querySelector("#especiePlanta");
const campoFecha = document.querySelector("#fechaPlanta");
const campoAltura = document.querySelector("#alturaPlanta");
const campoUbicacion = document.querySelector("#ubicacionPlanta");
const campoEstado = document.querySelector("#estadoPlanta");

document.querySelector("#formulario")
    .addEventListener("submit", function (evento) {

        evento.preventDefault();

        if (coleccion === null) {
            return;
        }

        // Number convierte el texto a número. Si está vacío, usamos NaN para que falle la validación.
        const textoAltura = campoAltura.value.trim();
        const nuevaPlanta = {
            nombre: campoNombre.value.trim(),
            especie: campoEspecie.value.trim(),
            fecha_adquisicion: campoFecha.value,
            altura: textoAltura === "" ? NaN : Number(textoAltura),
            ubicacion: campoUbicacion.value.trim(),
            estado: campoEstado.value
        };

        const aviso = document.querySelector("#avisoFormulario");

        try {
            coleccion.anadir(new Planta(nuevaPlanta));
        } catch (error) {
            aviso.textContent = error.message;
            aviso.dataset.estado = "error";
            return;
        }

        aviso.textContent = "¡Planta añadida correctamente!";
        aviso.dataset.estado = "correcto";

        // Actualizamos las tarjetas y estadísticas.
        actualizar();

        // Limpiamos el formulario.
        campoNombre.value = "";
        campoEspecie.value = "";
        campoFecha.value = "";
        campoAltura.value = "";
        campoUbicacion.value = "";
        campoEstado.value = "Saludable";
    });

// =====================================================
// 5. INICIO
// =====================================================

// Recuperamos el último orden guardado durante 30 días.
const ordenGuardado = leerCookie("orden");
criterio = ordenGuardado ?? "ninguno";

// =====================================================
// 6. CARGA DE DATOS CON ASYNC/AWAIT
// =====================================================

// Solicita los datos del fichero JSON y los devuelve.
async function cargarPlantas() {
    const respuesta = await fetch("datos/plantas.json");

    // fetch no considera un error las respuestas HTTP como 404.
    // Por eso comprobamos si la respuesta ha sido correcta.
    if (!respuesta.ok) {
        throw new Error("Error " + respuesta.status);
    }

    return await respuesta.json();
}

// Inicia la aplicación y controla los posibles errores de carga.
async function iniciar() {
    const aviso = document.querySelector("#estadoCarga");

    // Mostramos el mensaje mientras esperamos los datos.
    aviso.textContent = "Cargando…";

    // ESPERA TEMPORAL DE 2 SEGUNDOS PARA COMPROBAR EL AVISO.
    // await new Promise(resolve => setTimeout(resolve, 2000));

    try {
        // Esperamos a que termine la carga del fichero JSON.
        const lista = await cargarPlantas();

        // Convertimos los datos recibidos en objetos Planta.
        coleccion = ColeccionPlantas.desdeDatos(lista);

        console.log(`${NOMBRE_APP}: ${coleccion.total} plantas cargadas`);
        console.table(coleccion.listar());

        // Quitamos el aviso cuando los datos se han cargado correctamente.
        aviso.textContent = "";

        // Actualizamos la página con los datos recibidos.
        actualizar();

    } catch (error) {
        // Mostramos un mensaje si ocurre algún problema durante la carga.
        aviso.textContent = "No se pudieron cargar las plantas.";

        console.error("Error al cargar las plantas:", error);
    }
}

// =====================================================
// 7. NAVEGACIÓN ENTRE VISTAS
// =====================================================

const vistas = [...document.querySelectorAll("[data-vista]")];
const enlacesNavegacion = document.querySelectorAll(".barra nav a");
let vistaActiva;

function mostrarVista(enfocar = false) {
    const ruta = window.location.hash.slice(1);
    const siguiente = vistas.find(vista => vista.dataset.vista === ruta) ?? vistas[0];

    if (siguiente === vistaActiva) {
        return;
    }

    vistaActiva = siguiente;
    for (const vista of vistas) {
        vista.hidden = vista !== siguiente;
    }

    for (const enlace of enlacesNavegacion) {
        if (enlace.hash === `#${siguiente.dataset.vista}`) {
            enlace.setAttribute("aria-current", "page");
        } else {
            enlace.removeAttribute("aria-current");
        }
    }

    const titulo = siguiente.querySelector("h1");
    document.title = siguiente.dataset.vista === "inicio"
        ? NOMBRE_APP
        : `${titulo.textContent} · ${NOMBRE_APP}`;

    if (enfocar) {
        window.scrollTo(0, 0);
        titulo.focus({ preventScroll: true });
    }
}

mostrarVista();
window.addEventListener("hashchange", () => mostrarVista(true));

// Arrancamos la aplicación.
iniciar();
