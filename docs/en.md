# Delta Dore Lifedomus

Control your **Delta Dore Lifedomus** box from Gladys, entirely on your home network (no cloud).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Delta Dore Lifedomus** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Box address**: IP address or host name of the box (the integration uses HTTPS on port 8443, the box certificate is self-signed and is pinned at the first connection);
- **User**: the nickname of a user of the box (the **List the users** button shows them);
- **Password**: the password of that user.

Use **Test the connection**, then save: the integration reads the box and shows its status.

## Devices

The devices of the box are discovered automatically:

- **Lights**: on/off, with brightness for dimmers (RGB strips are on/off only);
- **Shutters**: open, close, stop and position (100 % = open in Gladys);
- **Detectors**: motion, smoke, opening and leak sensors, read-only;
- **Push buttons**: pressed from Gladys.

States are refreshed every 15 seconds and after each command.

## Scenes and dashboards

**Triggers**

- _Detector triggered_: a detector goes from idle to triggered (filter by detector; variables: detector name and room);
- _Box connection changed_: the box goes offline or comes back online.

**Actions**

- _Press a push button_;
- _Move a shutter_: open, close or stop;
- _Refresh the devices_: returns the number of devices found.

**Widget**: _Lifedomus box_ shows the connection, the lights on, the shutters open and the triggered detectors, with a refresh button.

## Limits

Thermostats, alarm, energy meters and RGB colors of the Home Assistant integration are not supported yet. Real-time push notifications (SSH) are not used: the box is polled instead.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-delta-dore-lifedomus/issues).
