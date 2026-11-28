# Pentair ScreenLogic

## Descripción general

Esta integración conecta Gladys con una pasarela **Pentair ScreenLogic**, la
caja que une a la red los controladores de piscina y spa IntelliTouch,
EasyTouch y SunTouch. Gladys controla y supervisa entonces su piscina:

- **Circuitos**: cada circuito que muestra la aplicación ScreenLogic (bomba de
  filtración, limpiafondos, luces, cascada, chorros…) se convierte en un
  dispositivo de Gladys que puede encender y apagar. Las luces se crean como
  luces, los demás circuitos como interruptores.
- **Piscina y spa**: temperatura del agua, consigna de calefacción, modo de
  calefacción (apagado, solar, solar preferente, calentador) y si la
  calefacción está funcionando.
- **Temperatura del aire** medida por el controlador.
- **Focos de color** (IntelliBrite, SAm, SAL, MagicStream…): espectáculos y
  colores fijos, aplicados a todos los focos de color a la vez.
- **IntelliChem**: pH, ORP e índice de saturación.
- **IntelliChlor**: nivel de sal y producción de cloro para la piscina y el
  spa.
- **Bombas IntelliFlo**: potencia y velocidad.

También añade a Gladys:

- **Disparadores de escena**: un circuito se enciende o se apaga (desde Gladys,
  la aplicación Pentair, un teclado o una programación), la calefacción arranca
  o se detiene, la protección antihielo empieza o termina.
- **Acciones de escena**: lanzar un espectáculo de luz, ajustar la consigna de
  temperatura del agua, ajustar el modo de calefacción, ajustar la producción
  del clorador, leer el estado de la piscina (temperaturas, química) para
  usarlo en las acciones siguientes — una notificación, por ejemplo.
- **Widgets del panel**: un resumen de la piscina (temperaturas, calefacción,
  antihielo, circuitos, botones de luces) y un widget de química (indicadores
  de pH y ORP, sal, niveles de depósitos, equilibrio del agua).

La integración funciona **en local** (conexión directa a la pasarela en su red,
recomendada) y puede usar el **servicio remoto de Pentair** (el que usa la
aplicación ScreenLogic fuera de casa) como respaldo, o primero si lo prefiere.

## Requisitos previos

- Gladys Assistant 5.1 o posterior.
- Una pasarela Pentair ScreenLogic o ScreenLogic2 conectada a su red, con un
  controlador IntelliTouch, EasyTouch o SunTouch.
- Para la conexión local: la pasarela en la misma red que Gladys (o accesible
  por su dirección IP).
- Para el servicio remoto (opcional): el nombre del sistema («Pentair:
  XX-XX-XX», impreso en la pasarela y mostrado en la aplicación) y la
  contraseña de acceso remoto definida en la aplicación ScreenLogic.

## Configuración

1. Instale la integración desde el catálogo de Gladys.
2. En la pantalla de configuración:
   - deje **Dirección de la pasarela** vacía y pulse **Buscar en la red
     local**: Gladys lista las pasarelas que respondieron. Puede dejar la
     dirección vacía (Gladys encuentra la pasarela en cada arranque) o
     introducir la dirección IP mostrada para fijarla — mejor si su router da
     a la pasarela una dirección fija;
   - deje **Puerto de la pasarela** en 80 salvo que lo haya cambiado;
   - opcional: rellene **Nombre del sistema** y **Contraseña de acceso remoto**
     para permitir el servicio remoto de Pentair;
   - **Preferir la conexión local** (activado por defecto) elige qué conexión
     se intenta primero. Cuando la preferida falla y la otra funciona, los
     dispositivos muestran un punto naranja en su insignia de conexión.
3. Pulse **Probar la conexión**: el resultado muestra el sistema encontrado,
   sus circuitos y la conexión usada.
4. Abra la pestaña **Descubrimiento** y añada los dispositivos que desee.
5. Añada los widgets **Resumen de la piscina** y **Química de la piscina** a un
   panel, y use los disparadores y acciones en sus escenas (categoría
   «Integraciones»).

Las temperaturas siguen la unidad de su controlador (°C o °F). Los cambios
hechos en un teclado o en la aplicación Pentair llegan en tiempo real; el
**Intervalo de actualización** (60 segundos por defecto) solo marca el ritmo de
las lecturas completas.

## Solución de problemas

- **«Ninguna pasarela ScreenLogic respondió en la red local»**: compruebe que
  la pasarela está encendida y en la misma red que Gladys, que su LED de red
  está encendido, e introduzca su dirección IP si Gladys está en otra subred o
  VLAN.
- **«La pasarela rechazó la contraseña»**: compruebe la contraseña de acceso
  remoto en la aplicación ScreenLogic. En local, la mayoría de las pasarelas no
  piden ninguna.
- **«El servicio de Pentair no conoce este nombre de sistema»**: compruebe el nombre del sistema,
  incluido el prefijo «Pentair: », y que el acceso remoto está activado en la
  aplicación.
- **Punto naranja en los dispositivos**: la conexión preferida falló y se usa
  la otra. La información emergente indica cuál.
- **Un espectáculo no se aplica a un foco**: el protocolo controla todos los
  focos de color juntos; un foco apagado en el controlador sigue apagado.
- Los registros de la integración están en **Ajustes → Integraciones →
  Pentair ScreenLogic**. Las contraseñas nunca se escriben en ellos.
