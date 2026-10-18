// Couvertures des tableaux de bord, selon la matière : couleur, icône, trois
// images (public/couvertures/<thème>-1.webp, -2, -3) et dix « Le savais-tu ? »
// en français et en arabe. L'image et l'anecdote changent chaque jour (même
// choix pour toute la journée, jour de Tunis), jamais au hasard d'un
// chargement à l'autre. Sans base ni réseau : testé dans tests/couvertures.test.ts.
//
// Images : provisoires (formes simples aux couleurs de la matière, faites par
// scripts/generer-couvertures.py). Pour mettre les vraies, remplacer les
// fichiers du même nom dans public/couvertures/ (voir son LISEZ-MOI.md) et
// mettre à jour leur texte alternatif ci-dessous.

export const THEMES = ["maths", "physique-chimie", "svt", "technologie", "informatique", "francais", "arabe", "anglais", "histoire-geo", "eps", "arts", "musique", "general"] as const;
export type ThemeCouverture = (typeof THEMES)[number];

/** Icônes des matières : les mêmes que sur les affiches de la connexion (components/connexion/affiches.tsx). */
export type IconeCouverture = "calcul" | "science" | "nature" | "engrenage" | "code" | "plume" | "livre" | "globe" | "monument" | "sport" | "palette" | "musique" | "cartable";

type Texte = { fr: string; ar: string };
export type Couverture = {
  /** Couleur de la matière (fond, et repli quand l'image manque). */
  couleur: string;
  icone: IconeCouverture;
  images: { src: string; alt: Texte }[];
  faits: Texte[];
};

const images = (theme: ThemeCouverture, alt: Texte[]) => alt.map((a, i) => ({ src: `/couvertures/${theme}-${i + 1}.webp`, alt: a }));
/** Texte alternatif des images provisoires (formes géométriques). */
const formes = (couleurFr: string, couleurAr: string): Texte[] => [
  { fr: `Cercles ${couleurFr} superposés`, ar: `دوائر ${couleurAr} متداخلة` },
  { fr: `Bandes obliques ${couleurFr}`, ar: `أشرطة مائلة ${couleurAr}` },
  { fr: `Triangles ${couleurFr}`, ar: `مثلّثات ${couleurAr}` },
];

