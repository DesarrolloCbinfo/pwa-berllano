// URLs de los servidores que usa la app.
//
// - API central (.NET): expone /api/RecursosWorker/*, donde vive cat_RecursosWorker.
// - Worker (Node): expone /api/sistema/identidad, /api/biometria/*, /api/impresion/*.
//
// Son servidores distintos: el worker exige X-Worker-Key y devuelve 401
// ("X-Worker-Key invalida o ausente") en los endpoints que no le pertenecen,
// por eso conviene tener las URLs en un solo lugar y no hardcodearlas.
//
// Se pueden sobreescribir por entorno (.env) para no editar codigo al
// alternar entre local y produccion:
//   VITE_API_CENTRAL_URL=http://127.0.0.1:8079/
//   VITE_WORKER_BASE_URL=http://127.0.0.1:5000/

const quitarBarraFinal = (url: string): string =>
  url.endsWith("/") ? url.slice(0, -1) : url;

export const API_CENTRAL_BASE_URL = quitarBarraFinal(
  import.meta.env.VITE_API_CENTRAL_URL ?? "http://127.0.0.1:8079"
);

export const WORKER_BASE_URL = quitarBarraFinal(
  import.meta.env.VITE_WORKER_BASE_URL ?? "http://127.0.0.1:5000"
);
