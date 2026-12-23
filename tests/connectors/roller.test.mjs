import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../../templates/connectors/roller/', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root)));
const template = read('connector.json');
const pkg = template.connector_package;
const actions = new Map(pkg.actions.map(({key, definition_path}) => {
  const action = read(definition_path);
  assert.equal(key, action.key);
  return [key, action.execution];
}));

test('ROLLER uses a JSON login with the bound client pair and a session bearer token', () => {
  assert.equal(template.catalog_visible, false);
  assert.equal(pkg.workflow_runtime, 'catalog_sync');
  assert.equal(pkg.use_catalog_runtime, true);
  const {login,token_from_body} = pkg.session_auth;
  assert.equal(login.method, 'POST');
  assert.equal(login.base_url_template + login.path, 'https://api.roller.app/token');
  assert.equal(login.static_headers['Content-Type'], 'application/json');
  assert.deepEqual(login.json_body, {
    client_id: '{{connection.username}}', client_secret: '{{connection.password}}'
  });
  assert.deepEqual(token_from_body, {body_path:'access_token',header:'Authorization',prefix:'Bearer '});
  assert.deepEqual(pkg.execution_policy.allowed_host_suffixes,['api.roller.app']);
  for (const action of actions.values()) {
    assert.equal(action.method, 'GET');
    assert.equal(action.base_url_template, login.base_url_template);
    assert.ok(pkg.execution_policy.allowed_path_patterns.some(pattern => new RegExp(pattern).test(action.path)));
    assert.doesNotMatch(JSON.stringify(action), /password|secret|access_token|username|header_auth/i);
  }
});

test('ROLLER venue check and item paging retain the entire ordered response', () => {
  const probe = pkg.connection_probe;
  assert.equal(actions.get(probe.action_key).path, '/venues/me');
  assert.equal(probe.required_field, 'id');
  assert.equal(probe.account_info_mapping.venue_id, 'id');
  const pages = pkg.sync_plan.entities.product_pages;
  const action = actions.get(pages.fetch_action_key);
  assert.equal(action.path, '/data/products');
  assert.deepEqual(action.query_mapping, {pageNumber:'input.pageNumber',pageSize:'input.limit'});
  assert.equal(pages.records_path, '');
  assert.equal(pages.pagination, 'query_page');
  assert.equal(pages.page_query_param, 'pageNumber');
  assert.equal(pages.page_meta_current_path, 'currentPage');
  assert.equal(pages.page_meta_total_pages_path, 'totalPages');
  assert.equal(pages.page_size_max, 500);
  assert.equal(pages.sync_input_defaults.limit, 500);
});
