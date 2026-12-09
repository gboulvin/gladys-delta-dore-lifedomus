# Delta Dore Lifedomus

Controle su caja **Delta Dore Lifedomus** desde Gladys, íntegramente en su red local (sin nube).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Delta Dore Lifedomus** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Dirección de la caja**: dirección IP o nombre de host de la caja (la integración usa HTTPS en el puerto 8443; el certificado de la caja es autofirmado y se memoriza en la primera conexión);
- **Usuario**: el apodo de un usuario de la caja (el botón **Listar usuarios** los muestra);
- **Contraseña**: la de ese usuario.

Use **Probar la conexión** y guarde: la integración lee la caja y muestra su estado.

## Dispositivos

Los dispositivos de la caja se descubren automáticamente:

- **Luces**: encendido/apagado, con brillo en los reguladores (las tiras RGB solo encendido/apagado);
- **Persianas**: abrir, cerrar, detener y posición (100 % = abierta en Gladys);
- **Detectores**: movimiento, humo, apertura y fuga, solo lectura;
- **Pulsadores**: se pulsan desde Gladys.

Los estados se actualizan cada 15 segundos y tras cada comando.

## Escenas y paneles

**Disparadores**

- _Detector activado_: un detector pasa de reposo a activado (filtro por detector; variables: nombre del detector y habitación);
- _Conexión de la caja modificada_: la caja se desconecta o vuelve a estar en línea.

**Acciones**

- _Pulsar un botón_;
- _Mover una persiana_: abrir, cerrar o detener;
- _Actualizar los dispositivos_: devuelve el número de dispositivos encontrados.

**Widget**: _Caja Lifedomus_ muestra la conexión, las luces encendidas, las persianas abiertas y los detectores activados, con un botón para actualizar.

## Límites

Los termostatos, la alarma, los contadores de energía y los colores RGB de la integración de Home Assistant aún no son compatibles. No se usan las notificaciones en tiempo real (SSH): la caja se consulta periódicamente.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-delta-dore-lifedomus/issues).
