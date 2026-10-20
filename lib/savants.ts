// « Figure du jour » des couvertures enseignant : une personnalité (savant,
// chercheur, artiste…) ou une expérience célèbre de la matière, avec sa photo
// et un court texte en français et en arabe. Choisie selon le jour (jour de
// Tunis), comme l'image de la couverture. Module pur : tests/couvertures.test.ts.
//
// Photos : public/savants/<id>.webp. Les fichiers actuels sont PROVISOIRES
// (médaillon aux initiales, scripts/generer-savants.py) ; les vraies photos
// (portraits du domaine public, ou sous licence CC BY avec crédit) se déposent
// sous le même nom — voir public/savants/LISEZ-MOI.md.
import { numeroDuJour, THEMES, type ThemeCouverture } from "./couvertures";

type Texte = { fr: string; ar: string };
export type Savant = {
  id: string;
  sorte: "personne" | "experience";
  nom: Texte;
  /** Dates ou époque (« 1867-1934 », « 1851 »). */
  dates: string;
  texte: Texte;
  /** Initiales du médaillon provisoire. */
  initiales: string;
};

const s = (id: string, sorte: Savant["sorte"], nomFr: string, nomAr: string, dates: string, initiales: string, fr: string, ar: string): Savant => ({ id, sorte, nom: { fr: nomFr, ar: nomAr }, dates, initiales, texte: { fr, ar } });

