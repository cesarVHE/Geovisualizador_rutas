// ==========================================
// 1. INICIALIZACIÓN DEL MAPA Y VARIABLES
// ==========================================

var map = L.map("map").setView([19.4326, -99.1332], 12);

L.tileLayer("https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png", {
    attribution: '&copy; OpenStreetMap &copy; CARTO'
}).addTo(map);

let rutasCargadas = [];
let estaReproduciendo = false;
let animacionFrameId = null; 

// Variables para la grabación nativa de video
let grabadorMedios = null;
let fragmentosVideo = [];
let estaGrabandoVideo = false;

// ==========================================
// 2. PROCESAMIENTO DE ARCHIVOS GPX
// ==========================================

document.getElementById('input-gpx').addEventListener('change', function(evento) {
    const archivos = evento.target.files;
    if (archivos.length === 0) return;

    Array.from(archivos).forEach(archivo => {
        const lector = new FileReader();
        
        lector.onload = function(e) {
            const capaGpx = omnivore.gpx.parse(e.target.result);
            
            capaGpx.eachLayer(layer => {
                if (layer instanceof L.Polyline) {
                    const puntosGPS = layer.getLatLngs();
                    const puntosLimpios = puntosGPS.map(latlng => ({
                        latlng: [latlng.lat, latlng.lng]
                    }));

                    rutasCargadas.push({
                        nombre: archivo.name,
                        puntos: puntosLimpios,
                        polylineObj: null,
                        marcadorPuntaObj: null,
                        indiceActual: 0,
                        completada: false
                    });
                }
            });

            document.getElementById('route-count').innerText = rutasCargadas.length;
            if (rutasCargadas.length > 0) {
                map.fitBounds(capaGpx.getBounds());
            }
        };
        
        lector.readAsText(archivo);
    });
});

// ==========================================
// 3. MOTOR DE ANIMACIÓN
// ==========================================

function iniciarAnimacion() {
    if (rutasCargadas.length === 0) {
        alert("Por favor, carga primero al menos un archivo .gpx.");
        detenerGrabacionSiExiste();
        return;
    }

    estaReproduciendo = false;
    if (animacionFrameId) {
        cancelAnimationFrame(animacionFrameId);
        animacionFrameId = null;
    }

    // Configuración estética de las líneas y punteros sobre el mapa
    rutasCargadas.forEach(ruta => {
        if (ruta.polylineObj) map.removeLayer(ruta.polylineObj);
        if (ruta.marcadorPuntaObj) map.removeLayer(ruta.marcadorPuntaObj);
        
        ruta.polylineObj = L.polyline([], {
            color: '#FF4500', 
            weight: 2, 
            opacity: 0.5,
            lineJoin: 'round'
        }).addTo(map);
        
        ruta.marcadorPuntaObj = L.circleMarker([0, 0], {
            radius: 4,
            color: '#FFF',
            weight: .5,
            fillColor: '#FF4500',
            fillOpacity: .75
        });

        ruta.indiceActual = 0;
        ruta.completada = false;
    });

    estaReproduciendo = true;
    bucleAnimacion();
}

function bucleAnimacion() {
    if (!estaReproduciendo) return;

    let todasLasRutasTerminaron = true;
    const modoSeleccionado = document.getElementById('select-mode').value;
    const puntosPorFotograma = parseInt(document.getElementById('input-speed').value);

    if (modoSeleccionado === 'all-together') {
        // MODO: SIMULTÁNEO
        rutasCargadas.forEach(ruta => {
            if (ruta.indiceActual < ruta.puntos.length) {
                todasLasRutasTerminaron = false;
                if (!ruta.polylineObj) return;

                if (ruta.indiceActual === 0 && ruta.marcadorPuntaObj && !map.hasLayer(ruta.marcadorPuntaObj)) {
                    ruta.marcadorPuntaObj.addTo(map);
                }

                let ultimaCoord = null;
                for (let i = 0; i < puntosPorFotograma; i++) {
                    if (ruta.indiceActual < ruta.puntos.length) {
                        ultimaCoord = ruta.puntos[ruta.indiceActual].latlng;
                        ruta.polylineObj.addLatLng(ultimaCoord);
                        ruta.indiceActual++;
                    }
                }
                
                if (ultimaCoord && ruta.marcadorPuntaObj) {
                    ruta.marcadorPuntaObj.setLatLng(ultimaCoord);
                }
                
                if (ruta.indiceActual >= ruta.puntos.length && !ruta.completada) {
                    ruta.completada = true;
                    ruta.polylineObj.setStyle({ color: '#555555', opacity: 0.6 });
                    if (ruta.marcadorPuntaObj && map.hasLayer(ruta.marcadorPuntaObj)) {
                        map.removeLayer(ruta.marcadorPuntaObj);
                    }
                }
            }
        });

    } else {
        // MODO: CRONOLÓGICO (Una por una)
        let rutaActiva = rutasCargadas.find(ruta => ruta.indiceActual < ruta.puntos.length);
        
        if (rutaActiva) {
            todasLasRutasTerminaron = false;
            if (rutaActiva.polylineObj) {
                if (rutaActiva.indiceActual === 0 && rutaActiva.marcadorPuntaObj && !map.hasLayer(rutaActiva.marcadorPuntaObj)) {
                    rutaActiva.marcadorPuntaObj.addTo(map);
                }

                let ultimaCoord = null;
                for (let i = 0; i < puntosPorFotograma; i++) {
                    if (rutaActiva.indiceActual < rutaActiva.puntos.length) {
                        ultimaCoord = rutaActiva.puntos[rutaActiva.indiceActual].latlng;
                        rutaActiva.polylineObj.addLatLng(ultimaCoord);
                        rutaActiva.indiceActual++;
                    }
                }

                if (ultimaCoord && rutaActiva.marcadorPuntaObj) {
                    rutaActiva.marcadorPuntaObj.setLatLng(ultimaCoord);
                }

                if (rutaActiva.indiceActual >= rutaActiva.puntos.length && !rutaActiva.completada) {
                    rutaActiva.completada = true;
                    rutaActiva.polylineObj.setStyle({ color: '#555555', opacity: 0.6 });
                    if (rutaActiva.marcadorPuntaObj && map.hasLayer(rutaActiva.marcadorPuntaObj)) {
                        map.removeLayer(rutaActiva.marcadorPuntaObj);
                    }
                }
            }
        }
    }

    if (!todasLasRutasTerminaron) {
        animacionFrameId = requestAnimationFrame(bucleAnimacion);
    } else {
        estaReproduciendo = false;
        if (estaGrabandoVideo) {
            finalizarYDescargarVideo();
        } else {
            alert("¡Todas las rutas han sido dibujadas!");
        }
    }
}

