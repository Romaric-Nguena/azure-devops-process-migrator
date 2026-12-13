# Politique de sécurité

## Données sensibles

Les Personal Access Tokens Azure DevOps sont des secrets. Ils doivent être fournis au programme par les variables d’environnement `AZDO_SOURCE_PAT` et `AZDO_TARGET_PAT`, jamais enregistrés dans un fichier suivi par Git.

Les fichiers exportés sous `output/` peuvent contenir des noms de champs, règles, états, listes de choix et autres informations internes. Ils sont exclus du dépôt par défaut.

## Protections du client

- Les PAT ne sont envoyés qu’aux URL d’organisation `https://dev.azure.com/<organisation>` ou
  `https://<organisation>.visualstudio.com`. Les hôtes arbitraires, chemins supplémentaires, identifiants
  intégrés à l’URL, ports non standard, paramètres de requête et fragments sont refusés.
- Les redirections HTTP et l’authentification vers une autre origine sont désactivées. Un hébergement
  Azure DevOps Server sur un domaine personnalisé n’est pas pris en charge par cette politique ;
  ne contournez pas cette restriction en désactivant la validation TLS.
- Les PAT connus (bruts, encodés en URL ou dans un en-tête Basic), les en-têtes d’autorisation et les
  paramètres secrets d’URL sont masqués dans les sorties console et fichier, y compris les exceptions.
  Cela ne rend pas les autres données d’organisation présentes dans les logs publiques.
- Sous POSIX, exports et journaux sont créés/réouverts avec des droits `0600` et les nouveaux dossiers
  avec `0700`. Les cibles déjà liées symboliquement ou partagées par lien physique sont refusées ;
  `O_NOFOLLOW` renforce cette protection lorsqu’il est disponible. Sous Windows, appliquez également
  les ACL appropriées sur le dossier de sortie et sur les répertoires parents de confiance.
- Utilisez une version LTS maintenue et à jour de Node.js (22, 24 ou 26). Node.js 20 est en fin de support.
  La CI vérifie les tests et `npm audit --audit-level=low`, y compris les dépendances transitives.

Les options PAT en ligne de commande et les anciens champs de configuration restent acceptés pour
compatibilité, mais peuvent laisser un secret dans l’historique du shell ou dans un fichier. Préférez
les variables d’environnement protégées. Ne lancez pas un import depuis un fichier de configuration
ou un export dont vous ne connaissez pas la provenance.

## Signaler une vulnérabilité

N’ouvre pas d’issue publique contenant un secret, un jeton ou des données d’organisation. Utilise la fonctionnalité **Security advisories** du dépôt GitHub pour transmettre le rapport de façon privée.

Inclure dans le rapport : la version concernée, les étapes de reproduction, l’impact estimé et, si possible, une proposition de correction.
