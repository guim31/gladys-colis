# Seguimiento de paquetes (17TRACK, DHL)

Siga en Gladys sus paquetes de **todos los transportistas**, en su país y en el extranjero: Correos, SEUR, GLS, DPD,
UPS, FedEx, DHL, Mondial Relay, los servicios postales del mundo entero, los envíos desde China y más de 3000 otros,
como las aplicaciones de seguimiento de paquetes.

> **Desarrollada sin cuenta de 17TRACK ni de DHL**: las respuestas de las dos API se simularon primero a partir de su
> documentación. El seguimiento por 17TRACK se ha probado desde entonces con una cuenta real (diciembre de 2026); DHL
> espera aún sus primeros comentarios. Sus comentarios son bienvenidos en el
> [foro de Gladys](https://community.gladysassistant.com/).

Para sus paquetes de **La Poste, Colissimo y Chronopost**, prefiera la integración
[La Poste](https://github.com/guim31/gladys-laposte) (`guim31/gladys-laposte`), que lee la API oficial de La Poste.

Esta integración no está afiliada a los transportistas ni a 17TRACK.

## Qué hace la integración

- Usted añade, modifica y quita sus paquetes **desde el widget «Mis paquetes»** de su panel: número de seguimiento,
  código postal de entrega, transportista y nombre («Zapatillas de correr»). La acción «Seguir un paquete» de la
  configuración o de una escena también añade uno, por ejemplo desde el asunto de un correo.
- El transportista se reconoce por el número o se elige en una lista. El código postal es **obligatorio para Mondial
  Relay** y ayuda a GLS, DPD, Colis Privé, Geodis, Asendia, DHL Paket y Bpost.
- Dos fuentes, cada una activada por su clave gratuita:
  - **DHL**, por su API oficial, para los números de DHL y Deutsche Post;
  - **17TRACK** para todo lo demás: reconoce el transportista y reúne los pasos de todos los transportistas del
    trayecto en una sola cronología.
- El estado es **el mismo para todos los transportistas**: registrado, en tránsito, en reparto, para recoger,
  problema, entregado. El texto original del transportista sigue visible en el detalle.
- Cada paquete se convierte en un **dispositivo** en Gladys: estado, último paso, lugar, fecha, transportista y fecha
  de entrega prevista.
- Tres disparadores de escena (en reparto, entregado, paquete que requiere su atención) y tres acciones de escena
  (seguir un paquete, dejar de seguir un paquete, leer mis paquetes).
- 10 paquetes seguidos como máximo. Un paquete entregado se archiva solo al cabo de 7 días (ajustable).

## Requisitos

- Gladys 5.2.0 o posterior (los formularios del widget), con acceso a Internet.
- Al menos una de las dos claves gratuitas:
  - **17TRACK** (todos los transportistas): cree una cuenta en [api.17track.net](https://api.17track.net/en) y copie
    la clave en **Settings → Security → Access key**. Si activa la lista blanca de direcciones IP, añada la dirección
    pública de su router; si no, 17TRACK rechaza la clave.
  - **DHL** (paquetes de DHL y Deutsche Post): cree una cuenta en [developer.dhl.com](https://developer.dhl.com/),
    cree una aplicación con la API **Shipment Tracking - Unified** y copie su **API Key** (no el secreto).
- Las dos juntas dan el mejor resultado: DHL lee sus paquetes directamente, 17TRACK hace el resto.

## Configuración

Instale la integración desde **Integraciones → Instalar desde GitHub** con la dirección
`https://github.com/guim31/gladys-colis` y abra su configuración.

| Ajuste                            | Por defecto | Función                                                                                          |
| --------------------------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| Clave de API de 17TRACK           | (vacía)     | Su clave de 17TRACK. Nunca aparece en los registros.                                             |
| Clave de API de DHL               | (vacía)     | La API Key de su aplicación DHL. Nunca aparece en los registros.                                 |
| Conservar los paquetes entregados | 7 días      | Un paquete entregado se archiva tras este plazo (de 1 a 30 días).                                |
| Idioma                            | Francés     | Idioma de los estados, de los nombres de funciones de los nuevos dispositivos y de los mensajes. |

Las acciones de la configuración:

- **Seguir un paquete**: el número de seguimiento (se admiten espacios, puntos y guiones) y un nombre opcional. El
  paquete se lee en el acto. El mismo número con otro nombre cambia el nombre del paquete. Cree después su
  dispositivo en la pestaña **Descubrir**.
- **Dejar de seguir un paquete**: por su nombre o su número. Su dispositivo sigue en Gladys: elimínelo desde la
  página del dispositivo.
- **Leer los paquetes ahora**: lee en el acto cada paquete en curso, comprueba las claves y muestra la cuota de
  17TRACK restante y las consultas DHL usadas hoy.

«Seguir un paquete» no tiene transportista ni código postal: para Mondial Relay, use el botón «Añadir» del widget.

## Cuotas y ritmo de lectura

La integración lee cada paquete a un ritmo que sigue su estado, sin superar nunca los planes gratuitos:

| Estado                        | Lectura                                                                   |
| ----------------------------- | ------------------------------------------------------------------------- |
| Recién añadido                | enseguida, luego cada 15 minutos durante 2 horas mientras sea desconocido |
| En reparto                    | cada 15 minutos                                                           |
| En tránsito, problema         | cada hora                                                                 |
| Para recoger, aún desconocido | cada 2 horas                                                              |
| Registrado                    | cada 3 horas                                                              |
| Entregado                     | nunca más                                                                 |

- **17TRACK** consulta él mismo a los transportistas: el primer resultado llega unos segundos después del registro (a
  veces más de 5 minutos), y luego 17TRACK solo vuelve al transportista **cada 6 a 12 horas** (24 horas una vez
  entregado). Un paquete puede quedarse «Aún desconocido» varias horas.
- **Cuota de 17TRACK**: solo el **registro** de un número consume cuota, una vez por paquete; las lecturas siguientes
  son gratuitas y agrupadas (40 números por consulta, 3 consultas por segundo como máximo). El plan gratuito da un
  número limitado de registros: según el centro de ayuda de 17TRACK, 200 números una sola vez para las cuentas
  abiertas desde enero de 2026 (100 al mes en cuentas más antiguas). La acción «Leer los paquetes ahora» muestra lo
  que queda.
- **«Modificar» y la cuota**: cambiar solo el transportista es gratuito (17TRACK lo cambia en el registro, 5 veces
  como máximo). Añadir, cambiar o quitar el código postal, volver a la detección automática, o un cambio de
  transportista que 17TRACK rechaza borra el número en 17TRACK y lo registra de nuevo: **1 número de la cuota**.
- **DHL**: el plan gratuito permite 250 consultas al día y una cada 5 segundos. La integración se detiene en 240 al
  día, espacia sus consultas 5 segundos y ralentiza el ritmo cuando muchos paquetes de DHL se reparten el día. Una
  vez hechas las 240 consultas, los paquetes de DHL esperan al día siguiente (medianoche UTC).

## Los dispositivos

Un dispositivo por paquete, con el nombre del paquete («Zapatillas de correr (1Z999AA10123456784)»), que se crea en
la pestaña **Descubrir**. Sus funciones, todas de solo lectura:

| Función          | Contenido                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| Estado           | Sin leer, Aún desconocido, Registrado, En tránsito, En reparto, Para recoger, Problema, Entregado |
| Último paso      | El texto del transportista, tal como lo envía                                                     |
| Lugar            | El lugar del último paso                                                                          |
| Fecha del paso   | Fecha y hora del último paso                                                                      |
| Transportista    | UPS, DHL Paket, Correos, Cainiao…                                                                 |
| Entrega prevista | La fecha que anuncia el transportista, si existe                                                  |

Un guion (—) sustituye lo que el transportista no indica. Los nombres de las funciones toman el idioma elegido al
crear el dispositivo.

Cuando el paquete se archiva, sale de la pestaña Descubrir, pero su dispositivo sigue en Gladys con sus últimos
valores: elimínelo cuando ya no lo necesite (Gladys no permite que una integración elimine un dispositivo).

## El widget

Añada el widget **Mis paquetes** a su panel. De arriba abajo:

- **Cuatro mosaicos**: los paquetes entregados, para recoger, en reparto y en tránsito. El ajuste **Resumen de
  seguimientos** del widget los oculta, para dejar sitio a todo lo demás.
- **La lista**, 8 paquetes como máximo: primero los que están para recoger, con un problema y en reparto, luego los
  demás. Cada línea da «nombre · transportista», la fecha del último paso y una insignia de estado en color. Un toque
  abre el detalle: transportista, número, fecha de entrega prevista, historial de los pasos y enlace a la página de
  seguimiento.
- **Una línea de texto**: los paquetes que la lista no puede mostrar, o una clave rechazada, una cuota alcanzada, un
  servicio que no responde.
- **Una línea «Paquetes con un problema»** con su número, solo si los hay.
- **Los botones**:
  - **Añadir**: número de seguimiento, código postal de entrega, transportista (detección automática, o un
    transportista de la lista: los franceses primero, luego los europeos, luego Amazon, UPS, FedEx y DHL Express) y
    un nombre opcional. Un número ya seguido se cambia con «Modificar».
  - **Modificar**: elija un paquete; aparece entonces durante 3 minutos un botón **Modificar <nombre>**, con su
    formulario ya rellenado: código postal, transportista, nombre y la casilla **Dejar de seguir este paquete**.

Gladys limita un widget a 8 elementos: con los mosaicos, queda un solo sitio bajo la lista. Va, en este orden, al
botón «Modificar <nombre>», a la línea de texto cuando una clave o una cuota da problemas, a la línea «Paquetes con un
problema», y luego a la línea de los paquetes no mostrados. Sin los mosaicos, todo se muestra.

Un paquete cuyo transportista 17TRACK no reconoce lleva la insignia **No reconocido** y la línea «Transportista
desconocido: vea «Modificar»»: elija su transportista con «Modificar» y se registra de nuevo enseguida. Si no, la
integración lo vuelve a intentar 24 horas después.

## Disparadores de escena

| Disparador                      | Cuándo                                                                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Un paquete está en reparto      | El repartidor lleva el paquete en su ruta de hoy.                                                                             |
| Un paquete se ha entregado      | El transportista indica el paquete entregado (no para uno ya entregado al añadirlo).                                          |
| Un paquete requiere su atención | El paquete espera en un punto de recogida o un casillero, o tiene un problema (entrega fallida, aduana, retraso, devolución). |

Cada disparador puede limitarse a un paquete (vacío: todos los paquetes). «Un paquete requiere su atención» puede
limitarse también a un motivo: «Para recoger» o «Problema». La información que se pasa a las acciones de la escena:
nombre del paquete, número, transportista, estado, último paso, lugar y página de seguimiento (y el motivo).

Un disparador se activa una vez por cambio de estado: un reinicio de Gladys o de la integración no lo vuelve a
activar.

## Acciones de escena

- **Seguir un paquete**: añade un paquete. El campo del número admite también un texto entero, como el asunto de un
  correo de confirmación de pedido: se usa el primer número de seguimiento que contiene. Resultados: número, nombre,
  estado, transportista y «Paquete nuevo» (1 o 0).
- **Dejar de seguir un paquete**: por su nombre o su número. Resultado «Quitado»: 1, o 0 si ningún paquete coincide.
- **Leer mis paquetes**: una frase como «Tiene 2 paquetes en curso: Zapatillas, en reparto hoy; Libro, esperando su
  recogida.», y los números de paquetes en curso, en reparto, para recoger y con un problema.

## Ejemplos de escenas

- **Llega el repartidor**: disparador «Un paquete está en reparto», acción «Enviar un mensaje»: «El paquete {nombre
  del paquete} llega hoy ({transportista})». Añada una condición de presencia para avisar solo si no hay nadie en
  casa.
- **Recordar el punto de recogida**: disparador «Un paquete requiere su atención», motivo «Para recoger», y un
  mensaje «{nombre del paquete} le espera: {último paso}».
- **Resumen de la mañana**: disparador horario a las 8, acción «Leer mis paquetes», luego «Continuar solo si»
  paquetes en curso > 0, y un anuncio de voz de la frase.
- **Seguimiento automático desde sus correos**: con una integración de correo, pase el asunto del correo de envío a
  la acción «Seguir un paquete».

## Solución de problemas

- **«17TRACK rechaza la clave de API»**: compruebe la clave (Settings → Security). Si la lista blanca de direcciones
  IP está activada en 17TRACK, añada la dirección pública de su router, o desactívela.
- **«DHL rechaza la clave de API»**: copie la **API Key** de la aplicación (no el «API Secret») y compruebe que la
  aplicación tiene la API «Shipment Tracking - Unified».
- **«Mondial Relay necesita el código postal de entrega»**: Mondial Relay solo da el seguimiento con el código postal
  de entrega; introdúzcalo en el formulario.
- **Un paquete sigue «Aún desconocido»**: el remitente creó la etiqueta pero aún no entregó el paquete, o 17TRACK aún
  no consultó al transportista (cada 6 a 12 horas). La integración lo vuelve a intentar y archiva el número al cabo
  de 30 días.
- **Un paquete «No reconocido»**: 17TRACK no sabe de qué transportista se trata. Elíjalo con «Modificar», con el
  código postal si el transportista lo pide.
- **«Cuota de 17TRACK alcanzada»**: ya no quedan registros gratuitos en su cuenta; los paquetes ya seguidos se siguen
  leyendo. Quite los paquetes que ya no necesite.
- **«Lecturas de DHL agotadas por hoy»**: las 240 consultas del día están hechas; los paquetes de DHL se reanudan a
  medianoche UTC.
- **«Ya se siguen 10 paquetes»**: el paquete entregado más antiguo deja su sitio solo; sin paquete entregado, quite
  uno con «Modificar».
- **El dispositivo no muestra nada**: créelo en la pestaña Descubrir y espere a la siguiente lectura o use «Leer los
  paquetes ahora».
- Para más detalles, ponga el nivel de los registros en `debug` (variable `LOG_LEVEL=debug`): cada lectura se
  describe allí, sin mostrar nunca las claves.

## Límites

- DHL aún no se ha probado con una cuenta real: sus respuestas se simulan a partir de su documentación.
- Los estados «En reparto» y «Para recoger» de DHL se deducen del texto del paso (inglés o alemán): una redacción
  nueva puede quedar clasificada «En tránsito».
- Los textos de los pasos se quedan en el idioma del transportista.
- Los disparadores siguen el ritmo de lectura y el de 17TRACK: «en reparto» puede llegar varias horas después de que
  el repartidor tome el paquete.
- 10 paquetes seguidos como máximo. Una actualización desde la 1.0 archiva los paquetes por encima de 10 (los
  entregados, luego los más antiguos): añadir de nuevo el número devuelve uno con su historial.
- UPS, FedEx y USPS también tienen API oficiales, pero piden una cuenta profesional y una autenticación OAuth: esos
  transportistas pasan por 17TRACK.
- PostNL no está en la lista: 17TRACK le pide el país además del código postal. Los transportistas que exigen un
  número de teléfono no son compatibles.
