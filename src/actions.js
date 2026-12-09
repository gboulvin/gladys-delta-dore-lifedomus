// -----------------------------------------------------------------------------
// Manifest `actions`: buttons of the Configuration screen. The message they
// resolve is shown under the button, in every language of the manifest.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'actions' });

export const ACTIONS = {
  async test_connection(_gladys, { hub }) {
    if (!hub.configured) {
      return {
        en: 'Enter the address of the box first.',
        fr: "Renseignez d'abord l'adresse de la box.",
        de: 'Geben Sie zuerst die Adresse der Box ein.',
        es: 'Introduzca primero la dirección de la caja.',
      };
    }
    try {
      const version = await hub.check();
      return {
        en: `Connected to the Lifedomus box (version ${version}).`,
        fr: `Connecté à la box Lifedomus (version ${version}).`,
        de: `Mit der Lifedomus-Box verbunden (Version ${version}).`,
        es: `Conectado a la caja Lifedomus (versión ${version}).`,
      };
    } catch (err) {
      logger.warn(`test_connection failed: ${err.message}`);
      return {
        en: `Connection failed: ${err.message}`,
        fr: `Échec de la connexion : ${err.message}`,
        de: `Verbindung fehlgeschlagen: ${err.message}`,
        es: `Error de conexión: ${err.message}`,
      };
    }
  },

  // Lists who can log in, so the user knows the exact nickname to type.
  async list_users(_gladys, { hub }) {
    try {
      const accounts = await hub.accounts();
      const names = accounts.flatMap(({ users }) => users.map((u) => u.nickname));
      const list = names.length > 0 ? names.join(', ') : '-';
      return {
        en: `Users of the box: ${list}`,
        fr: `Utilisateurs de la box : ${list}`,
        de: `Benutzer der Box: ${list}`,
        es: `Usuarios de la caja: ${list}`,
      };
    } catch (err) {
      logger.warn(`list_users failed: ${err.message}`);
      return {
        en: `Cannot read the users: ${err.message}`,
        fr: `Impossible de lire les utilisateurs : ${err.message}`,
        de: `Benutzer können nicht gelesen werden: ${err.message}`,
        es: `No se pueden leer los usuarios: ${err.message}`,
      };
    }
  },
};