export const SAVANTS: Record<ThemeCouverture, Savant[]> = {
  maths: [
    s("al-khwarizmi", "personne", "Al-Khwârizmî", "الخوارزمي", "vers 780-850", "AK", "Savant de Bagdad. Son traité « al-jabr » a donné son nom à l'algèbre, et son nom au mot « algorithme ».", "عالم من بغداد. أعطى كتابه « الجبر » اسمه لعلم الجبر، وأعطى اسمُه كلمةَ « خوارزمية »."),
    s("hypatie", "personne", "Hypatie d'Alexandrie", "هيباتيا الإسكندرية", "vers 360-415", "HA", "Mathématicienne et astronome d'Alexandrie ; elle enseignait la géométrie et commentait les grands traités de son temps.", "عالمة رياضيات وفلك من الإسكندرية، درّست الهندسة وشرحت كبرى مؤلّفات عصرها."),
    s("eratosthene", "experience", "La Terre mesurée avec des ombres", "قياس الأرض بالظلال", "vers 240 av. J.-C.", "ÉR", "Ératosthène compare l'ombre d'un bâton à Alexandrie et à Syène, le même jour à midi : il en déduit la circonférence de la Terre.", "قارن إراتوستينس ظلّ عصا في الإسكندرية وأسوان في اليوم نفسه عند الظهر، فاستنتج محيط الأرض."),
  ],
  "physique-chimie": [
    s("ibn-al-haytham", "personne", "Ibn al-Haytham", "ابن الهيثم", "965-1040", "IH", "Dans son « Livre de l'optique », il montre que la vision vient de la lumière qui entre dans l'œil, et il étudie la chambre noire.", "بيّن في « كتاب المناظر » أنّ الرؤية تحدث بالضوء الداخل إلى العين، ودرس الغرفة المظلمة."),
    s("marie-curie", "personne", "Marie Curie", "ماري كوري", "1867-1934", "MC", "Pionnière de la radioactivité, première femme prix Nobel, et seule personne récompensée dans deux sciences : physique (1903) et chimie (1911).", "رائدة في دراسة النشاط الإشعاعي، وأوّل امرأة تنال جائزة نوبل، والوحيدة التي نالتها في علمين: الفيزياء (1903) والكيمياء (1911)."),
    s("pendule-foucault", "experience", "Le pendule de Foucault", "نوّاس فوكو", "1851", "PF", "À Paris, Léon Foucault suspend un long pendule : son plan d'oscillation tourne lentement, preuve que la Terre tourne sur elle-même.", "علّق ليون فوكو في باريس نوّاسًا طويلًا: يدور مستوى تأرجحه ببطء، دليلًا على دوران الأرض حول نفسها."),
  ],
  svt: [
    s("charles-nicolle", "personne", "Charles Nicolle", "شارل نيكول", "1866-1936", "CN", "Directeur de l'Institut Pasteur de Tunis, il découvre que le pou transmet le typhus : prix Nobel de médecine 1928.", "مدير معهد باستور بتونس، اكتشف أنّ القمل ينقل التيفوس، فنال جائزة نوبل في الطبّ سنة 1928."),
    s("ibn-al-nafis", "personne", "Ibn al-Nafîs", "ابن النفيس", "1213-1288", "IN", "Médecin de Damas et du Caire, il décrit le premier la circulation du sang entre le cœur et les poumons.", "طبيب من دمشق والقاهرة، كان أوّل من وصف الدورة الدموية بين القلب والرئتين."),
    s("pasteur", "personne", "Louis Pasteur", "لويس باستور", "1822-1895", "LP", "Il montre le rôle des microbes, invente la pasteurisation et, en 1885, le vaccin contre la rage.", "بيّن دور الجراثيم، وابتكر البسترة، ثمّ لقاح داء الكلب سنة 1885."),
  ],
  technologie: [
    s("al-jazari", "personne", "Al-Jazari", "الجزري", "1136-1206", "AJ", "Ingénieur de Diyarbakır, il décrit dans son livre des dizaines de machines : horloges, pompes et automates.", "مهندس من ديار بكر، وصف في كتابه عشرات الآلات: ساعات ومضخّات ودُمى متحرّكة."),
    s("tesla", "personne", "Nikola Tesla", "نيكولا تسلا", "1856-1943", "NT", "Inventeur du moteur à courant alternatif : le courant qui arrive aujourd'hui dans nos prises.", "مخترع المحرّك بالتيار المتناوب، وهو التيار الذي يصل اليوم إلى مآخذنا الكهربائية."),
    s("wright", "experience", "Le premier vol motorisé", "أوّل طيران بمحرّك", "1903", "FW", "Le 17 décembre 1903, l'avion des frères Wright vole 12 secondes : c'est le premier vol d'un avion à moteur piloté.", "في 17 ديسمبر 1903 طارت طائرة الأخوين رايت 12 ثانية: إنّه أوّل طيران لطائرة بمحرّك يقودها إنسان."),
  ],
  informatique: [
    s("ada-lovelace", "personne", "Ada Lovelace", "آدا لوفلايس", "1815-1852", "AL", "Elle écrit pour la machine de Babbage ce que l'on considère comme le premier programme informatique.", "كتبت لآلة باباج ما يُعدّ أوّل برنامج حاسوبي."),
    s("alan-turing", "personne", "Alan Turing", "آلان تورينغ", "1912-1954", "AT", "Il invente la « machine de Turing », modèle de tout ordinateur, et aide à déchiffrer les messages Enigma.", "ابتكر « آلة تورينغ » التي هي نموذج كلّ حاسوب، وساهم في فكّ رسائل « إنيغما »."),
    s("grace-hopper", "personne", "Grace Hopper", "غريس هوبر", "1906-1992", "GH", "Pionnière de la programmation, elle crée l'un des premiers compilateurs : traduire un langage proche de l'anglais en instructions machine.", "رائدة في البرمجة، صمّمت من أوائل المترجمات: تحويل لغة قريبة من الإنجليزية إلى تعليمات الآلة."),
  ],
  francais: [
    s("victor-hugo", "personne", "Victor Hugo", "فيكتور هوغو", "1802-1885", "VH", "Poète, dramaturge et romancier : « Les Misérables » (1862) et « Notre-Dame de Paris » (1831).", "شاعر وكاتب مسرحي وروائي: « البؤساء » (1862) و« أحدب نوتردام » (1831)."),
    s("moliere", "personne", "Molière", "موليير", "1622-1673", "MO", "Auteur et comédien, il fait rire en peignant les travers des hommes : « L'Avare », « Le Malade imaginaire ».", "كاتب وممثّل أضحك جمهوره بتصوير عيوب الناس: « البخيل » و« المريض الوهمي »."),
    s("albert-memmi", "personne", "Albert Memmi", "ألبير ميمي", "1920-2020", "AM", "Écrivain né à Tunis ; son premier roman, « La Statue de sel » (1953), raconte une jeunesse tunisoise.", "كاتب وُلد بتونس، تروي روايته الأولى « تمثال الملح » (1953) شبابًا في تونس العاصمة."),
  ],
  arabe: [
    s("chebbi", "personne", "Abou el Kacem Chebbi", "أبو القاسم الشابي", "1909-1934", "AC", "Poète de Tozeur ; des vers de son poème « La volonté de vivre » figurent dans l'hymne national tunisien.", "شاعر من توزر، ترد أبيات من قصيدته « إرادة الحياة » في النشيد الوطني التونسي."),
    s("ibn-khaldoun", "personne", "Ibn Khaldoun", "ابن خلدون", "1332-1406", "IK", "Né à Tunis, historien et penseur ; sa « Muqaddima » étudie comment naissent et déclinent les sociétés.", "مؤرّخ ومفكّر وُلد بتونس، تدرس « مقدّمته » كيف تنشأ المجتمعات وتضعف."),
    s("al-mutanabbi", "personne", "Al-Mutanabbî", "المتنبّي", "915-965", "MU", "L'un des plus grands poètes de langue arabe ; beaucoup de ses vers sont devenus des proverbes.", "من أعظم شعراء العربية، صارت كثير من أبياته أمثالًا."),
  ],
  anglais: [
    s("shakespeare", "personne", "William Shakespeare", "وليام شكسبير", "1564-1616", "WS", "Poète et dramaturge anglais : « Roméo et Juliette », « Hamlet » ; il a enrichi l'anglais de centaines de mots.", "شاعر وكاتب مسرحي إنجليزي: « روميو وجولييت » و« هاملت »، أثرى الإنجليزية بمئات الكلمات."),
    s("jane-austen", "personne", "Jane Austen", "جين أوستن", "1775-1817", "JA", "Romancière anglaise : « Orgueil et Préjugés » (1813) est lu dans le monde entier.", "روائية إنجليزية، تُقرأ روايتها « كبرياء وتحامل » (1813) في العالم كلّه."),
    s("dickens", "personne", "Charles Dickens", "تشارلز ديكنز", "1812-1870", "CD", "Romancier anglais : « Oliver Twist » raconte la vie des enfants pauvres de Londres.", "روائي إنجليزي: تروي « أوليفر تويست » حياة الأطفال الفقراء في لندن."),
  ],
  "histoire-geo": [
    s("ibn-battuta", "personne", "Ibn Battûta", "ابن بطوطة", "1304-1369", "IB", "Parti de Tanger, il voyage près de trente ans, de l'Afrique à la Chine, et raconte tout dans sa « Rihla ».", "انطلق من طنجة وسافر قرابة ثلاثين سنة من إفريقيا إلى الصين، وروى ذلك في « رحلته »."),
    s("al-idrissi", "personne", "Al-Idrîsî", "الإدريسي", "1100-1165", "AI", "Géographe, il dessine en 1154 pour le roi de Sicile l'une des cartes du monde les plus précises de son temps.", "جغرافي رسم سنة 1154 لملك صقلية من أدقّ خرائط العالم في عصره."),
    s("hannibal", "personne", "Hannibal", "حنّبعل", "247-183 av. J.-C.", "HB", "Général de Carthage, il traverse les Alpes avec des éléphants en 218 avant J.-C. pour attaquer Rome.", "قائد قرطاجي عبر جبال الألب بالفيلة سنة 218 قبل الميلاد لمهاجمة روما."),
  ],
  eps: [
    s("coubertin", "personne", "Pierre de Coubertin", "بيار دي كوبرتان", "1863-1937", "PC", "Il relance les Jeux olympiques : les premiers Jeux modernes ont lieu à Athènes en 1896.", "أعاد إحياء الألعاب الأولمبية، فأقيمت أولى الألعاب الحديثة بأثينا سنة 1896."),
    s("gammoudi", "personne", "Mohammed Gammoudi", "محمد القمّودي", "né en 1938", "MG", "Premier champion olympique tunisien : il gagne le 5 000 m aux Jeux de Mexico en 1968.", "أوّل بطل أولمبي تونسي، فاز بسباق 5000 م في ألعاب مكسيكو سنة 1968."),
    s("mellouli", "personne", "Oussama Mellouli", "أسامة الملولي", "né en 1984", "OM", "Nageur tunisien, champion olympique du 1 500 m nage libre en 2008, puis du 10 km en eau libre en 2012.", "سبّاح تونسي، بطل أولمبي في 1500 م سباحة حرّة سنة 2008، ثمّ في 10 كم في المياه المفتوحة سنة 2012."),
  ],
  arts: [
    s("de-vinci", "personne", "Léonard de Vinci", "ليوناردو دافنشي", "1452-1519", "LV", "Peintre, ingénieur et savant : la « Joconde » et des carnets remplis d'inventions.", "رسّام ومهندس وعالم: « الموناليزا » ودفاتر مليئة بالاختراعات."),
    s("yahia-turki", "personne", "Yahia Turki", "يحيى التركي", "1903-1969", "YT", "Considéré comme le père de la peinture tunisienne moderne ; il peint la vie quotidienne de Tunis.", "يُعدّ أبا الرسم التونسي الحديث، رسم الحياة اليومية في تونس."),
    s("ibn-muqla", "personne", "Ibn Muqla", "ابن مقلة", "886-940", "IM", "Calligraphe de Bagdad, il fixe les proportions des lettres arabes à partir du point et de l'alif.", "خطّاط من بغداد، ضبط نِسب الحروف العربية انطلاقًا من النقطة والألف."),
  ],
  musique: [
    s("ziryab", "personne", "Ziryab", "زرياب", "789-857", "ZI", "Musicien de Bagdad installé à Cordoue ; on lui attribue l'ajout d'une cinquième corde au oud.", "موسيقي من بغداد استقرّ في قرطبة، يُنسب إليه إضافة وتر خامس إلى العود."),
    s("beethoven", "personne", "Ludwig van Beethoven", "لودفيغ فان بيتهوفن", "1770-1827", "LB", "Compositeur allemand ; il écrit sa 9ᵉ symphonie alors qu'il est presque sourd.", "مؤلّف موسيقي ألماني، كتب سمفونيته التاسعة وهو شبه أصمّ."),
    s("saliha", "personne", "Saliha", "صليحة", "1914-1958", "SA", "Grande voix de la chanson tunisienne, liée à la Rachidia et au répertoire traditionnel.", "صوت كبير في الأغنية التونسية، ارتبطت بالرشيدية وبالتراث الغنائي."),
  ],
  general: [
    s("fatima-al-fihriya", "personne", "Fatima al-Fihriya", "فاطمة الفهرية", "IXᵉ siècle", "FF", "Née à Kairouan, elle fonde en 859 à Fès al-Quaraouiyine, l'une des plus anciennes universités du monde.", "وُلدت بالقيروان، وأسّست سنة 859 بفاس جامعة القرويين، من أقدم جامعات العالم."),
    s("einstein", "personne", "Albert Einstein", "ألبرت أينشتاين", "1879-1955", "AE", "Physicien de la relativité ; prix Nobel 1921 pour son explication de l'effet photoélectrique.", "فيزيائي النسبية، نال جائزة نوبل سنة 1921 لتفسيره الظاهرة الكهروضوئية."),
    s("eratosthene-general", "experience", "La Terre mesurée avec des ombres", "قياس الأرض بالظلال", "vers 240 av. J.-C.", "ÉR", "Avec un bâton, des ombres et un peu de géométrie, Ératosthène estime la taille de la Terre, il y a plus de 2 000 ans.", "بعصا وظلال وقليل من الهندسة، قدّر إراتوستينس حجم الأرض قبل أكثر من 2000 سنة."),
  ],
};

