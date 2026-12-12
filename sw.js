/*  Il service worker della pagina di registrazione.
 *
 *  A COSA SERVE, in una riga: far funzionare la pagina SENZA RETE.
 *
 *  Il volontario inquadra il QR quando arriva al campo base, dove il
 *  campo telefonico spesso non c'e'. Senza questo file la pagina si
 *  apre solo finche' il telefono raggiunge il server (o GitHub); con
 *  questo, la prima apertura mette da parte tutto il necessario e le
 *  volte successive la pagina si apre anche in mezzo a un bosco.
 *
 *  E SU ANDROID SERVE ANCHE PER INSTALLARLA: Chrome non propone
 *  "Aggiungi a schermata Home" a una pagina senza service worker.
 *  Misurato il 9 dicembre 2026: la pagina non ne registrava nessuno
 *  (sw_registrati = 0), l'evento beforeinstallprompt non scattava mai,
 *  e si cadeva sempre sulle istruzioni manuali.
 *
 *  SU iPHONE non cambia l'installazione, che resta manuale dal menu
 *  Condividi (Safari non ha il prompt automatico e non c'e' modo di
 *  provocarlo), ma fa funzionare la pagina offline anche li'.
 *
 *  QUANDO SI AGGIORNA LA PAGINA: cambiare VERSIONE qui sotto, se no i
 *  telefoni che l'hanno gia' aperta continuano a mostrare la copia
 *  vecchia. E' l'unica manutenzione che questo file richiede.
 */

const VERSIONE = 'sargest-registrazione-v3';

/*  I file da tenere da parte. Percorsi RELATIVI: lo stesso file deve
 *  valere sia servito da SARGest sotto /register/ sia da GitHub Pages
 *  sotto la radice del sito.
 */
const DA_CONSERVARE = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

/*  Installazione: si scarica tutto una volta sola.
 *
 *  Ogni file si chiede per conto suo invece che con addAll(): cosi' se
 *  UNO manca (un'icona non ancora pubblicata, per dire) il service
 *  worker si installa lo stesso e la pagina funziona offline, invece
 *  di fallire in blocco e lasciare l'utente senza niente.
 */
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSIONE).then((deposito) =>
      Promise.all(
        DA_CONSERVARE.map((via) =>
          deposito.add(new Request(via, { cache: 'reload' })).catch(() => {
            // un file che non c'e' non deve impedire tutto il resto
          })
        )
      )
    ).then(() => self.skipWaiting())
  );
});

/*  Attivazione: si buttano i depositi delle versioni vecchie. */
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomi) => Promise.all(
        nomi.filter((n) => n !== VERSIONE).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

/*  Ogni richiesta: prima la rete, e se non c'e' quello che si ha.
 *
 *  L'ordine conta ed e' una scelta. Partendo dal deposito la pagina si
 *  aprirebbe piu' in fretta, ma un volontario che ha la rete si
 *  ritroverebbe la versione vecchia dopo un aggiornamento, senza
 *  saperlo. Qui chi ha campo vede sempre l'ultima, e chi non ce l'ha
 *  vede comunque qualcosa.
 */
self.addEventListener('fetch', (evento) => {
  const richiesta = evento.request;

  // Solo le letture, e solo quelle di questa pagina.
  if (richiesta.method !== 'GET') return;
  const indirizzo = new URL(richiesta.url);
  if (indirizzo.origin !== self.location.origin) return;

  evento.respondWith(
    fetch(richiesta)
      .then((risposta) => {
        // Si conserva una copia di cio' che e' arrivato bene.
        if (risposta && risposta.ok && risposta.type === 'basic') {
          const copia = risposta.clone();
          caches.open(VERSIONE).then((d) => d.put(richiesta, copia));
        }
        return risposta;
      })
      .catch(() =>
        caches.match(richiesta).then((conservata) => {
          if (conservata) return conservata;
          // Una navigazione senza rete e senza copia esatta: si da'
          // comunque la pagina, che e' cio' che l'utente sta cercando.
          if (richiesta.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return Response.error();
        })
      )
  );
});