// ==========================================
// 4. GRABACIÓN DE VIDEO NATIVA (CON TRUCO VISUAL)
// ==========================================

async function comenzarGrabacionVideo() {
    try {
        // Solicitamos la captura de la pestaña de forma nativa a Chrome
        const streamPantalla = await navigator.mediaDevices.getDisplayMedia({
            video: { displaySurface: "browser", frameRate: { ideal: 30, max: 60 } },
            audio: false
        });

        fragmentosVideo = [];
        
        grabadorMedios = new MediaRecorder(streamPantalla, {
            mimeType: 'video/webm;codecs=vp9',
            videoBitsPerSecond: 5000000 // Alta fidelidad de bits para que las líneas no se pixelen
        });

        grabadorMedios.ondataavailable = function(e) {
            if (e.data && e.data.size > 0) {
                fragmentosVideo.push(e.data);
            }
        };

        grabadorMedios.onstop = function() {
            streamPantalla.getTracks().forEach(track => track.stop());
            
            const superBlob = new Blob(fragmentosVideo, { type: 'video/mp4' });
            const urlVideo = URL.createObjectURL(superBlob);
            
            const linkDescarga = document.createElement('a');
            linkDescarga.download = 'animacion_rutas_strava.mp4';
            linkDescarga.href = urlVideo;
            linkDescarga.click();

            // TRUCO: Volvemos a hacer visible el panel de control tras terminar el video
            document.getElementById('control-panel').style.opacity = '1';
            document.getElementById('control-panel').style.pointerEvents = 'auto';

            let botonVideo = document.getElementById('btn-video');
            botonVideo.innerText = "📹 Grabar Video (MP4)";
            botonVideo.disabled = false;
            estaGrabandoVideo = false;
        };

        estaGrabandoVideo = true;
        document.getElementById('btn-video').innerText = "🔴 Grabando...";

        // TRUCO: Desvanecemos por completo el panel de control para que no salga en la toma
        document.getElementById('control-panel').style.opacity = '0';
        document.getElementById('control-panel').style.pointerEvents = 'none';

        grabadorMedios.start();

        // Le damos 1 segundo al navegador para estabilizar la grabación antes de soltar la animación
        setTimeout(() => {
            iniciarAnimacion();
        }, 1000);

    } catch (error) {
        alert("Para poder generar tu video, selecciona la pestaña actual en el cuadro de diálogo.");
        detenerGrabacionSiExiste();
    }
}

function finalizarYDescargarVideo() {
    if (grabadorMedios && grabadorMedios.state !== "inactive") {
        grabadorMedios.stop();
    }
}

function detenerGrabacionSiExiste() {
    document.getElementById('control-panel').style.opacity = '1';
    document.getElementById('control-panel').style.pointerEvents = 'auto';
    let botonVideo = document.getElementById('btn-video');
    botonVideo.innerText = "📹 Grabar Video (MP4)";
    botonVideo.disabled = false;
    estaGrabandoVideo = false;
}

// ==========================================
// 5. INTERFAZ, BOTONES Y LIMPIEZA
// ==========================================

function limpiarTodoElMapa() {
    estaReproduciendo = false;
    estaGrabandoVideo = false;
    if (animacionFrameId) cancelAnimationFrame(animacionFrameId);
    
    rutasCargadas.forEach(ruta => {
        if (ruta.polylineObj) map.removeLayer(ruta.polylineObj);
        if (ruta.marcadorPuntaObj) map.removeLayer(ruta.marcadorPuntaObj);
    });

    rutasCargadas = [];
    document.getElementById('route-count').innerText = "0";
    document.getElementById('input-gpx').value = ""; 
    detenerGrabacionSiExiste();
}

document.getElementById('input-speed').addEventListener('input', function(e) {
    document.getElementById('speed-value').innerText = e.target.value + "x";
});

document.getElementById('btn-play').addEventListener('click', () => {
    let algunaRutaActiva = rutasCargadas.some(ruta => ruta.indiceActual < ruta.puntos.length);
    let algunaLineaBorrada = rutasCargadas.some(ruta => ruta.polylineObj === null);
    
    if (!algunaRutaActiva || algunaLineaBorrada) {
        iniciarAnimacion();
    } else if (!estaReproduciendo) {
        estaReproduciendo = true;
        bucleAnimacion(); 
    }
});

document.getElementById('btn-pause').addEventListener('click', () => { estaReproduciendo = false; });
document.getElementById('btn-clear').addEventListener('click', limpiarTodoElMapa);

document.getElementById('btn-video').addEventListener('click', function() {
    if (rutasCargadas.length === 0) {
        alert("Carga al menos un archivo GPX antes de iniciar la grabación.");
        return;
    }
    comenzarGrabacionVideo();
});