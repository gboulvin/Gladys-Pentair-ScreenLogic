// -----------------------------------------------------------------------------
// User-facing texts: connection status, action results, toasts. Every text
// exists in the four languages of the Gladys UI (English, French, German,
// Spanish); `en` is the one Gladys falls back to.
// -----------------------------------------------------------------------------

export const MESSAGES = {
  notConfigured: {
    en: 'Enter the gateway address, or the system name and remote access password.',
    fr: "Renseignez l'adresse de la passerelle, ou le nom du système et le mot de passe d'accès à distance.",
    de: 'Geben Sie die Gateway-Adresse oder den Systemnamen und das Fernzugriffspasswort ein.',
    es: 'Introduzca la dirección de la pasarela, o el nombre del sistema y la contraseña de acceso remoto.',
  },
  unreachable: {
    en: 'The ScreenLogic gateway cannot be reached, retrying shortly.',
    fr: 'La passerelle ScreenLogic est injoignable, nouvelle tentative sous peu.',
    de: 'Das ScreenLogic-Gateway ist nicht erreichbar, neuer Versuch in Kürze.',
    es: 'No se puede contactar con la pasarela ScreenLogic, se reintentará en breve.',
  },
  badPassword: {
    en: 'The ScreenLogic gateway refused the password: check the remote access password.',
    fr: "La passerelle ScreenLogic a refusé le mot de passe : vérifiez le mot de passe d'accès à distance.",
    de: 'Das ScreenLogic-Gateway hat das Passwort abgelehnt: Prüfen Sie das Fernzugriffspasswort.',
    es: 'La pasarela ScreenLogic rechazó la contraseña: compruebe la contraseña de acceso remoto.',
  },
  unknownSystem: {
    en: 'The Pentair service does not know this system name: check it, "Pentair: " prefix included, and that remote access is enabled in the app.',
    fr: "Le service Pentair ne connaît pas ce nom de système : vérifiez-le, préfixe « Pentair: » compris, et que l'accès à distance est activé dans l'application.",
    de: 'Der Pentair-Dienst kennt diesen Systemnamen nicht: Prüfen Sie ihn einschließlich des Präfixes „Pentair: “ und ob der Fernzugriff in der App aktiviert ist.',
    es: 'El servicio de Pentair no conoce este nombre de sistema: compruébelo, incluido el prefijo «Pentair: », y que el acceso remoto está activado en la aplicación.',
  },
  notConnected: {
    en: 'Not connected to the ScreenLogic gateway.',
    fr: 'Non connecté à la passerelle ScreenLogic.',
    de: 'Nicht mit dem ScreenLogic-Gateway verbunden.',
    es: 'No conectado a la pasarela ScreenLogic.',
  },
  localFallback: {
    en: 'Local gateway unreachable: connected through the Pentair remote service.',
    fr: 'Passerelle locale injoignable : connexion via le service distant Pentair.',
    de: 'Lokales Gateway nicht erreichbar: Verbindung über den Pentair-Ferndienst.',
    es: 'Pasarela local inaccesible: conectado a través del servicio remoto de Pentair.',
  },
  remoteFallback: {
    en: 'Pentair remote service unreachable: connected on the local network.',
    fr: 'Service distant Pentair injoignable : connexion sur le réseau local.',
    de: 'Pentair-Ferndienst nicht erreichbar: Verbindung über das lokale Netzwerk.',
    es: 'Servicio remoto de Pentair inaccesible: conectado en la red local.',
  },
  noGatewayFound: {
    en: 'No ScreenLogic gateway answered on the local network. Check that it is powered and on the same network as Gladys, or enter its address.',
    fr: "Aucune passerelle ScreenLogic n'a répondu sur le réseau local. Vérifiez qu'elle est alimentée et sur le même réseau que Gladys, ou saisissez son adresse.",
    de: 'Kein ScreenLogic-Gateway hat im lokalen Netzwerk geantwortet. Prüfen Sie, ob es eingeschaltet und im selben Netzwerk wie Gladys ist, oder geben Sie seine Adresse ein.',
    es: 'Ninguna pasarela ScreenLogic respondió en la red local. Compruebe que está encendida y en la misma red que Gladys, o introduzca su dirección.',
  },
  unknownLightShow: {
    en: 'Unknown light show.',
    fr: 'Ambiance lumineuse inconnue.',
    de: 'Unbekannte Lichtshow.',
    es: 'Espectáculo de luz desconocido.',
  },
  unknownBody: {
    en: 'This system has no such body of water.',
    fr: "Ce système n'a pas ce bassin.",
    de: 'Dieses System hat kein solches Becken.',
    es: 'Este sistema no tiene ese vaso.',
  },
  noChlorinator: {
    en: 'No salt chlorinator on this system.',
    fr: 'Aucun électrolyseur au sel sur ce système.',
    de: 'Kein Salzelektrolyseur in diesem System.',
    es: 'No hay clorador salino en este sistema.',
  },
};

/** Multi-language object from a function of each language's template. */
export function localized(build) {
  return {
    en: build('en'),
    fr: build('fr'),
    de: build('de'),
    es: build('es'),
  };
}

/** An Error whose message Gladys shows the user, in their language. */
export class UserError extends Error {
  constructor(message) {
    super(message.en);
    this.localized = message;
  }
}
