# Delta Dore Lifedomus

Pilotez votre box **Delta Dore Lifedomus** depuis Gladys, entièrement sur votre réseau local (sans cloud).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique d'intégrations externes.
2. Cherchez **Delta Dore Lifedomus** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Adresse de la box** : adresse IP ou nom d'hôte de la box (l'intégration utilise HTTPS sur le port 8443, le certificat de la box est auto-signé et mémorisé à la première connexion) ;
- **Utilisateur** : le pseudo d'un utilisateur de la box (le bouton **Lister les utilisateurs** les affiche) ;
- **Mot de passe** : celui de cet utilisateur.

Utilisez **Tester la connexion**, puis enregistrez : l'intégration lit la box et affiche son état.

## Appareils

Les appareils de la box sont découverts automatiquement :

- **Lumières** : marche/arrêt, avec variation pour les variateurs (les rubans RGB sont en marche/arrêt seulement) ;
- **Volets** : ouvrir, fermer, arrêter et position (100 % = ouvert dans Gladys) ;
- **Détecteurs** : mouvement, fumée, ouverture et fuite, en lecture seule ;
- **Boutons poussoirs** : actionnés depuis Gladys.

Les états sont rafraîchis toutes les 15 secondes et après chaque commande.

## Scènes et tableaux de bord

**Déclencheurs**

- _Détecteur déclenché_ : un détecteur passe de repos à déclenché (filtre par détecteur ; variables : nom du détecteur et pièce) ;
- _Connexion de la box modifiée_ : la box passe hors ligne ou revient en ligne.

**Actions**

- _Appuyer sur un bouton poussoir_ ;
- _Piloter un volet_ : ouvrir, fermer ou arrêter ;
- _Rafraîchir les appareils_ : renvoie le nombre d'appareils trouvés.

**Widget** : _Box Lifedomus_ affiche la connexion, les lumières allumées, les volets ouverts et les détecteurs déclenchés, avec un bouton de rafraîchissement.

## Limites

Les thermostats, l'alarme, les compteurs d'énergie et les couleurs RGB de l'intégration Home Assistant ne sont pas encore pris en charge. Les notifications temps réel (SSH) ne sont pas utilisées : la box est interrogée à intervalle régulier.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-delta-dore-lifedomus/issues).
