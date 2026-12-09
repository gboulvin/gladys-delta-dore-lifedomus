import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createHub } from '../src/devices/index.js';
import { BOX_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeBox } from './helpers.js';

const widget = WIDGETS[BOX_STATUS_WIDGET];

function setup(host = 'box.local') {
  const gladys = createFakeGladys();
  const box = createFakeBox();
  const hub = createHub(gladys, { createClient: () => box.client() });
  hub.configure(normalizeConfig({ host, user: 'admin', password: 'secret' }));
  return { gladys, box, hub };
}

const get = (gladys, hub) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', hub });

test('the box_status content is rendered exactly as sent', async () => {
  const { gladys, hub } = setup();
  const content = await get(gladys, hub);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].color, 'success');
  assert.equal(status.items[1].value, '1 / 2', 'lights on / lights');
});

test('the widget shows the box as unreachable when it does not answer', async () => {
  const { gladys, box, hub } = setup();
  box.down = true;
  const content = await get(gladys, hub);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].items[0].color, 'danger');
});

test('the widget still renders when the box is not configured', async () => {
  const { gladys, hub } = setup('');
  assert.deepEqual(validateWidgetContent(await get(gladys, hub)), []);
});

test('a triggered detector shows in danger color', async () => {
  const { gladys, box, hub } = setup();
  box.detector = 'true';
  const content = await get(gladys, hub);
  assert.equal(content.components[0].items[3].color, 'danger');
});

test('every button action is handled and answers a short toast', async () => {
  const { gladys, hub } = setup();
  const buttons = (await get(gladys, hub)).components.filter(
    (c) => c.type === 'button' && c.action,
  );
  assert.ok(buttons.length > 0);
  for (const { action } of buttons) {
    const message = await widget.action(gladys, {
      hub,
      actionKey: action.key,
      params: {},
      settings: {},
    });
    assert.ok(message.en && message.en.length <= 200);
  }
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { gladys, hub } = setup();
  await assert.rejects(widget.action(gladys, { hub, actionKey: 'nope' }), /Unknown widget action/);
});

test('refreshWidgets nudges every widget', () => {
  const { gladys } = setup();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