export const COUVERTURES: Record<ThemeCouverture, Couverture> = {
  maths: {
    couleur: "#2B5C9E",
    icone: "calcul",
    images: images("maths", formes("bleus", "زرقاء")),
    faits: [
      { fr: "Le mot « chiffre » vient de l'arabe « ṣifr », qui veut dire « vide » : c'était le nom du zéro.", ar: "كلمة « chiffre » الفرنسية مأخوذة من الكلمة العربية « صِفر »." },
      { fr: "Le mot « algèbre » vient du livre d'al-Khwârizmî, savant de Bagdad du IXᵉ siècle : « al-jabr ».", ar: "كلمة « algèbre » مأخوذة من كتاب الخوارزمي، عالم بغداد في القرن التاسع: « الجبر »." },
      { fr: "Le mot « algorithme » vient du nom d'al-Khwârizmî.", ar: "كلمة « خوارزمية » مشتقّة من اسم العالم الخوارزمي." },
      { fr: "Les ordinateurs ont calculé plus de 100 000 milliards de décimales du nombre π.", ar: "حسبت الحواسيب أكثر من 100 ألف مليار رقم عشري للعدد π." },
      { fr: "Un triangle dont les côtés mesurent 3, 4 et 5 est toujours rectangle.", ar: "المثلّث الذي أطوال أضلاعه 3 و4 و5 قائم دائمًا." },
      { fr: "Il existe une infinité de nombres premiers : Euclide l'a démontré il y a plus de 2 000 ans.", ar: "الأعداد الأولية لا نهاية لها: برهن إقليدس على ذلك منذ أكثر من 2000 سنة." },
      { fr: "La somme des angles d'un triangle vaut toujours 180°.", ar: "مجموع زوايا المثلّث يساوي دائمًا 180°." },
      { fr: "Les abeilles construisent des alvéoles hexagonales : cette forme pave le plan avec peu de cire.", ar: "يبني النحل خلايا سداسية: هذا الشكل يغطّي المساحة كلّها بقليل من الشمع." },
      { fr: "1 + 2 + 3 + … + 100 = 5 050. On raconte que Gauss l'a trouvé de tête, enfant.", ar: "1 + 2 + 3 + … + 100 = 5050. يُروى أنّ غاوس وجد الجواب ذهنيًّا وهو طفل." },
      { fr: "Le signe « = » a été inventé en 1557 par le Gallois Robert Recorde.", ar: "اخترع الويلزي روبرت ريكورد علامة « = » سنة 1557." },
    ],
  },
  "physique-chimie": {
    couleur: "#6B4FA0",
    icone: "science",
    images: images("physique-chimie", formes("violets", "بنفسجية")),
    faits: [
      { fr: "La lumière du Soleil met environ 8 minutes pour arriver jusqu'à la Terre.", ar: "يستغرق ضوء الشمس نحو 8 دقائق ليصل إلى الأرض." },
      { fr: "L'eau bout à 100 °C au niveau de la mer, mais à une température plus basse en haute montagne.", ar: "يغلي الماء في 100 °C عند مستوى البحر، وفي درجة أقلّ في الجبال العالية." },
      { fr: "Vers l'an 1000, Ibn al-Haytham a expliqué que nous voyons parce que la lumière entre dans l'œil.", ar: "حوالي سنة 1000، شرح ابن الهيثم أنّنا نرى لأنّ الضوء يدخل العين." },
      { fr: "Le son ne se propage pas dans le vide : dans l'espace, une explosion serait silencieuse.", ar: "لا ينتشر الصوت في الفراغ: في الفضاء يكون الانفجار صامتًا." },
      { fr: "Dans l'air, le son parcourt environ 340 mètres par seconde.", ar: "يقطع الصوت في الهواء نحو 340 مترًا في الثانية." },
      { fr: "La glace flotte parce qu'elle est moins dense que l'eau liquide.", ar: "يطفو الجليد لأنّ كثافته أقلّ من كثافة الماء السائل." },
      { fr: "Le tableau périodique compte 118 éléments connus.", ar: "يضمّ الجدول الدوري 118 عنصرًا معروفًا." },
      { fr: "Un éclair peut atteindre environ 30 000 °C, plus que la surface du Soleil.", ar: "قد تبلغ حرارة البرق نحو 30 000 °C، أكثر من سطح الشمس." },
      { fr: "L'air contient environ 78 % de diazote et 21 % de dioxygène.", ar: "يحتوي الهواء على نحو 78 % من ثنائي الآزوت و21 % من ثنائي الأكسجين." },
      { fr: "Sur la Lune, ton poids serait environ six fois plus petit que sur la Terre.", ar: "على القمر، يكون وزنك أصغر بنحو ستّ مرّات منه على الأرض." },
    ],
  },
  svt: {
    couleur: "#3E7D3A",
    icone: "nature",
    images: images("svt", formes("verts", "خضراء")),
    faits: [
      { fr: "Le cœur humain bat environ 100 000 fois par jour.", ar: "يدقّ قلب الإنسان نحو 100 000 مرّة في اليوم." },
      { fr: "Le squelette d'un adulte compte 206 os.", ar: "يتكوّن هيكل الإنسان البالغ من 206 عظام." },
      { fr: "Grâce à la photosynthèse, les plantes fabriquent leur matière avec de la lumière, de l'eau et du dioxyde de carbone.", ar: "بفضل التركيب الضوئي، تصنع النباتات مادّتها من الضوء والماء وثاني أكسيد الكربون." },
      { fr: "Déroulé, l'ADN d'une seule de tes cellules mesurerait environ 2 mètres.", ar: "لو فُرد الحمض النووي لخلية واحدة من خلاياك لبلغ طوله نحو مترين." },
      { fr: "Un olivier peut vivre plus de mille ans ; la Tunisie est l'un des premiers producteurs d'huile d'olive.", ar: "قد تعيش شجرة الزيتون أكثر من ألف سنة، وتونس من أكبر منتجي زيت الزيتون." },
      { fr: "La baleine bleue est le plus grand animal ayant jamais vécu sur Terre.", ar: "الحوت الأزرق أكبر حيوان عاش على الأرض." },
      { fr: "Les poumons offrent à l'air une surface d'échange de 50 à 75 m².", ar: "تبلغ مساحة التبادل في الرئتين بين 50 و75 م²." },
      { fr: "Les abeilles « dansent » pour indiquer aux autres où trouver des fleurs.", ar: "« يرقص » النحل ليدلّ بعضه بعضًا على مكان الأزهار." },
      { fr: "Chaque hiver, le parc national de l'Ichkeul accueille des centaines de milliers d'oiseaux migrateurs.", ar: "تستقبل الحديقة الوطنية بإشكل كلّ شتاء مئات الآلاف من الطيور المهاجرة." },
      { fr: "La Terre a environ 4,5 milliards d'années.", ar: "يبلغ عمر الأرض نحو 4,5 مليار سنة." },
    ],
  },
  technologie: {
    couleur: "#C2611A",
    icone: "engrenage",
    images: images("technologie", formes("orange", "برتقالية")),
    faits: [
      { fr: "En 1206, al-Jazari a décrit des dizaines de machines et d'automates, dont la célèbre « horloge à éléphant ».", ar: "سنة 1206، وصف الجزري عشرات الآلات والدُّمى المتحرّكة، ومنها « ساعة الفيل » الشهيرة." },
      { fr: "Le mot « robot » vient du tchèque « robota », qui veut dire « travail forcé ».", ar: "كلمة « روبوت » مأخوذة من الكلمة التشيكية « robota » وتعني « العمل الشاقّ »." },
      { fr: "Un engrenage transmet un mouvement de rotation et peut en changer la vitesse.", ar: "تنقل المسنّنات حركة الدوران ويمكنها تغيير سرعتها." },
      { fr: "La tour Eiffel (1889) est faite d'environ 18 000 pièces de fer.", ar: "يتكوّن برج إيفل (1889) من نحو 18 000 قطعة حديدية." },
      { fr: "Les panneaux solaires transforment la lumière en électricité : c'est l'effet photovoltaïque.", ar: "تحوّل الألواح الشمسية الضوء إلى كهرباء: إنّها الظاهرة الكهروضوئية." },
      { fr: "Le premier vol d'un avion à moteur, par les frères Wright en 1903, a duré 12 secondes.", ar: "دامت أوّل رحلة لطائرة بمحرّك، للأخوين رايت سنة 1903، اثنتي عشرة ثانية." },
      { fr: "Un téléphone d'aujourd'hui calcule des milliers de fois plus vite que l'ordinateur des missions Apollo.", ar: "يحسب الهاتف اليوم أسرع بآلاف المرّات من حاسوب رحلات أبولو." },
      { fr: "Un objet en plastique peut mettre des centaines d'années à se dégrader dans la nature.", ar: "قد يحتاج البلاستيك مئات السنين ليتحلّل في الطبيعة." },
      { fr: "Recycler une canette en aluminium économise environ 95 % de l'énergie qu'il faudrait pour en fabriquer une neuve.", ar: "إعادة تدوير علبة ألومنيوم توفّر نحو 95 % من الطاقة اللازمة لصنع علبة جديدة." },
      { fr: "Le premier site web a été mis en ligne en 1991, au CERN.", ar: "نُشر أوّل موقع واب سنة 1991 في مركز « سرن »." },
    ],
  },
  informatique: {
    couleur: "#1F7A7A",
    icone: "code",
    images: images("informatique", formes("turquoise", "فيروزية")),
    faits: [
      { fr: "En 1947, un vrai insecte, un papillon de nuit, a bloqué un ordinateur : c'est l'un des premiers « bugs ».", ar: "سنة 1947، عطّلت فراشةٌ حقيقية حاسوبًا: إنّها من أوائل « الأخطاء البرمجية »." },
      { fr: "Au XIXᵉ siècle, Ada Lovelace a écrit ce que l'on considère comme le premier programme informatique.", ar: "في القرن التاسع عشر، كتبت آدا لوفلايس ما يُعدّ أوّل برنامج حاسوبي." },
      { fr: "Le langage Python doit son nom à la troupe comique des Monty Python, pas au serpent.", ar: "سُمّيت لغة بايثون نسبةً إلى فرقة « مونتي بايثون » الكوميدية، لا إلى الثعبان." },
      { fr: "Un octet est fait de 8 bits.", ar: "يتكوّن البايت (الثُّمانية) من 8 بتّات." },
      { fr: "Le binaire n'utilise que deux chiffres : 0 et 1.", ar: "لا يستعمل النظام الثنائي إلا رقمين: 0 و1." },
      { fr: "Le Web et Internet ne sont pas la même chose : le Web est un service qui utilise Internet.", ar: "الواب والإنترنت ليسا الشيء نفسه: الواب خدمة تعمل عبر الإنترنت." },
      { fr: "Les adresses IPv4 ne permettent qu'environ 4,3 milliards d'adresses : d'où l'arrivée d'IPv6.", ar: "لا تتيح عناوين IPv4 إلا نحو 4,3 مليار عنوان، ومن هنا جاء IPv6." },
      { fr: "Dans le code ASCII, créé en 1963, la lettre « A » porte le numéro 65.", ar: "في ترميز ASCII الذي أُنشئ سنة 1963، يحمل الحرف « A » الرقم 65." },
      { fr: "Le premier SMS, envoyé en 1992, disait « Merry Christmas ».", ar: "كانت أوّل رسالة قصيرة، سنة 1992، « Merry Christmas »." },
      { fr: "Le premier site web, mis en ligne en 1991, se consulte encore aujourd'hui.", ar: "ما زال بالإمكان تصفّح أوّل موقع واب، المنشور سنة 1991." },
    ],
  },
  francais: {
    couleur: "#B23A4F",
    icone: "plume",
    images: images("francais", formes("framboise", "بلون التوت")),
    faits: [
      { fr: "La lettre la plus utilisée en français est le « e ».", ar: "أكثر الحروف استعمالًا في الفرنسية هو « e »." },
      { fr: "« Anticonstitutionnellement », avec ses 25 lettres, est l'un des plus longs mots du français.", ar: "« Anticonstitutionnellement » بحروفها الخمسة والعشرين من أطول كلمات الفرنسية." },
      { fr: "Le français est langue officielle dans 29 pays.", ar: "الفرنسية لغة رسمية في 29 بلدًا." },
      { fr: "Victor Hugo a publié « Les Misérables » en 1862.", ar: "نشر فيكتور هوغو رواية « البؤساء » سنة 1862." },
      { fr: "L'Académie française a été créée en 1635.", ar: "أُنشئت الأكاديمية الفرنسية سنة 1635." },
      { fr: "Georges Perec a écrit tout un roman sans la lettre « e » : « La Disparition ».", ar: "كتب جورج بيريك رواية كاملة دون الحرف « e »: « الاختفاء »." },
      { fr: "« Kayak » se lit de la même façon dans les deux sens : c'est un palindrome.", ar: "تُقرأ « Kayak » بالطريقة نفسها في الاتجاهين: إنّها كلمة متناظرة." },
      { fr: "Beaucoup de mots français viennent de l'arabe : « sucre », « café », « jupe », « magasin ».", ar: "كثير من الكلمات الفرنسية أصلها عربي: « sucre » (سكّر)، « café » (قهوة)، « jupe » (جبّة)، « magasin » (مخازن)." },
      { fr: "Un alexandrin est un vers de douze syllabes.", ar: "« الإسكندري » بيت شعري من اثني عشر مقطعًا." },
      { fr: "Jean de La Fontaine a écrit environ 240 fables.", ar: "كتب جان دي لافونتين نحو 240 حكاية." },
    ],
  },
  arabe: {
    couleur: "#7A5C1E",
    icone: "livre",
    images: images("arabe", formes("dorés", "ذهبية")),
    faits: [
      { fr: "L'arabe s'écrit de droite à gauche et son alphabet compte 28 lettres.", ar: "تُكتب العربية من اليمين إلى اليسار، وتضمّ أبجديتها 28 حرفًا." },
      { fr: "En arabe, une lettre change de forme selon sa place dans le mot.", ar: "في العربية، يتغيّر شكل الحرف حسب موضعه في الكلمة." },
      { fr: "L'arabe est l'une des six langues officielles de l'ONU.", ar: "العربية إحدى اللغات الرسمية الستّ في الأمم المتحدة." },
      { fr: "La Journée mondiale de la langue arabe est célébrée le 18 décembre.", ar: "يُحتفل باليوم العالمي للغة العربية في 18 ديسمبر." },
      { fr: "Au VIIIᵉ siècle, al-Khalil ibn Ahmad a composé l'un des premiers dictionnaires arabes, « Kitâb al-ʿAyn ».", ar: "في القرن الثامن، ألّف الخليل بن أحمد من أوائل المعاجم العربية: « كتاب العين »." },
      { fr: "L'hymne national tunisien reprend des vers du poète tunisien Abou el Kacem Chebbi.", ar: "يتضمّن النشيد الوطني التونسي أبياتًا للشاعر التونسي أبي القاسم الشابي." },
      { fr: "Ibn Khaldoun, né à Tunis en 1332, a écrit la célèbre « Muqaddima ».", ar: "ابن خلدون، المولود بتونس سنة 1332، هو صاحب « المقدّمة » الشهيرة." },
      { fr: "Les points ont été ajoutés sur certaines lettres (ب ت ث) pour distinguer celles qui avaient la même forme.", ar: "أُضيف التنقيط إلى بعض الحروف (ب ت ث) للتمييز بين الحروف المتشابهة في الرسم." },
      { fr: "L'arabe est parlé par plus de 400 millions de personnes.", ar: "يتحدّث العربية أكثر من 400 مليون شخص." },
      { fr: "La calligraphie arabe a plusieurs styles : coufique, naskh, thuluth, diwani…", ar: "للخطّ العربي أنواع عدّة: الكوفي والنسخ والثلث والديواني…" },
    ],
  },
  anglais: {
    couleur: "#2D4A7A",
    icone: "globe",
    images: images("anglais", formes("bleu marine", "كحلية")),
    faits: [
      { fr: "La phrase « The quick brown fox jumps over the lazy dog » contient toutes les lettres de l'alphabet.", ar: "تحتوي الجملة « The quick brown fox jumps over the lazy dog » على كلّ حروف الأبجدية." },
      { fr: "L'anglais est langue officielle dans plus de 50 pays.", ar: "الإنجليزية لغة رسمية في أكثر من 50 بلدًا." },
      { fr: "Shakespeare a inventé ou popularisé des centaines de mots anglais.", ar: "ابتكر شكسبير مئات الكلمات الإنجليزية أو نشرها." },
      { fr: "Le mot le plus utilisé en anglais est « the ».", ar: "أكثر الكلمات استعمالًا في الإنجليزية هي « the »." },
      { fr: "Des mots anglais viennent de l'arabe : « algebra », « coffee », « sugar », « cotton ».", ar: "بعض الكلمات الإنجليزية أصلها عربي: « algebra » (الجبر)، « coffee » (قهوة)، « sugar » (سكّر)، « cotton » (قطن)." },
      { fr: "En anglais, le pronom « I » (je) s'écrit toujours avec une majuscule.", ar: "في الإنجليزية، يُكتب الضمير « I » (أنا) دائمًا بحرف كبير." },
      { fr: "« Set » est l'un des mots qui ont le plus de sens différents dans le dictionnaire d'Oxford.", ar: "« Set » من الكلمات الأكثر معانيَ في قاموس أكسفورد." },
      { fr: "Il y a plus de personnes qui apprennent l'anglais que de personnes dont c'est la langue maternelle.", ar: "عدد متعلّمي الإنجليزية أكبر من عدد الناطقين بها لغةً أمًّا." },
      { fr: "Le dictionnaire de Samuel Johnson, l'un des premiers grands dictionnaires anglais, date de 1755.", ar: "يعود قاموس صموئيل جونسون، من أوائل المعاجم الإنجليزية الكبرى، إلى سنة 1755." },
      { fr: "« Bookkeeper » contient trois paires de lettres doubles à la suite : oo, kk, ee.", ar: "تحتوي « Bookkeeper » على ثلاثة أزواج متتالية من الحروف المضاعفة: oo وkk وee." },
    ],
  },
  "histoire-geo": {
    couleur: "#8C5A2B",
    icone: "monument",
    images: images("histoire-geo", formes("ocre", "بلون المغرة")),
    faits: [
      { fr: "Selon la tradition, Carthage a été fondée en 814 avant J.-C.", ar: "حسب الرواية التقليدية، تأسّست قرطاج سنة 814 قبل الميلاد." },
      { fr: "En 218 avant J.-C., Hannibal a traversé les Alpes avec des éléphants.", ar: "سنة 218 قبل الميلاد، عبر حنّبعل جبال الألب ومعه فيلة." },
      { fr: "L'amphithéâtre d'El Jem est l'un des plus grands amphithéâtres romains du monde.", ar: "قصر الجم من أكبر المسارح الرومانية في العالم." },
      { fr: "La Grande Mosquée de Kairouan a été fondée en 670.", ar: "تأسّس جامع عقبة بن نافع بالقيروان سنة 670." },
      { fr: "La Tunisie est devenue indépendante le 20 mars 1956.", ar: "نالت تونس استقلالها في 20 مارس 1956." },
      { fr: "Le chott el-Djérid est le plus grand lac salé du Sahara.", ar: "شطّ الجريد أكبر بحيرة مالحة في الصحراء الكبرى." },
      { fr: "Le Sahara est le plus grand désert chaud du monde.", ar: "الصحراء الكبرى أكبر صحراء حارّة في العالم." },
      { fr: "La Zitouna, à Tunis, est l'une des plus anciennes universités du monde musulman.", ar: "جامع الزيتونة بتونس من أقدم الجامعات في العالم الإسلامي." },
      { fr: "La Terre fait un tour sur elle-même en environ 24 heures.", ar: "تدور الأرض حول نفسها في نحو 24 ساعة." },
      { fr: "Tunis est la capitale du pays depuis le XIIIᵉ siècle, sous les Hafsides.", ar: "تونس عاصمة البلاد منذ القرن الثالث عشر، في عهد الحفصيين." },
    ],
  },
  eps: {
    couleur: "#C0392B",
    icone: "sport",
    images: images("eps", formes("rouges", "حمراء")),
    faits: [
      { fr: "Mohammed Gammoudi a été le premier champion olympique tunisien, sur 5 000 m à Mexico en 1968.", ar: "محمد القمّودي أوّل بطل أولمبي تونسي، في سباق 5000 م بمكسيكو سنة 1968." },
      { fr: "Oussama Mellouli a été champion olympique de natation en 2008 et en 2012.", ar: "أسامة الملولي بطل أولمبي في السباحة سنتي 2008 و2012." },
      { fr: "En 2022, Ons Jabeur est devenue la première joueuse arabe et africaine à jouer une finale de Grand Chelem.", ar: "سنة 2022، أصبحت أنس جابر أوّل لاعبة عربية وإفريقية تبلغ نهائي بطولة كبرى." },
      { fr: "Ahmed Hafnaoui est devenu champion olympique du 400 m nage libre à Tokyo, à 18 ans.", ar: "أصبح أحمد الحفناوي بطلًا أولمبيًّا في 400 م سباحة حرّة بطوكيو، في الثامنة عشرة من عمره." },
      { fr: "Un marathon mesure 42,195 km.", ar: "يبلغ طول سباق الماراثون 42,195 كم." },
      { fr: "Les premiers Jeux olympiques modernes ont eu lieu à Athènes en 1896.", ar: "أُقيمت أولى الألعاب الأولمبية الحديثة بأثينا سنة 1896." },
      { fr: "Pendant un effort intense, le cœur peut battre plus de 180 fois par minute.", ar: "أثناء الجهد الشديد، قد يدقّ القلب أكثر من 180 مرّة في الدقيقة." },
      { fr: "S'échauffer avant le sport réduit le risque de blessure.", ar: "الإحماء قبل الرياضة يقلّل خطر الإصابة." },
      { fr: "L'équipe de Tunisie de handball a remporté de nombreuses fois la Coupe d'Afrique des nations.", ar: "فاز المنتخب التونسي لكرة اليد بكأس أمم إفريقيا مرّات عديدة." },
      { fr: "Bien dormir aide les muscles à récupérer après l'effort.", ar: "النوم الجيّد يساعد العضلات على الاستعادة بعد الجهد." },
    ],
  },
  arts: {
    couleur: "#9B3D85",
    icone: "palette",
    images: images("arts", formes("magenta", "أرجوانية")),
    faits: [
      { fr: "Le musée du Bardo, à Tunis, possède l'une des plus grandes collections de mosaïques romaines au monde.", ar: "يضمّ متحف باردو بتونس من أكبر مجموعات الفسيفساء الرومانية في العالم." },
      { fr: "En peinture, on mélange traditionnellement trois couleurs primaires : rouge, jaune et bleu.", ar: "في الرسم، تُمزج تقليديًّا ثلاثة ألوان أساسية: الأحمر والأصفر والأزرق." },
      { fr: "Bleu + jaune = vert.", ar: "الأزرق + الأصفر = الأخضر." },
      { fr: "Vincent van Gogh n'a vendu que très peu de tableaux de son vivant.", ar: "لم يبع فان غوخ إلا عددًا قليلًا جدًّا من لوحاته في حياته." },
      { fr: "Les peintures de la grotte de Lascaux ont environ 17 000 ans.", ar: "يعود عمر رسوم مغارة لاسكو إلى نحو 17 000 سنة." },
      { fr: "En 1914, le peintre Paul Klee a voyagé en Tunisie ; il y a peint des aquarelles de Kairouan.", ar: "سنة 1914، زار الرسّام بول كلي تونس ورسم فيها لوحات مائية للقيروان." },
      { fr: "La Joconde de Léonard de Vinci est exposée au musée du Louvre, à Paris.", ar: "تُعرض لوحة « الموناليزا » لليوناردو دافنشي في متحف اللوفر بباريس." },
      { fr: "Sidi Bou Saïd est célèbre pour ses maisons blanches aux portes bleues.", ar: "تشتهر سيدي بوسعيد ببيوتها البيضاء وأبوابها الزرقاء." },
      { fr: "La perspective donne l'illusion de la profondeur sur une surface plate.", ar: "يعطي المنظور وهم العمق على سطح مستوٍ." },
      { fr: "L'« arabesque » est un décor de motifs végétaux entrelacés.", ar: "« الأرابيسك » زخرفة من أشكال نباتية متشابكة." },
    ],
  },
  musique: {
    couleur: "#4B3F9E",
    icone: "musique",
    images: images("musique", formes("indigo", "نيلية")),
    faits: [
      { fr: "La gamme occidentale compte sept notes : do, ré, mi, fa, sol, la, si.", ar: "يضمّ السلّم الموسيقي الغربي سبع نغمات: دو، ري، مي، فا، صول، لا، سي." },
      { fr: "Le malouf, musique traditionnelle tunisienne, est l'héritier de la musique andalouse.", ar: "المالوف، الموسيقى التقليدية التونسية، وريث الموسيقى الأندلسية." },
      { fr: "La Rachidia, fondée à Tunis en 1934, préserve et enseigne le malouf.", ar: "تحافظ الرشيدية، التي تأسّست بتونس سنة 1934، على المالوف وتعلّمه." },
      { fr: "Le oud est l'un des ancêtres du luth européen.", ar: "العود من أسلاف آلة « اللوت » الأوروبية." },
      { fr: "La musique arabe utilise des maqâms, avec des intervalles plus petits que le demi-ton.", ar: "تعتمد الموسيقى العربية على المقامات، بأبعاد أصغر من نصف البُعد." },
      { fr: "Beethoven a composé sa 9ᵉ symphonie alors qu'il était presque complètement sourd.", ar: "ألّف بيتهوفن سمفونيته التاسعة وهو شبه أصمّ." },
      { fr: "Le « la » du diapason vibre 440 fois par seconde (440 Hz).", ar: "تهتزّ نغمة « لا » في الشوكة الرنّانة 440 مرّة في الثانية (440 هرتز)." },
      { fr: "Un piano classique a 88 touches.", ar: "للبيانو الكلاسيكي 88 مفتاحًا." },
      { fr: "Le son est une vibration qui se propage dans l'air jusqu'à nos oreilles.", ar: "الصوت اهتزاز ينتشر في الهواء حتى يصل إلى آذاننا." },
      { fr: "Mozart a composé ses premières œuvres vers l'âge de cinq ans.", ar: "ألّف موزارت أولى مقطوعاته في الخامسة من عمره تقريبًا." },
    ],
  },
  general: {
    couleur: "#1F4D3A",
    icone: "cartable",
    images: images("general", formes("vert sapin", "خضراء داكنة")),
    faits: [
      { fr: "Pendant le sommeil, le cerveau range ce que tu as appris dans la journée.", ar: "أثناء النوم، يرتّب الدماغ ما تعلّمته خلال اليوم." },
      { fr: "Le cerveau consomme environ 20 % de l'énergie du corps.", ar: "يستهلك الدماغ نحو 20 % من طاقة الجسم." },
      { fr: "Expliquer une leçon à quelqu'un est l'une des meilleures façons de la retenir.", ar: "شرح الدرس لشخص آخر من أفضل طرق حفظه." },
      { fr: "Al-Quaraouiyine, fondée à Fès en 859 par Fatima al-Fihriya, est l'une des plus anciennes universités du monde.", ar: "جامعة القرويين، التي أسّستها فاطمة الفهرية بفاس سنة 859، من أقدم جامعات العالم." },
      { fr: "Le mot « école » vient du grec « scholè », qui voulait d'abord dire « loisir ».", ar: "كلمة « école » مأخوذة من الكلمة اليونانية « scholè » التي كانت تعني « وقت الفراغ »." },
      { fr: "La Tunisie compte 24 gouvernorats.", ar: "تضمّ تونس 24 ولاية." },
      { fr: "La Tunisie a plus de 1 100 km de côtes sur la Méditerranée.", ar: "لتونس أكثر من 1100 كم من السواحل على البحر الأبيض المتوسط." },
      { fr: "L'eau recouvre environ 71 % de la surface de la Terre.", ar: "يغطّي الماء نحو 71 % من سطح الأرض." },
      { fr: "Nous clignons des yeux de 15 à 20 fois par minute.", ar: "نرمش بأعيننا من 15 إلى 20 مرّة في الدقيقة." },
      { fr: "Le jasmin est l'un des symboles de la Tunisie.", ar: "الياسمين من رموز تونس." },
    ],
  },
};

