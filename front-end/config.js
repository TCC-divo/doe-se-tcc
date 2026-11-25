// Usa a API local durante o desenvolvimento e a API hospedada no Render no site publicado.
const hostAtual = window.location.hostname;
const ambienteLocal = hostAtual === "localhost" || hostAtual === "127.0.0.1";

window.DOE_SE_API = ambienteLocal
    ? "http://localhost:3000"
    : "https://doe-se-api.onrender.com";
