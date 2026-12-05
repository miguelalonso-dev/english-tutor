// 1. Cogemos los elementos del HTML por su id
const chat = document.getElementById('chat');
const formulario = document.getElementById('formulario');
const entrada = document.getElementById('entrada');
const btnEnviar = document.getElementById('btn-enviar');

// 2. Aquí guardamos toda la conversación
let historial = [];

// Al abrir la app, recuperamos la conversación guardada (si la hay)
try {
  historial = JSON.parse(localStorage.getItem('historial')) || [];
} catch {
  historial = [];
}

// Guarda la conversación en la memoria del navegador
function guardar() {
  try {
    localStorage.setItem('historial', JSON.stringify(historial));
  } catch {
    // si no se puede guardar, no pasa nada: la app sigue funcionando
  }
}

// Volvemos a pintar los mensajes guardados en pantalla
for (const m of historial) {
  pintarMensaje(m.content, m.role === 'user' ? 'alumno' : 'profe');
}

// 3. Divide el texto en trozos: lo que va entre {llaves} es inglés
//    "Di {Hello} así" → [ "Di ", "Hello" (inglés), " así" ]
function trocear(texto) {
  return texto
    .split(/(\{[^}]*\})/)
    .filter(t => t !== '')
    .map(t => {
      if (t.startsWith('{') && t.endsWith('}')) {
        return { texto: t.slice(1, -1), ingles: true };
      }
      return { texto: t, ingles: false };
    });
}

// 4. Escribe el texto dentro de una burbuja, con el inglés resaltado
function escribir(div, texto) {
  div.textContent = '';
  for (const trozo of trocear(texto)) {
    if (trozo.ingles) {
      const span = document.createElement('span');
      span.classList.add('ingles');
      span.textContent = trozo.texto;
      div.appendChild(span);
    } else {
      div.appendChild(document.createTextNode(trozo.texto));
    }
  }
}

// 5. Crea una burbuja de mensaje nueva en pantalla
function pintarMensaje(texto, quien) {
  const div = document.createElement('div');
  div.classList.add('mensaje', quien);
  escribir(div, texto);
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

// 6. Lee el texto en voz alta: el español con voz española y el inglés con voz inglesa
function hablar(texto) {
  if (!('speechSynthesis' in window)) return;   // si el navegador no sabe hablar, no hace nada
  speechSynthesis.cancel();                     // corta lo que estuviera diciendo antes

  for (const trozo of trocear(texto)) {
    // quitamos los emojis para que no los lea en voz alta
    const limpio = trozo.texto.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
    if (!limpio) continue;

    const voz = new SpeechSynthesisUtterance(limpio);
    voz.lang = trozo.ingles ? 'en-GB' : 'es-ES';
    voz.rate = trozo.ingles ? 0.85 : 1;          // el inglés un poco más despacio
    speechSynthesis.speak(voz);                  // se van diciendo en orden, uno detrás de otro
  }
}

// 6b. Pide la contraseña la primera vez y la recuerda
function obtenerClave() {
  let clave = localStorage.getItem('clave');
  if (!clave) {
    clave = prompt('🔒 Escribe la contraseña de la app:');
    if (clave) localStorage.setItem('clave', clave);
  }
  return clave || '';
}

// 7. Cuando pulsas enviar...
formulario.addEventListener('submit', async (e) => {
  e.preventDefault();
  const texto = entrada.value.trim();
  if (!texto) return;

  pintarMensaje(texto, 'alumno');
  historial.push({ role: 'user', content: texto });
  entrada.value = '';
  btnEnviar.disabled = true;

  const pensando = pintarMensaje('...', 'profe');

  try {
    const respuesta = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-clave': obtenerClave() },
      body: JSON.stringify({ mensajes: historial })
    });
    const datos = await respuesta.json();
    if (respuesta.status === 401) localStorage.removeItem('clave');
    if (!respuesta.ok) throw new Error(datos.error || 'Error desconocido');

    escribir(pensando, datos.respuesta);   // lo muestra con el inglés resaltado
    hablar(datos.respuesta);               // ¡y lo dice en voz alta!
    historial.push({ role: 'assistant', content: datos.respuesta });
    guardar();
  } catch (error) {
    pensando.textContent = '⚠️ Error: ' + error.message;
    historial.pop();
  }

  btnEnviar.disabled = false;
  entrada.focus();
});

// 8. MICRÓFONO: convierte tu voz en texto
const btnMicro = document.getElementById('btn-micro');
const btnIdioma = document.getElementById('btn-idioma');

// Chrome y Safari lo llaman distinto, así que probamos los dos nombres
const Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;

// Botón EN/ES: cambia el idioma en el que vas a hablar
let idioma = 'en-US';
btnIdioma.addEventListener('click', () => {
  idioma = idioma === 'en-US' ? 'es-ES' : 'en-US';
  btnIdioma.textContent = idioma === 'en-US' ? 'EN' : 'ES';
});

if (!Reconocimiento) {
  // Si el navegador no tiene reconocimiento de voz, avisamos
  btnMicro.addEventListener('click', () => {
    alert('Tu navegador no permite hablar por micrófono. Prueba con Google Chrome.');
  });
} else {
  const micro = new Reconocimiento();
  micro.interimResults = false;   // solo queremos el resultado final
  let escuchando = false;

  btnMicro.addEventListener('click', () => {
    if (escuchando) {             // si ya escucha, al pulsar otra vez para
      micro.stop();
      return;
    }
    speechSynthesis.cancel();     // el profe se calla para no escucharse a sí mismo
    micro.lang = idioma;
    micro.start();
  });

  micro.addEventListener('start', () => {
    escuchando = true;
    btnMicro.classList.add('grabando');
  });

  micro.addEventListener('end', () => {
    escuchando = false;
    btnMicro.classList.remove('grabando');
  });

  // Cuando termina de entenderte, escribe el texto y lo envía solo
   micro.addEventListener('result', (e) => {
    let texto = e.results[0][0].transcript.trim();

    // Primera letra en mayúscula
    texto = texto.charAt(0).toUpperCase() + texto.slice(1);

    // En inglés, la "i" suelta siempre es "I" (I have, I'm...)
    if (idioma === 'en-US') {
      texto = texto.replace(/\bi\b/g, 'I');
    }
    
    // Si empieza por una palabra de pregunta, añadimos los signos ¿?
    const palabrasPregunta = idioma === 'en-US'
      ? ['what', 'where', 'when', 'who', 'why', 'how', 'which', 'do', 'does', 'did',
         'is', 'are', 'am', 'was', 'were', 'can', 'could', 'would', 'will', 'should', 'have', 'has']
      : ['qué', 'dónde', 'cuándo', 'quién', 'por qué', 'cómo', 'cuál', 'cuánto', 'cuánta',
         'cuántos', 'cuántas', 'puedes', 'podrías', 'me puedes', 'sabes'];

    const enMinusculas = texto.toLowerCase();
    const esPregunta = palabrasPregunta.some(p => enMinusculas.startsWith(p + ' '));

    if (esPregunta && !/[?.!]$/.test(texto)) {
      texto = idioma === 'en-US' ? texto + '?' : '¿' + texto + '?';
    }

    entrada.value = texto;
    formulario.requestSubmit();
  });

  micro.addEventListener('error', (e) => {
    if (e.error === 'not-allowed') {
      alert('Tienes que dar permiso para usar el micrófono.');
    }
  });
}

// 9. Registramos el service worker para poder instalar la app en el móvil
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
}