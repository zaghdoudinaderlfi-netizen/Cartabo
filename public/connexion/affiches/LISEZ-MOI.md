# Affiches de la page de connexion

Tout ce qui est dans ce dossier peut défiler sur la page de connexion : à chaque ouverture de la page, trois affiches sont tirées au sort et défilent toutes seules.

## Ajouter une photo ou une animation

Déposez le fichier ici : il devient une affiche, sans rien écrire.

- images : `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.svg`
- animations : `.mp4`, `.webm` (lues en boucle, sans le son)
- format conseillé : paysage, 1600 × 1000 pixels environ, moins de 500 Ko pour une image

## Ajouter une affiche de texte (astuce, histoire, formule, journée…)

Ajoutez un bloc dans `affiches.json` :

```json
{
  "couleur": "violet",
  "icone": "science",
  "fr": { "surtitre": "Science", "titre": "Le titre", "texte": "Une ou deux phrases." },
  "ar": { "surtitre": "علوم", "titre": "العنوان", "texte": "جملة أو جملتان." }
}
```

- `couleur` : vert, bleu, violet, rose, orange, or, turquoise, rouge
- `icone` : cartable, monument, formule, coeur, medecine, bouclier, astuce, plume, bateau, science, livre, etoile, globe, calcul, nature, trophee, musique, sport
- `image` (facultatif) : le nom d'un fichier de ce dossier, placé en fond de l'affiche
- `credit` (facultatif, avec `image`) : l'auteur et la licence de la photo, publiés sur la page « Mentions légales » du site (ils ne sont pas écrits sur l'affiche) ; le détail est dans `CREDITS.md`
- `du` et `au` (facultatifs) : `"MM-JJ"`, pour ne montrer l'affiche qu'une partie de l'année,
  par exemple `"du": "03-01", "au": "03-08"` pour la Journée internationale des femmes
- `ar` est facultatif : sans lui, l'affiche ne passe que sur la page en français

## Mise en ligne

La liste est refaite à chaque mise en ligne (`npm run build`) et à chaque `npm run dev` :
une affiche ajoutée apparaît après le déploiement suivant.
