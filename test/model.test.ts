import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Response } from 'koajax';
import { isFlowCancellationError } from 'mobx';

import { OpenReactMapModel } from '../source/model';

function createModel() {
    const model = new OpenReactMapModel();
    const requests: { resolve(body: unknown): void }[] = [];

    model.nominatimClient.get = <B>() =>
        new Promise<Response<B>>(resolve => {
            requests.push({
                resolve: body =>
                    resolve({
                        status: 200,
                        statusText: 'OK',
                        headers: {},
                        body: body as B
                    })
            });
        });
    return { model, requests };
}

function address(name: string) {
    return { display_name: name, address: { country: name } };
}

test('latest selections keep the clicked position and ignore old responses', async () => {
    const { model, requests } = createModel();
    const first = model.selectAddress(1, 2);
    const cancelled = assert.rejects(first, isFlowCancellationError);
    const second = model.selectAddress(3, 4);

    await cancelled;
    assert.deepEqual(model.selectedPosition, [3, 4]);
    requests[1].resolve(address('new'));
    assert.deepEqual(await second, { title: 'new', address: 'new' });
    requests[0].resolve(address('old'));
    await Promise.resolve();
    assert.equal(model.reversedAddress?.display_name, 'new');
    assert.deepEqual(model.selectedPosition, [3, 4]);
    await model.search('new');
    assert.equal(requests.length, 2);
});

test('search and selection invalidate one another', async () => {
    const { model, requests } = createModel();
    const search = model.search('old');
    const searchCancelled = assert.rejects(search, isFlowCancellationError);
    const selection = model.selectAddress(1, 2);
    await searchCancelled;
    requests[0].resolve([{ lat: '1', lon: '2' }]);
    requests[1].resolve(address('selected'));
    await selection;
    assert.deepEqual(model.searchList, []);

    const oldSelection = model.selectAddress(3, 4);
    const selectionCancelled = assert.rejects(
        oldSelection,
        isFlowCancellationError
    );
    const nextSearch = model.search('external');
    await selectionCancelled;
    requests[2].resolve(address('obsolete'));
    const results = [{ lat: '5', lon: '6' }];
    requests[3].resolve(results);
    assert.deepEqual(await nextSearch, results);
    assert.equal(model.selectedPosition, undefined);
    assert.deepEqual(model.searchList, results);
    assert.equal(model.reversedAddress?.display_name, 'selected');
});

test('search cancels a standalone reverse lookup without affecting another instance', async () => {
    const first = createModel();
    const second = createModel();
    const reverse = first.model.reverse(1, 2);
    const cancelled = assert.rejects(reverse, isFlowCancellationError);
    const other = second.model.reverse(3, 4);
    const search = first.model.search('new');

    await cancelled;
    first.requests[0].resolve(address('obsolete'));
    first.requests[1].resolve([]);
    second.requests[0].resolve(address('other'));
    await Promise.all([search, other]);
    assert.equal(first.model.reversedAddress, undefined);
    assert.equal(second.model.reversedAddress?.display_name, 'other');
});

test('invalid geocoding responses reject explicitly', async () => {
    const { model, requests } = createModel();
    const result = model.selectAddress(1, 2);
    requests[0].resolve({ error: 'Unable to geocode' });
    await assert.rejects(result, /returned no address/);
    assert.deepEqual(model.selectedPosition, [1, 2]);
});

test('new searches cancel older searches without affecting other instances', async () => {
    const first = createModel();
    const second = createModel();
    const old = first.model.search('old');
    const cancelled = assert.rejects(old, isFlowCancellationError);
    const current = first.model.search('new');
    const other = second.model.search('other');

    await cancelled;
    first.requests[1].resolve([{ lat: '1', lon: '2' }]);
    second.requests[0].resolve([{ lat: '3', lon: '4' }]);
    await Promise.all([current, other]);
    first.requests[0].resolve([{ lat: '9', lon: '9' }]);
    await Promise.resolve();
    assert.equal(first.model.searchList[0].lat, '1');
    assert.equal(second.model.searchList[0].lat, '3');
});
