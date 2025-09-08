'use strict';

/* CARGA DE DATOS (fetch JSON)*/
async function cargarDatos() {
  try {
    const res = await fetch('data.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data || !Array.isArray(data.cryptos)) {
      throw new Error('Estructura inválida en data.json');
    }
    return data.cryptos;
  } catch (err) {
    console.error('Error cargando data.json:', err);
    const msg =
      'No se pudo cargar "data.json". Abrí el proyecto con un servidor (VSCode Live Server / http-server / GitHub Pages).';
    if (typeof Swal !== 'undefined') {
      Swal.fire('Error de carga', msg, 'error');
    } else {
      alert(msg);
    }
    throw err;
  }
}

/* ESTADO GLOBAL */
let graficoConversion = null;
let graficoHistorial = null;
let ratesBySymbol = {};

const STORAGE_KEY = 'convertidor:v1'; // localStorage

const historialMonedas = {
  BTC: [
    { year: 2015, price: 215 },
    { year: 2016, price: 430 },
    { year: 2017, price: 997 },
    { year: 2018, price: 3700 },
    { year: 2019, price: 7200 },
    { year: 2020, price: 9000 },
    { year: 2021, price: 29000 },
    { year: 2022, price: 47000 },
    { year: 2023, price: 30000 },
    { year: 2024, price: 42000 },
    { year: 2025, price: 65000 }
  ],
  ETH: [
    { year: 2015, price: 0.9 },
    { year: 2016, price: 8 },
    { year: 2017, price: 10 },
    { year: 2018, price: 120 },
    { year: 2019, price: 150 },
    { year: 2020, price: 600 },
    { year: 2021, price: 1800 },
    { year: 2022, price: 1200 },
    { year: 2023, price: 2000 },
    { year: 2024, price: 3500 },
    { year: 2025, price: 3800 }
  ],
  SOL: [
    { year: 2015, price: null },
    { year: 2016, price: null },
    { year: 2017, price: null },
    { year: 2018, price: null },
    { year: 2019, price: null },
    { year: 2020, price: 0.9 },
    { year: 2021, price: 170 },
    { year: 2022, price: 34 },
    { year: 2023, price: 100 },
    { year: 2024, price: 120 },
    { year: 2025, price: 160 }
  ],
  USD: [
    { year: 2015, price: 1 },
    { year: 2016, price: 1 },
    { year: 2017, price: 1 },
    { year: 2018, price: 1 },
    { year: 2019, price: 1 },
    { year: 2020, price: 1 },
    { year: 2021, price: 1 },
    { year: 2022, price: 1 },
    { year: 2023, price: 1 },
    { year: 2024, price: 1 },
    { year: 2025, price: 1 }
  ],
  ARS: [
    { year: 2015, price: 0.11 },
    { year: 2016, price: 0.07 },
    { year: 2017, price: 0.064 },
    { year: 2018, price: 0.028 },
    { year: 2019, price: 0.016 },
    { year: 2020, price: 0.013 },
    { year: 2021, price: 0.010 },
    { year: 2022, price: 0.006 },
    { year: 2023, price: 0.0028 },
    { year: 2024, price: 0.0016 },
    { year: 2025, price: 0.0012 }
  ],
  USDC: [
    { year: 2015, price: 1 },
    { year: 2016, price: 1 },
    { year: 2017, price: 1 },
    { year: 2018, price: 1 },
    { year: 2019, price: 1 },
    { year: 2020, price: 1 },
    { year: 2021, price: 1 },
    { year: 2022, price: 1 },
    { year: 2023, price: 1 },
    { year: 2024, price: 1 },
    { year: 2025, price: 1 }
  ]
};

/*UI: FORMULARIO*/
function crearFormulario(cryptos) {
  const app = document.getElementById('app');

  app.innerHTML =
    '<h2>Convertidor de Criptomonedas</h2>' +
    '<select id="origen">' +
      cryptos.map((c) => `<option value="${c.symbol}">${c.name}</option>`).join('') +
    '</select>' +
    '<select id="destino">' +
      cryptos.map((c) => `<option value="${c.symbol}">${c.name}</option>`).join('') +
    '</select>' +
    '<input type="number" id="monto" placeholder="Monto a convertir" value="1" />' +
    '<button id="convertir">Convertir</button>' +
    '<canvas id="graficoConversion" width="400" height="200" style="margin-top: 2rem;"></canvas>' +
    '<div style="margin-top: 2rem;">' +
      '<select id="tipoHistorial" style="margin-bottom: 1rem;">' +
        '<option value="origen">Ver historial de moneda origen</option>' +
        '<option value="destino">Ver historial de moneda destino</option>' +
      '</select>' +
      '<h3 id="tituloHistorial" style="text-align: center; color: #2c3e50;">Historial de la moneda</h3>' +
      '<canvas id="graficoHistorial" width="400" height="200"></canvas>' +
    '</div>' +
    '<div class="result" id="resultado"></div>';

  // Restaurar estado desde localStorage
  const saved = leerStorage();
  const origenSel = document.getElementById('origen');
  const destinoSel = document.getElementById('destino');
  const montoInput = document.getElementById('monto');

  if (saved?.origen && origenSel.querySelector(`option[value="${saved.origen}"]`)) {
    origenSel.value = saved.origen;
  }
  if (saved?.destino && destinoSel.querySelector(`option[value="${saved.destino}"]`)) {
    destinoSel.value = saved.destino;
  }
  if (typeof saved?.monto === 'number' && !Number.isNaN(saved.monto) && saved.monto > 0) {
    montoInput.value = String(saved.monto);
  }

  // Eventos
  const btn = document.getElementById('convertir');
  if (btn) btn.addEventListener('click', convertir);

  if (montoInput) {
    montoInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') convertir();
    });
  }

  inicializarGraficoConversion();
}

