import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupOf } from '../../src/people/placed.js';

test('the address of a picture tells where it is worn', () => {
  for (const [url, group] of [
    ['Assets/Female3DCG/Cloth/TShirt1_Large.png', 'Cloth'],
    ['Assets/Female3DCG/ItemDevices/AllFours/Kennel_Door.png', 'ItemDevices'],
    ['Assets/Female3DCG/Override/EchoV2/BodyUpper/Hogtied/Normal.png', 'BodyUpper'],
    ['https://example.org/addon/Assets/Female3DCG/ItemDevices/Crate_Front.png', 'ItemDevices'],
    ['data:image/png;base64,AAAA', ''],
  ])
    assert.equal(groupOf(url), group);
});
