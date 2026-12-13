# Changelog

## Unreleased — security hardening (2026-12-13)

- Refresh and constrain transitive `qs` to the patched 6.17.x line; enforce npm advisory checks in CI.
- Require a maintained Node.js baseline (22+) and test supported LTS lines 22, 24 and 26.
- Reject arbitrary credential destinations and unsafe organization URL shapes before creating an authenticated client.
- Disable authenticated redirects/cross-origin forwarding and redact known PATs and authorization data in logs.
- Write sensitive output files with owner-only POSIX permissions and refuse symbolic/shared-file targets.
- Add offline regression coverage for credential destinations, log redaction and output-file handling.

## 1.0.0

- Modernisation vers Node.js 20+ et TypeScript 7.0.
- Mise à jour vers `azure-devops-node-api` 16.
- Ajout d’un adaptateur de compatibilité avec le moteur de migration historique.
- Suppression des dépendances inutilisées et obsolètes du prototype navigateur.
- Ajout des PAT par variables d’environnement.
- Correction des chemins de sortie pour Windows, Linux et macOS.
- Ajout de 13 tests automatisés hors connexion.
- Ajout d’une CI GitHub Actions sur Node.js 20, 22 et 24.
- Ajout de Dependabot pour npm et GitHub Actions.
