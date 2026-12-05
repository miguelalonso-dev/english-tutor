// 1. Cogemos los elementos del HTML por su id
const chat = document.getElementById('chat');
const formulario = document.getElementById('formulario');
const entrada = document.getElementById('entrada');
const btnEnviar = document.getElementById('btn-enviar');

// 2. Aquí guardamos toda la conversación
let historial = [];

// 3. Función que crea una burbuja de mensaje en pantalla
function pintarMensaje(texto, quien) {
  const div = document.createElement('div');
  div.classList.add('mensaje', quien);
  div.textContent = texto;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

// 4. Cuando pulsas enviar...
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
    // 5. Enviamos la conversación a nuestro servidor
    const respuesta = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mensajes: historial })
    });
    const datos = await respuesta.json();
    if (!respuesta.ok) throw new Error(datos.error || 'Error desconocido');

    pensando.textContent = datos.respuesta;
    historial.push({ role: 'assistant', content: datos.respuesta });
  } catch (error) {
    pensando.textContent = '⚠️ Error: ' + error.message;
    historial.pop();
  }

  btnEnviar.disabled = false;
  entrada.focus();
});