/** Codes des matières (lib/referentiel-tunisie.ts, et quelques codes courants) → thème. */
const PAR_CODE: Record<string, ThemeCouverture> = {
  MATHS: "maths",
  SC_PHYSIQUES: "physique-chimie",
  PHYSIQUE: "physique-chimie",
  PC: "physique-chimie",
  EVEIL_SC: "svt",
  SVT: "svt",
  TECHNOLOGIE: "technologie",
  TECHNO: "technologie",
  INFORMATIQUE: "informatique",
  NSI: "informatique",
  SNT: "informatique",
  FRANCAIS: "francais",
  ARABE: "arabe",
  ANGLAIS: "anglais",
  HIST_GEO: "histoire-geo",
  HISTOIRE_GEO: "histoire-geo",
  EPS: "eps",
  EDU_ARTISTIQUE: "arts",
  ARTS: "arts",
  EDU_MUSICALE: "musique",
  MUSIQUE: "musique",
};

/** Le thème d'une matière d'après son code ; une matière sans thème propre (philosophie, éducation civique…) prend le thème général. */
export function themeDeLaMatiere(code: string | null | undefined): ThemeCouverture {
  return (code && PAR_CODE[code.trim().toUpperCase()]) || "general";
}

/** Numéro du jour (jour de Tunis), le même toute la journée. */
export function numeroDuJour(maintenant = new Date()): number {
  const [a, m, j] = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(maintenant).split("-").map(Number);
  return Math.floor(Date.UTC(a, m - 1, j) / 86_400_000);
}

/** Décalage propre à chaque thème : deux matières ne montrent pas la même anecdote le même jour. */
const decalage = (theme: ThemeCouverture) => THEMES.indexOf(theme) * 7;

/** L'image et l'anecdote du jour pour ce thème. */
export function couvertureDuJour(theme: ThemeCouverture, langue: "fr" | "ar", maintenant = new Date()) {
  const c = COUVERTURES[theme];
  const n = numeroDuJour(maintenant) + decalage(theme);
  const image = c.images[n % c.images.length];
  return { theme, couleur: c.couleur, icone: c.icone, image: { src: image.src, alt: image.alt[langue] }, fait: c.faits[n % c.faits.length][langue] };
}
