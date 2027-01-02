# Internship Tracker

### À quel stage ai-je postulé, et quel jour ?

Vous avez envoyé quarante candidatures, une entreprise appelle, et vous ne savez plus de quelle offre il s'agit. Internship Tracker s'en souvient : l'entreprise, le poste, le jour, le CV envoyé et la réponse.

[English](README.md) | Français

<img src="docs/page.png" width="100%" alt="La page d'Internship Tracker : un calendrier où chaque jour indique le nombre de candidatures envoyées, avec la liste du jour choisi à côté.">

<sub>Les entreprises de cette image sont inventées.</sub>

## Commencer

Il faut [Node.js](https://nodejs.org) 18 ou plus récent et [Git](https://git-scm.com). Installez la commande une seule fois :

```
npm install --global --allow-git=root github:Marouane-elfadli/internship-tracker
```

Puis ouvrez votre page :

```
internship-tracker
```

Cliquez sur un jour pour voir ce que vous avez envoyé ce jour-là. Ajoutez une candidature, changez un statut, cherchez une entreprise. La page existe en français et en anglais.

<sub>npm 12 refuse les paquets qui viennent de Git si on ne les autorise pas. C'est le rôle de `--allow-git=root`.</sub>

## Ou rester dans le terminal

```
internship-tracker add "Paper Moon" "Data Engineer"
internship-tracker on 23/12/2026
internship-tracker when "Blue Lantern Studio"
```

La dernière répond, avec une liste inventée :

```
  Friday 30 October 2026 (62 days ago)
     Blue Lantern Studio: Web Developer Intern
     refused, Casablanca, CV: cv-web-fr.pdf
     https://example.com/jobs/101
     They wanted someone for 12 months

  Wednesday 23 December 2026 (8 days ago)
     Blue Lantern Studio: Data Engineer Intern
     sent, Casablanca, CV: cv-data-fr.pdf
     https://example.com/jobs/136
     New offer, new team
```

| Commande | Ce qu'elle répond |
|---|---|
| `on <jour>` | À quoi ai-je postulé ce jour-là ? |
| `when <entreprise>` | Quel jour ai-je postulé là-bas, et pour quel poste ? |
| `add "Entreprise" "Poste"` | Enregistre la candidature du jour. Si vous aviez déjà postulé, la commande s'arrête et vous donne la date. |
| `status <entreprise> entretien` | Enregistre une réponse |
| `due` | Qui relancer ? Après 8 jours sans réponse, ou `--days N` |
| `list`, `stats` | Toute la liste, par statut, par jours ou par mots, et les totaux |
| `import ancienne-liste.csv` | Reprend la liste que vous avez déjà, venue d'Excel ou de Google Sheets, en français ou en anglais. La commande nomme chaque ligne laissée de côté parce que vous l'avez déjà. |
| `export --ics` | Met les prochaines relances dans votre calendrier |
| `mail mes-mails.mbox` | Quelles candidatures sont dans mes mails et pas dans ma liste ? |
| `undo` | Annule le dernier changement. Si vous avez modifié le fichier vous-même depuis, la commande s'arrête et montre ce qui disparaîtrait. `--force` le fait quand même. |

Un jour peut s'écrire `hier`, `"aujourd'hui"`, `23/12/2026` (le jour d'abord), `2026-12-23` ou `"23 décembre"`. Les réponses du terminal sont en anglais simple. `--help` affiche toutes les options.

Les statuts sont found (trouvée), prepared (préparée), approved (validée), sent (envoyée), answered (réponse), interview (entretien), refused (refusée), accepted (acceptée) et skipped (ignorée). Les deux langues marchent. Quand une offre seulement trouvée passe à « envoyée », sa date devient celle de l'envoi. Dans le formulaire « Modifier » de la page, le jour affiché est celui qui est enregistré.

## Retrouver vos candidatures dans vos mails

Les mails envoyés et les confirmations reçues disent où vous avez postulé. Internship Tracker les lit et affiche des suppositions, marquées « sûr » ou « peut-être », avec la raison. **Rien n'entre dans votre liste avant votre accord.**

- **Avec Claude Code**, dites « regarde mon Gmail ». Claude cherche les mails qui parlent de vos candidatures et ne fait que les lire. Leur texte passe alors par Claude.
- **Sur votre ordinateur seulement** : téléchargez vos mails avec [Google Takeout](https://takeout.google.com) (choisissez seulement Mail), décompressez le fichier, puis lancez `internship-tracker mail mes-mails.mbox`.

Vérifiez les suppositions sur la page, ou avec `mail --accept 1,3-5` et `mail --dismiss 2`. `mail --accept sure`, ou le bouton de la page, ajoute d'un coup toutes les candidatures sûres. Il n'accepte jamais une réponse (entretien, refus, acceptation) et ne change aucune ligne de votre liste : celles-là se vérifient une par une. L'outil ne demande jamais votre mot de passe Gmail et ne garde pas le texte de vos mails.

## Avec Claude Code

```
claude plugin install internship-tracker --marketplace Marouane-elfadli/internship-tracker
```

Parlez ensuite normalement : « J'ai postulé chez Blue Lantern aujourd'hui », « À quoi ai-je postulé le 23 décembre ? », « Qui dois-je relancer ? »

## Votre liste est un simple fichier

C'est un fichier CSV que vous pouvez ouvrir dans Excel ou LibreOffice : `internships/applications.csv`, dans votre dossier personnel. (Si Excel met tout dans une seule colonne, ouvrez le fichier avec Données > À partir d'un fichier texte/CSV.) Un autre emplacement est possible avec `--file ma-liste.csv` ou la variable `INTERNSHIP_FILE`.

```
date,company,role,location,link,score,status,cv_used,note
```

- Un changement ne touche qu'une ligne. Les autres lignes, vos colonnes et vos mots restent exactement comme ils étaient.
- La version d'avant le dernier changement est gardée à côté, dans `applications.csv.bak`. Le petit fichier `applications.csv.sha256` permet à `undo` de voir que vous avez modifié la liste vous-même depuis.
- Fermez le fichier dans Excel avant d'ajouter quelque chose : tant qu'il est ouvert, Excel le bloque.

[Internship Hunter](https://github.com/Marouane-elfadli/internship-hunter) trouve des offres et les enregistre dans le même fichier. Chaque outil marche aussi tout seul.

## Vie privée

Tout reste sur votre ordinateur : pas de compte, pas d'envoi, pas d'IA dans la commande. Une seule exception, si vous le demandez : quand vous dites à Claude de regarder votre Gmail, Claude lit ces mails. L'outil ne postule jamais et n'écrit jamais à une entreprise à votre place. La page n'est accessible que depuis votre ordinateur, et elle s'arrête avec Ctrl+C. Tant qu'elle est ouverte, une autre personne connectée au même ordinateur pourrait aussi l'ouvrir.

## Ce qu'il ne fait pas

- Il ne surveille pas votre boîte mail : il lit vos mails seulement quand vous le demandez, et il ne lit pas votre compte LinkedIn.
- Les suppositions tirées de vos mails peuvent être fausses ou incomplètes. Les règles connaissent le français et l'anglais.
- Il ne sait pas que vous avez relancé : une candidature reste dans `due` tant que son statut ne change pas.
- On ne peut pas supprimer une ligne. Utilisez `undo` juste après une erreur, ou le statut `skipped`.
- Une date illisible, comme « mi-décembre », est affichée telle quelle et n'apparaît dans aucun calendrier.

## Contribuer

Le code est en Node.js, sans aucune dépendance :

```
git clone https://github.com/Marouane-elfadli/internship-tracker
cd internship-tracker
node --test
node tests/make-demo.cjs ../demo
node skills/internship-tracker/scripts/internship-tracker.cjs --file ../demo/applications.csv
```

Un problème, un manque ? [Ouvrez une issue](https://github.com/Marouane-elfadli/internship-tracker/issues), en français ou en anglais, sans y mettre votre vraie liste.

## Licence

[MIT](LICENSE)
