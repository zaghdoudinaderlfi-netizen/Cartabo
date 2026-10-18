// Habillage Cartabo des outils injectés dans les pages de la bibliothèque :
// couleurs et icônes de Cartabo, textes en arabe pour une page arabe.
// Ne s'applique qu'à ce que le moteur ajoute (voir avecHabillage dans
// cours-interactif.ts), jamais au contenu de la page elle-même.
import type { LanguePage } from "./catalogue-regles";

const svg = (contenu: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle">${contenu}</svg>`;

// Icônes lucide (celles de Cartabo), en SVG écrit dans une chaîne JS à apostrophes : pas d'apostrophe dedans.
export const ICONES = {
  voix: svg('<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>'),
  calculatrice: svg('<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>'),
  clavier: svg('<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>'),
  micro: svg('<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>'),
  soleil: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'),
  lune: svg('<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>'),
};

// Couleurs des outils Nadtech → couleurs de Cartabo (vert tableau, sauge).
const COULEURS: [RegExp, string][] = [
  [/#1e293b\b/gi, "#1F4D3A"],
  [/#0f172a\b/gi, "#173B2C"],
  [/#334155\b/gi, "#2C6650"],
  [/#38bdf8\b/gi, "#DCE8E0"],
  [/#34d399\b/gi, "#DCE8E0"],
  [/#a78bfa\b/gi, "#DCE8E0"],
  [/#8b5cf6\b/gi, "#1F4D3A"],
  [/rgba\(139,\s*92,\s*246,/g, "rgba(31,77,58,"],
];

// Émojis des boutons → icônes de Cartabo (la page reçoit du HTML, pas du texte).
const ICONES_DES_BOUTONS: [string, string][] = [
  ["bouton.innerHTML = '🔊 Écouter ce cours';", `bouton.innerHTML = '${ICONES.voix} Écouter ce cours';`],
  ["bouton.textContent = '🧮';", `bouton.innerHTML = '${ICONES.calculatrice}';`],
  ["boutonClavier.textContent = '\u2328\uFE0F';", `boutonClavier.innerHTML = '${ICONES.clavier}';`],
  ["bouton.textContent = '🎤 Dicter ma réponse';", `bouton.innerHTML = '${ICONES.micro} Dicter ma réponse';`],
  ["(clair ? '☀️' : '🌙')", `(clair ? '${ICONES.soleil}' : '${ICONES.lune}')`],
];

// Adaptations à Cartabo, dans toutes les langues : déposer depuis la page rend la copie.
const ADAPTATIONS: [string, string][] = [
  [". Tes réponses saisies sur la page sont envoyées avec le dépôt.", ". Tes réponses saisies sur la page sont envoyées avec le dépôt, et ton travail est rendu : tu ne pourras plus le modifier."],
];

// Textes des outils, en arabe. Chaque clé est écrite telle qu'elle figure
// dans le code injecté (avec ses guillemets quand le mot seul est trop court
// pour être sûr) ; tests/cours-html-bibliotheque.test.ts vérifie qu'aucune
// n'est devenue introuvable.
export const TEXTES_AR: [string, string][] = [
  // Outils d'aide
  [`"Outils d'aide"`, `"أدوات المساعدة"`],
  [`'Réduire le texte'`, `'تصغير النص'`],
  [`'Agrandir le texte'`, `'تكبير النص'`],
  [`'🌓 Contraste élevé'`, `'🌓 تباين عالٍ'`],
  [`'🔤 Police dys'`, `'🔤 خطّ لعسر القراءة'`],
  [`'↔ Espacer les lettres'`, `'↔ تباعد الحروف'`],
  [`'▤ Lignes plus courtes'`, `'▤ أسطر أقصر'`],
  [`'▭ Règle de lecture'`, `'▭ مسطرة القراءة'`],
  [`'◎ Mode concentration'`, `'◎ وضع التركيز'`],
  [`'Durée du minuteur'`, `'مدة المؤقّت'`],
  [`'⏱ Lancer le minuteur'`, `'⏱ تشغيل المؤقّت'`],
  [`'⏹ Arrêter le minuteur'`, `'⏹ إيقاف المؤقّت'`],
  [`'Temps restant'`, `'الوقت المتبقّي'`],
  [`"Le temps prévu est écoulé. Tu peux terminer ta phrase, faire une pause ou continuer."`, `"انتهى الوقت المحدّد. يمكنك إكمال جملتك أو أخذ استراحة أو المواصلة."`],
  [`'Sections du cours'`, `'أقسام الدرس'`],
  [`'Section précédente'`, `'القسم السابق'`],
  [`'Aller à une section'`, `'الانتقال إلى قسم'`],
  [`'Suivant ▶'`, `'التالي ◀'`],
  [`: 'Étape';`, `: 'خطوة';`],
  // Consignes découpées
  [`'Étape ' + (indexVisible + 1) + ' sur ' + etapes.length`, `'الخطوة ' + (indexVisible + 1) + ' من ' + etapes.length`],
  [`'Étape suivante →'`, `'الخطوة التالية ←'`],
  // Jour / nuit
  [`'Basculer jour / nuit'`, `'التبديل بين النهار والليل'`],
  [`'Passer en mode nuit'`, `'الوضع الليلي'`],
  [`'Passer en mode jour'`, `'الوضع النهاري'`],
  // PDF
  [`title="Télécharger en PDF" aria-label="Télécharger en PDF"`, `title="تنزيل بصيغة PDF" aria-label="تنزيل بصيغة PDF"`],
  // Lecture à voix haute
  [` Écouter ce cours'`, ` استمع إلى الدرس'`],
  [`'▶️ Lire'`, `'▶️ قراءة'`],
  [`'1x (normal)'`, `'1x (عادي)'`],
  [`"Rien à lire sur cette page."`, `"لا يوجد ما يُقرأ في هذه الصفحة."`],
  [`'⏸️ Pause'`, `'⏸️ إيقاف مؤقّت'`],
  [`'Lecture en cours…'`, `'القراءة جارية…'`],
  [`'▶️ Reprendre'`, `'▶️ استئناف'`],
  [`'En pause.'`, `'متوقّف مؤقّتًا.'`],
  [`v.lang.indexOf('fr') === 0`, `v.lang.indexOf('ar') === 0`],
  [`utterance.lang = 'fr-FR';`, `utterance.lang = 'ar';`],
  // Dictée
  [` Dicter ma réponse'`, ` إملاء إجابتي'`],
  [`'⏹ Arrêter la dictée'`, `'⏹ إيقاف الإملاء'`],
  [`reco.lang = 'fr-FR';`, `reco.lang = 'ar-TN';`],
  // Calculatrice et clavier
  [`'Calculatrice'`, `'الآلة الحاسبة'`],
  [`'Erreur'`, `'خطأ'`],
  [`"Clique d'abord dans une zone de réponse ou de code."`, `"انقر أولًا في خانة إجابة أو خانة برمجة."`],
  [`'Insère dans la zone sélectionnée.'`, `'يُدرج في الخانة المحدّدة.'`],
  [`' — glisse pour déplacer'`, `' — اسحب لتحريكه'`],
  [`'Clavier de caractères spéciaux'`, `'لوحة الرموز الخاصة'`],
  [`"Clique dans une zone de réponse, puis sur un caractère."`, `"انقر في خانة إجابة، ثم على رمز."`],
  [`'Majuscules'`, `'أحرف كبيرة'`],
  [`'Effacer'`, `'مسح'`],
  [`'Retour à la ligne'`, `'سطر جديد'`],
  [`'Tabulation (4 espaces)'`, `'مسافة جدولة (4 مسافات)'`],
  [`'Clavier'`, `'لوحة المفاتيح'`],
  [`'Fermer'`, `'إغلاق'`],
  [`['Maths', [`, `['رياضيات', [`],
  [`['Sciences', [`, `['علوم', [`],
  // Dépôt du compte rendu
  [`📤 Déposer ton compte-rendu`, `📤 إيداع تقريرك`],
  [`🔒 Connecte-toi avec ton compte élève pour déposer ton compte-rendu.`, `🔒 سجّل الدخول بحساب التلميذ لإيداع تقريرك.`],
  [`Tu déposes en tant que `, `تودع باسم `],
  [`. Tes réponses saisies sur la page sont envoyées avec le dépôt, et ton travail est rendu : tu ne pourras plus le modifier.`, `. تُرسَل إجاباتك المكتوبة في الصفحة مع الإيداع، ويُسلَّم عملك: لن تستطيع تعديله بعد ذلك.`],
  [`Vous avez travaillé en groupe ? Cherche tes camarades (3 maximum) :`, `هل عملتم ضمن مجموعة؟ ابحث عن زملائك (3 على الأكثر):`],
  [`Nom d'un camarade de la classe...`, `اسم زميل من القسم...`],
  [`Joindre un fichier (optionnel — document, image...) :`, `إرفاق ملف (اختياري — مستند، صورة...):`],
  [`📤 Déposer mon compte-rendu`, `📤 إيداع تقريري`],
  [`|| 'Réponse',`, `|| 'إجابة',`],
  [`'Retirer ' + c.nom`, `'إزالة ' + c.nom`],
  [`'Maximum de ' + MAX_COEQUIPIERS + ' camarade(s) atteint'`, `'بلغت الحدّ الأقصى: ' + MAX_COEQUIPIERS + ' زملاء'`],
  [`'✅ Compte-rendu déposé !'`, `'✅ تم إيداع التقرير!'`],
  [`'Le dépôt a échoué.'`, `'فشل الإيداع.'`],
  [`Impossible de contacter le serveur.`, `تعذّر الاتصال بالخادم.`],
  [`⏰ Le délai de dépôt est dépassé.`, `⏰ انتهى أجل الإيداع.`],
  // Avis et sauvegarde
  [`Ce cours t'a aidé ?`, `هل ساعدك هذا الدرس؟`],
  [`😊 J'ai aimé`, `😊 أعجبني`],
  [`😕 Pas compris`, `😕 لم أفهم`],
  [`'Merci pour ton retour 😊'`, `'شكرًا على رأيك 😊'`],
  [`'Merci pour ton retour, on regardera ça 😕'`, `'شكرًا على رأيك، سننظر في الأمر 😕'`],
  [`"Une erreur est survenue."`, `"حدث خطأ."`],
  [`'Sauvegardé ✓'`, `'تم الحفظ ✓'`],
  // Tuteur IA
  [`Tuteur — `, `المرشد — `],
  [`aria-label="Fermer le tuteur"`, `aria-label="إغلاق المرشد"`],
  [`placeholder="Pose ta question..."`, `placeholder="اطرح سؤالك..."`],
  [`>Envoyer</button>`, `>إرسال</button>`],
  [`'Limite du jour atteinte — reviens demain 🙂'`, `'بلغت حدّ اليوم — عد غدًا 🙂'`],
  [`restantes + ' question' + (restantes > 1 ? 's' : '') + ' restante' + (restantes > 1 ? 's' : '') + ' aujourd\\'hui'`, `'الأسئلة المتبقية اليوم: ' + restantes`],
  [`'Bravo ! 🎉 Reviens quand tu veux si tu as une autre question.'`, `'أحسنت! 🎉 عد متى شئت إن كان لديك سؤال آخر.'`],
  [`"🦉 Besoin d'un coup de pouce ?"`, `"🦉 تحتاج إلى مساعدة؟"`],
  [`✅ J'ai compris, merci !`, `✅ فهمت، شكرًا!`],
  // Copier-coller, droits, corrections masquées
  [`"Le copier-coller est désactivé ici — tape ton code toi-même 🙂"`, `"النسخ واللصق معطّل هنا — اكتب بنفسك 🙂"`],
  [`Tous droits réservés`, `جميع الحقوق محفوظة`],
  [`🔒 Réponse masquée par le professeur.`, `🔒 أخفى الأستاذ الإجابة.`],
];

/** Habille un morceau injecté : couleurs et icônes toujours, textes arabes pour une page arabe. */
export function habiller(contenu: string, langue: LanguePage): string {
  let resultat = contenu;
  for (const [avant, apres] of ICONES_DES_BOUTONS) resultat = resultat.split(avant).join(apres);
  for (const [avant, apres] of ADAPTATIONS) resultat = resultat.split(avant).join(apres);
  for (const [motif, couleur] of COULEURS) resultat = resultat.replace(motif, couleur);
  if (langue === "ar") for (const [fr, ar] of TEXTES_AR) resultat = resultat.split(fr).join(ar);
  return resultat;
}