/*CONVERSIÓN + GRÁFICO */
function inicializarGraficoConversion() {
  try {
    const ctx = document.getElementById('graficoConversion').getContext('2d');
    if (graficoConversion) graficoConversion.destroy();
    graficoConversion = new Chart(ctx, {
      type: 'line',
      data: { labels: [], datasets: [{ label: 'Conversión', data: [], fill: false }] },
      options: {
        responsive: true,
        animation: false,
        scales: {
          x: { title: { display: true, text: 'Monto (origen)' } },
          y: { title: { display: true, text: 'Resultado (destino)' }, beginAtZero: true }
        }
      }
    });
  } catch (e) {
    console.error('Error inicializando gráfico de conversión:', e);
  }
}

function actualizarGraficoConversion(monto, resultado) {
  if (!graficoConversion) return;
  graficoConversion.data.labels.push(monto);
  graficoConversion.data.datasets[0].data.push(resultado);
  graficoConversion.update();
}

function convertir() {
  try {
    const origen = document.getElementById('origen').value;
    const destino = document.getElementById('destino').value;
    const monto = parseFloat(document.getElementById('monto').value);

    if (!Number.isFinite(monto) || monto <= 0) {
      const msg = 'El monto debe ser mayor que 0';
      if (typeof Swal !== 'undefined') Swal.fire('Monto inválido', msg, 'error');
      else alert(msg);
      return;
    }
    if (!ratesBySymbol[origen] || !ratesBySymbol[destino]) {
      console.warn('Símbolos no encontrados en ratesBySymbol', origen, destino);
      return;
    }

    // Cálculo: (monto * tasaOrigen) / tasaDestino
    const tasaOrigen = ratesBySymbol[origen];
    const tasaDestino = ratesBySymbol[destino];
    const resultado = (monto * tasaOrigen) / tasaDestino;

    // Mostrar
    const out = document.getElementById('resultado');
    if (out) out.textContent = `${monto} ${origen} = ${resultado.toFixed(4)} ${destino}`;

    actualizarGraficoConversion(monto, resultado);

    // Historial segun selección
    const tipo = document.getElementById('tipoHistorial').value;
    const monedaHist = (tipo === 'origen') ? origen : destino;
    mostrarHistorial(monedaHist);

    // Guardar en localStorage
    escribirStorage({ origen, destino, monto });
  } catch (e) {
    console.error('Error en convertir:', e);
  }
}

/* GRÁFICO DE HISTORIAL */
function mostrarHistorial(symbol) {
  try {
    let serie = historialMonedas[symbol];

    if (!serie || !Array.isArray(serie) || serie.length === 0) {
      const years = [];
      for (let y = 2015; y <= 2025; y++) years.push({ year: y, price: 1 });
      serie = years;
    }

    const filtrada = serie.filter((p) => p.price !== null);
    const labels = filtrada.map((p) => p.year);
    const data = filtrada.map((p) => p.price);

    const titulo = document.getElementById('tituloHistorial');
    if (titulo) titulo.textContent = 'Historial de ' + symbol;

    const ctx = document.getElementById('graficoHistorial').getContext('2d');
    if (graficoHistorial) graficoHistorial.destroy();

    graficoHistorial = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets: [{ label: 'Precio', data, fill: false }] },
      options: {
        responsive: true,
        animation: false,
        scales: {
          x: { title: { display: true, text: 'Año' } },
          y: { title: { display: true, text: 'Precio' }, beginAtZero: false }
        }
      }
    });
  } catch (e) {
    console.error('Error dibujando historial:', e);
  }
}

/* LOCALSTORAGE HELPERS*/
function leerStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function escribirStorage(obj) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch (e) {
    console.warn('No se pudo escribir en localStorage:', e);
  }
}

/* INICIALIZACIÓN */
function renderError(msg) {
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML =
    '<div style="padding:1rem;border:1px solid #e74c3c;border-radius:12px;background:#fdecea;color:#c0392b;">' +
      '<strong>Error:</strong> ' + msg +
    '</div>';
}

async function init() {
  try {
    const cryptos = await cargarDatos();

    // Índice para búsquedas rápidas
    ratesBySymbol = {};
    for (let i = 0; i < cryptos.length; i++) {
      ratesBySymbol[cryptos[i].symbol] = cryptos[i].rate;
    }

    crearFormulario(cryptos);

    // Render historial inicial (respetando lo guardado si existe)
    const saved = leerStorage();
    const monedaInicial = saved?.origen || (cryptos[0] && cryptos[0].symbol);
    if (monedaInicial) mostrarHistorial(monedaInicial);
  } catch (e) {
    console.error(e);
    renderError('No se pudo iniciar la app. Revisá la consola (F12 → Console).');
  }
}

// DOM listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
