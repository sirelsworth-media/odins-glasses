const assert = require("node:assert/strict");
const test = require("node:test");
const { trustedExternalUrl } = require("../server/external-links.cjs");

test("allows only explicitly trusted HTTPS destinations", () => {
  assert.equal(trustedExternalUrl("https://ragnadex.com/en/api/"), "https://ragnadex.com/en/api/");
  assert.equal(trustedExternalUrl("https://github.com/rathena/rathena"), "https://github.com/rathena/rathena");
});

test("rejects unsafe protocols, lookalike hosts and credentials", () => {
  assert.equal(trustedExternalUrl("http://ragnadex.com"), null);
  assert.equal(trustedExternalUrl("file:///C:/Windows/System32/calc.exe"), null);
  assert.equal(trustedExternalUrl("custom-protocol://launch"), null);
  assert.equal(trustedExternalUrl("https://ragnadex.com.attacker.example"), null);
  assert.equal(trustedExternalUrl("https://user:secret@ragnadex.com/path"), "https://ragnadex.com/path");
  assert.equal(trustedExternalUrl("not a url"), null);
});

const path = require('node:path');
const { allowedLocalRequest, rendererFile } = require('../server/local-request.cjs');
test('loopback server rejects foreign hostnames and cross-site browser requests', () => {
 const origin='http://127.0.0.1:12345';
 const request=headers=>({headers:{host:'127.0.0.1:12345',...headers}});
 assert.equal(allowedLocalRequest(request({}),origin),true);
 assert.equal(allowedLocalRequest(request({origin,'sec-fetch-site':'same-origin'}),origin),true);
 for(const headers of [{host:'attacker.example:12345'},{origin:'https://attacker.example'},{'sec-fetch-site':'cross-site'}])assert.equal(allowedLocalRequest(request(headers),origin),false);
});
test('static files stay within the renderer directory even with encoded traversal', () => {
 const root=path.resolve('renderer-dist');
 assert.equal(rendererFile(root,'/'),path.join(root,'index.html'));
 assert.equal(rendererFile(root,'/assets/icon.png?v=1'),path.join(root,'assets','icon.png'));
 for(const url of ['/%2e%2e%2frenderer-dist-private/secret','/%2e%2e%5csecret','/%00','/%ZZ','//attacker.example/file'])assert.equal(rendererFile(root,url),null,url);
});
