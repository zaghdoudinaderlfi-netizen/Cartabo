// Relais entre une page de la bibliothèque (cadre isolé, origine opaque) et
// le lecteur Cartabo qui l'affiche. Les outils de Nadtech appellent
// fetch('/api/progression'), fetch('/api/comptes-rendus'),
// fetch('/api/cours-feedback') : dans le cadre, ces appels partiraient sans
// session. Le script ci-dessous les remplace par un message au lecteur
// (postMessage), qui vérifie d'où vient le message, valide la demande (voir
// pont-regles.ts) et répond. Les outils de Nadtech restent tels quels.
import type { LanguePage } from "./catalogue-regles";

export const ROUTES_RELAYEES = ["/api/progression", "/api/comptes-rendus", "/api/cours-feedback", "/api/cartabo/difficulte", "/api/tuteur-ia"] as const;

const TEXTES_RELAIS = {
  fr: { horsCartabo: "Ouvre ce devoir dans Cartabo pour enregistrer ton travail.", sansReponse: "Pas de réponse de Cartabo. Réessaie." },
  ar: { horsCartabo: "افتح هذا الواجب في Cartabo لحفظ عملك.", sansReponse: "لا ردّ من Cartabo. أعد المحاولة." },
} as const;

/** Script placé en tête de la page d'un élève, avant tout autre (après le remplaçant de localStorage). */
export const scriptRelais = (langue: LanguePage) => `<script>(function(){
  var ROUTES = ${JSON.stringify(ROUTES_RELAYEES)};
  var attente = {};
  var suivant = 0;
  function reponse(status, corps){
    return new Response(JSON.stringify(corps || {}), { status: status, headers: { 'Content-Type': 'application/json' } });
  }
  window.addEventListener('message', function(e){
    if (e.source !== window.parent) return;
    var d = e.data;
    if (!d || d.type !== 'cartabo-api-reponse' || !attente[d.id]) return;
    var fin = attente[d.id];
    delete attente[d.id];
    fin(reponse(d.status || 200, d.corps));
  });
  var fetchOrigine = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function(entree, init){
    var url = typeof entree === 'string' ? entree : (entree && entree.url) || '';
    var chemin = String(url).replace(/^[a-z]+:\\/\\/[^/]+/i, '').split('?')[0];
    if (ROUTES.indexOf(chemin) === -1) return fetchOrigine ? fetchOrigine(entree, init) : Promise.reject(new Error('fetch'));
    if (window.parent === window) return Promise.resolve(reponse(503, { error: ${JSON.stringify(TEXTES_RELAIS[langue].horsCartabo)} }));
    var corps = init && init.body;
    var donnees = null;
    if (typeof corps === 'string') { try { donnees = JSON.parse(corps); } catch (_) {} }
    else if (typeof FormData !== 'undefined' && corps instanceof FormData) { donnees = {}; corps.forEach(function(v, k){ donnees[k] = v; }); }
    return new Promise(function(fin){
      var id = ++suivant;
      attente[id] = fin;
      window.parent.postMessage({ type: 'cartabo-api', id: id, chemin: chemin, donnees: donnees }, '*');
      setTimeout(function(){ if (attente[id]) { delete attente[id]; fin(reponse(504, { error: ${JSON.stringify(TEXTES_RELAIS[langue].sansReponse)} })); } }, 120000);
    });
  };
})();</script>
`;

const TEXTES_DIFFICULTE = {
  fr: { marquer: "😕 Je n'ai pas compris cette partie", marquee: "✓ Signalé à l'enseignant : pas compris (annuler)" },
  ar: { marquer: "😕 لم أفهم هذا الجزء", marquee: "✓ أُبلغ الأستاذ: لم أفهم (إلغاء)" },
} as const;

/**
 * Bouton « Je n'ai pas compris cette partie » à la fin de chaque partie
 * (<section> avec un titre) : l'enseignant voit les noms dans la rubrique
 * « Difficultés » du devoir. La partie est désignée par son numéro et son titre.
 */
export function injecterDifficultes(html: string, marquees: string[], langue: LanguePage): string {
  const fin = html.lastIndexOf("</body>");
  if (fin === -1) return html;
  const t = TEXTES_DIFFICULTE[langue];
  const script = `
<style id="cartabo-difficulte-style">
  .cartabo-difficulte { display: block; margin: 14px 0 4px; padding: 8px 14px; min-height: 44px; border-radius: 10px; border: 1px solid #DCE8E0; background: rgba(31,77,58,.12); color: inherit; font: 600 14px system-ui, sans-serif; cursor: pointer; }
  .cartabo-difficulte[aria-pressed="true"] { background: #1F4D3A; color: #fff; border-color: #1F4D3A; }
  @media print { .cartabo-difficulte { display: none !important; } }
</style>
<script>(function(){
  var MARQUEES = ${JSON.stringify(marquees).replace(/</g, "\\u003c")};
  var TEXTES = ${JSON.stringify(t)};
  function partie(section, i){
    var h = section.querySelector('h2, h3');
    var titre = h ? h.textContent.replace(/\\s+/g, ' ').trim() : '';
    return ((i + 1) + '. ' + titre).slice(0, 150);
  }
  function installer(){
    var sections = Array.prototype.filter.call(document.querySelectorAll('section'), function(s){
      return !(s.id || '').match(/^lfi-|^cartabo-/) && !s.parentElement.closest('section') && s.querySelector('h2, h3');
    });
    sections.forEach(function(section, i){
      var cle = partie(section, i);
      var bouton = document.createElement('button');
      bouton.type = 'button';
      bouton.className = 'cartabo-difficulte';
      function maj(actif){ bouton.setAttribute('aria-pressed', actif ? 'true' : 'false'); bouton.textContent = actif ? TEXTES.marquee : TEXTES.marquer; }
      maj(MARQUEES.indexOf(cle) !== -1);
      bouton.addEventListener('click', function(){
        var actif = bouton.getAttribute('aria-pressed') !== 'true';
        bouton.disabled = true;
        fetch('/api/cartabo/difficulte', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ partie: cle, actif: actif }) })
          .then(function(r){ if (r.ok) maj(actif); })
          .catch(function(){})
          .then(function(){ bouton.disabled = false; });
      });
      section.appendChild(bouton);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installer);
  else installer();
})();</script>
`;
  return html.slice(0, fin) + script + html.slice(fin);
}
