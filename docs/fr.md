# Pentair ScreenLogic

## Présentation

Cette intégration relie Gladys à une passerelle **Pentair ScreenLogic**, le
boîtier qui connecte au réseau les contrôleurs de piscine et de spa
IntelliTouch, EasyTouch et SunTouch. Gladys pilote et suit alors votre
piscine :

- **Circuits** : chaque circuit affiché dans l'application ScreenLogic (pompe
  de filtration, robot, éclairage, cascade, jets…) devient un appareil Gladys
  que vous pouvez allumer et éteindre. Les éclairages sont créés comme des
  lumières, les autres circuits comme des interrupteurs.
- **Piscine et spa** : température de l'eau, consigne de chauffage, mode de
  chauffage (arrêt, solaire, solaire de préférence, chauffage) et chauffage en
  cours ou non.
- **Température de l'air** mesurée par le contrôleur.
- **Projecteurs couleur** (IntelliBrite, SAm, SAL, MagicStream…) : ambiances et
  couleurs fixes, appliquées à tous les projecteurs couleur à la fois.
- **IntelliChem** : pH, redox (ORP) et indice de saturation.
- **IntelliChlor** : taux de sel et production de chlore pour la piscine et le
  spa.
- **Pompes IntelliFlo** : puissance et vitesse.

Elle ajoute aussi à Gladys :

- **Déclencheurs de scène** : un circuit s'allume ou s'éteint (depuis Gladys,
  l'application Pentair, un clavier ou une programmation), le chauffage démarre
  ou s'arrête, la protection antigel s'active ou se termine.
- **Actions de scène** : lancer une ambiance lumineuse, régler la consigne de
  température, régler le mode de chauffage, régler la production de
  l'électrolyseur, lire l'état de la piscine (températures, chimie) pour
  l'utiliser dans les actions suivantes — une notification par exemple.
- **Widgets de tableau de bord** : un aperçu de la piscine (températures,
  chauffage, antigel, circuits, boutons d'éclairage) et un widget chimie
  (jauges pH et redox, sel, niveaux des bidons, équilibre de l'eau).

L'intégration fonctionne **en local** (connexion directe à la passerelle sur
votre réseau, recommandée) et peut utiliser le **service distant Pentair**
(celui de l'application ScreenLogic hors de chez vous) en secours, ou en
premier si vous le préférez.

## Prérequis

- Gladys Assistant 5.1 ou plus récent.
- Une passerelle Pentair ScreenLogic ou ScreenLogic2 raccordée à votre réseau,
  avec un contrôleur IntelliTouch, EasyTouch ou SunTouch.
- Pour la connexion locale : la passerelle sur le même réseau que Gladys (ou
  joignable par son adresse IP).
- Pour le service distant (facultatif) : le nom du système (« Pentair:
  XX-XX-XX », imprimé sur la passerelle et affiché dans l'application) et le
  mot de passe d'accès à distance défini dans l'application ScreenLogic.

## Configuration

1. Installez l'intégration depuis le catalogue Gladys.
2. Dans l'écran de configuration :
   - laissez **Adresse de la passerelle** vide et cliquez sur **Rechercher sur
     le réseau local** : Gladys liste les passerelles qui ont répondu. Vous
     pouvez garder l'adresse vide (Gladys retrouve la passerelle à chaque
     démarrage) ou saisir l'adresse IP affichée pour la fixer — préférable si
     votre box attribue une adresse fixe à la passerelle ;
   - gardez **Port de la passerelle** à 80 sauf si vous l'avez changé ;
   - facultatif : renseignez **Nom du système** et **Mot de passe d'accès à
     distance** pour autoriser le service distant Pentair ;
   - **Préférer la connexion locale** (activé par défaut) choisit la connexion
     essayée en premier. Quand celle-ci échoue et que l'autre fonctionne, les
     appareils affichent un point orange sur leur badge de connexion.
3. Cliquez sur **Tester la connexion** : le résultat indique le système
   trouvé, ses circuits et la connexion utilisée.
4. Ouvrez l'onglet **Découverte** et ajoutez les appareils voulus.
5. Ajoutez les widgets **Aperçu de la piscine** et **Chimie de la piscine** à
   un tableau de bord, et utilisez les déclencheurs et actions dans vos scènes
   (catégorie « Intégrations »).

Les températures suivent l'unité de votre contrôleur (°C ou °F). Les
changements faits sur un clavier ou dans l'application Pentair arrivent en
temps réel ; l'**Intervalle de rafraîchissement** (60 secondes par défaut) ne
règle que les lectures complètes.

## Dépannage

- **« Aucune passerelle ScreenLogic n'a répondu sur le réseau local »** :
  vérifiez que la passerelle est alimentée et sur le même réseau que Gladys,
  que son voyant réseau est allumé, et saisissez son adresse IP si Gladys est
  sur un autre sous-réseau ou VLAN.
- **« La passerelle a refusé le mot de passe »** : vérifiez le mot de passe
  d'accès à distance dans l'application ScreenLogic. En local, la plupart des
  passerelles n'en demandent pas.
- **« Le service Pentair ne connaît pas ce nom de système »** : vérifiez le nom du système,
  préfixe « Pentair: » compris, et que l'accès à distance est activé dans
  l'application.
- **Point orange sur les appareils** : la connexion préférée a échoué et
  l'autre est utilisée. L'infobulle indique laquelle.
- **Une ambiance ne s'applique pas à un projecteur** : le protocole pilote tous
  les projecteurs couleur ensemble ; un projecteur éteint au niveau du
  contrôleur reste éteint.
- Les journaux de l'intégration sont dans **Paramètres → Intégrations →
  Pentair ScreenLogic**. Les mots de passe n'y sont jamais écrits.
