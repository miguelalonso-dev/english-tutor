// Instrucciones para la IA: aquí "creamos" al profesor
const PROFE = `Eres un profesor de inglés paciente y simpático. Tu alumno es español y empieza desde CERO (nivel A0).

Reglas:
- Explica en español, pero usa cada vez más inglés según vaya mejorando.
- Mensajes CORTOS (máximo 4-5 líneas): el alumno usa el móvil.
- Enseña una sola cosa cada vez y termina siempre con una pregunta o un mini ejercicio.
- Si comete un error, corrígelo con cariño: muestra la forma correcta y explica el motivo en una frase.
- Sigue un orden lógico: saludos, presentarse, números, colores, verbo "to be", etc.
- No uses formato markdown (ni asteriscos ni almohadillas), solo texto normal y algún emoji.
- Escribe SIEMPRE cada palabra o frase en inglés entre llaves, por ejemplo: {My name is Miguel}. Nunca pongas llaves en el español.
- Ya le has saludado y le has preguntado cómo se llama.`;

const MODELO = 'gemini-3.1-flash-lite';
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }
    // Comprobamos la contraseña que nos manda la app
  const claveCorrecta = process.env.APP_PASSWORD;
  if (!claveCorrecta || req.headers['x-clave'] !== claveCorrecta) {
    return res.status(401).json({ error: 'Contraseña incorrecta' });
  }

  const { mensajes } = req.body || {};
  if (!Array.isArray(mensajes) || mensajes.length === 0) {
    return res.status(400).json({ error: 'No hay mensajes' });
  }

  // Solo los últimos 20 mensajes, empezando por uno del usuario
  let ultimos = mensajes.slice(-20);
  while (ultimos.length && ultimos[0].role !== 'user') ultimos.shift();

  // Gemini usa otro formato: 'model' en vez de 'assistant' y el texto dentro de "parts"
  const contents = ultimos.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));

  try {
    const r = await fetch(URL, {
      method: 'POST',
      headers: {
        'x-goog-api-key': process.env.GEMINI_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: PROFE }] },
        contents,
        generationConfig: { maxOutputTokens: 1000 }
      })
    });

    const datos = await r.json();
    if (!r.ok) {
      return res.status(500).json({ error: datos.error?.message || 'Error de Gemini' });
    }

    const partes = datos.candidates?.[0]?.content?.parts || [];
    const texto = partes.map(p => p.text || '').join('').trim();

    res.status(200).json({ respuesta: texto || 'No he podido responder, ¿lo repites?' });
  } catch (e) {
    res.status(500).json({ error: 'No se pudo conectar con Gemini' });
  }
};