/** La figure du jour pour ce thème (la même toute la journée, différente d'un thème à l'autre). */
export function savantDuJour(theme: ThemeCouverture, maintenant = new Date()): Savant & { photo: string } {
  const liste = SAVANTS[theme];
  const n = numeroDuJour(maintenant) + THEMES.indexOf(theme) * 3;
  const savant = liste[n % liste.length];
  return { ...savant, photo: `/savants/${savant.id}.webp` };
}

/** Messages de motivation de l'élève (accueil), un par jour, puis les suivants défilent. */
export const MOTIVATIONS: Texte[] = [
  { fr: "Chaque petit effort compte. Aujourd'hui aussi !", ar: "كلّ جهد صغير له قيمة. اليوم أيضًا!" },
  { fr: "Tu as le droit de te tromper : c'est comme ça qu'on apprend.", ar: "من حقّك أن تخطئ: هكذا نتعلّم." },
  { fr: "Une page à la fois, et tu iras loin.", ar: "صفحة بعد صفحة، وستصل بعيدًا." },
  { fr: "Pose tes questions : il n'y a pas de question bête.", ar: "اطرح أسئلتك: لا يوجد سؤال سخيف." },
  { fr: "Relis ta leçon ce soir : demain, elle sera plus facile.", ar: "راجع درسك هذا المساء: غدًا سيكون أسهل." },
  { fr: "Fier de toi pour tout ce que tu as déjà appris !", ar: "فخورون بك وبكلّ ما تعلّمته!" },
  { fr: "Un exercice difficile ? Commence par ce que tu sais.", ar: "تمرين صعب؟ ابدأ بما تعرفه." },
  { fr: "Dormir et bien manger aident aussi à réussir.", ar: "النوم الجيّد والأكل الصحّي يساعدان أيضًا على النجاح." },
  { fr: "Aujourd'hui, essaie d'aider un camarade : expliquer, c'est apprendre deux fois.", ar: "حاول اليوم أن تساعد زميلًا: من يشرح يتعلّم مرّتين." },
  { fr: "Tu progresses, même quand tu ne le vois pas encore.", ar: "أنت تتقدّم، حتى عندما لا ترى ذلك بعد." },
];

/** Trois messages à partir de celui du jour. */
export function motivationsDuJour(langue: "fr" | "ar", maintenant = new Date()): string[] {
  const n = numeroDuJour(maintenant);
  return [0, 1, 2].map((i) => MOTIVATIONS[(n + i) % MOTIVATIONS.length][langue]);
}
