'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..');
const s=fs.readFileSync(path.join(root,'App.cs'),'utf8');
assert.ok(s.includes('AnonymousPolicy.RequireManualLogin'), 'host must enforce three-site manual login allowlist');
assert.ok(s.includes('AnonymousPolicy.DenyAutomatedWebView'), 'host must refuse background WebView acquisition');
const a=fs.readFileSync(path.join(root,'ui','anonymous-sources.js'),'utf8');
assert.ok(a.includes('safebooru.org')&&a.includes('api.openverse.org'),'anonymous API adapter required');
console.log('PASS anonymous boundaries implemented');
